use crate::models::{now_iso, CommandResult, DependencyItem, LedgerEntry, LogEvent, RiskLevel};
use crate::state::append_ledger;
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;

static RUN_COUNTER: AtomicU64 = AtomicU64::new(1);

fn next_run_id(prefix: &str) -> String {
    let seq = RUN_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{prefix}-{}-{seq}", chrono::Local::now().timestamp_millis())
}

fn emit_log(app: &AppHandle, run_id: &str, target_id: &str, level: &str, message: impl Into<String>) {
    let _ = app.emit(
        "vibebox://log",
        LogEvent {
            run_id: run_id.to_string(),
            target_id: target_id.to_string(),
            level: level.to_string(),
            message: message.into(),
            timestamp: now_iso(),
        },
    );
}

fn quote_if_needed(value: &str) -> String {
    if value.contains(' ') {
        format!("\"{value}\"")
    } else {
        value.to_string()
    }
}

struct CommandSpec {
    program: String,
    args: Vec<String>,
    display: String,
    rollback_cmd: Option<String>,
}

fn build_update_spec(item: &DependencyItem) -> Result<CommandSpec, String> {
    let old_ver = item
        .current_version
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .unwrap_or("<old>");

    match item.provider.as_str() {
        "winget" => {
            let pkg = item.package_ref.trim();
            if pkg.is_empty() {
                return Err("winget 包 ID 为空，无法执行直接更新".into());
            }
            Ok(CommandSpec {
                program: "winget".into(),
                args: vec![
                    "upgrade".into(),
                    "--id".into(),
                    pkg.into(),
                    "--exact".into(),
                    "--accept-source-agreements".into(),
                    "--accept-package-agreements".into(),
                ],
                display: format!(
                    "winget upgrade --id {pkg} --exact --accept-source-agreements --accept-package-agreements"
                ),
                rollback_cmd: Some(format!(
                    "winget install --id {pkg} --version {old_ver} --exact --force"
                )),
            })
        }
        "uv" => Ok(CommandSpec {
            program: "uv".into(),
            args: vec!["self".into(), "update".into()],
            display: "uv self update".into(),
            rollback_cmd: None,
        }),
        "rustup" => Ok(CommandSpec {
            program: "rustup".into(),
            args: vec!["update".into(), "stable".into()],
            display: "rustup update stable".into(),
            rollback_cmd: Some(format!("rustup default {old_ver}")),
        }),
        "npm_global" => {
            let pkg = item.package_ref.trim();
            if pkg.is_empty() {
                return Err("npm 全局包名为空，无法执行直接更新".into());
            }
            let latest_spec = format!("{pkg}@latest");
            #[cfg(windows)]
            let (program, args) = (
                "cmd".to_string(),
                vec![
                    "/C".into(),
                    "npm".into(),
                    "install".into(),
                    "-g".into(),
                    latest_spec.clone(),
                ],
            );
            #[cfg(not(windows))]
            let (program, args) = (
                "npm".to_string(),
                vec!["install".into(), "-g".into(), latest_spec.clone()],
            );

            Ok(CommandSpec {
                program,
                args,
                display: format!("cmd /C npm install -g {latest_spec}"),
                rollback_cmd: Some(format!("cmd /C npm install -g {pkg}@{old_ver}")),
            })
        }
        "git_repo" => {
            let repo_path = item.package_ref.trim();
            if repo_path.is_empty() {
                return Err("Git 仓库路径为空，无法执行 fast-forward 拉取".into());
            }
            let quoted_path = quote_if_needed(repo_path);
            Ok(CommandSpec {
                program: "git".into(),
                args: vec![
                    "-C".into(),
                    repo_path.into(),
                    "pull".into(),
                    "--ff-only".into(),
                ],
                display: format!("git -C {quoted_path} pull --ff-only"),
                rollback_cmd: Some(format!("git -C {quoted_path} reset --hard {old_ver}")),
            })
        }
        other => Err(format!(
            "暂不支持对 provider「{other}」执行直接更新，请使用「一键派单给 AI Agent」安全处理"
        )),
    }
}

async fn spawn_and_stream(
    app: &AppHandle,
    run_id: &str,
    target_id: &str,
    program: &str,
    args: &[String],
    cwd: Option<&str>,
    display_cmd: &str,
) -> (bool, i32, Option<String>) {
    emit_log(app, run_id, target_id, "info", format!("$ {display_cmd}"));

    let mut cmd = Command::new(program);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if let Some(dir) = cwd {
        let trimmed = dir.trim();
        if !trimmed.is_empty() {
            cmd.current_dir(trimmed);
        }
    }

    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = match cmd.spawn() {
        Ok(child) => child,
        Err(err) => {
            let msg = format!("启动命令失败: {err}");
            emit_log(app, run_id, target_id, "error", &msg);
            return (false, -1, Some(msg));
        }
    };

    let stdout_task = child.stdout.take().map(|stdout| {
        let app_clone = app.clone();
        let run_id_owned = run_id.to_string();
        let target_id_owned = target_id.to_string();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();
            let mut last_line: Option<String> = None;
            loop {
                match lines.next_line().await {
                    Ok(Some(line)) => {
                        let trimmed = line.trim();
                        if !trimmed.is_empty() {
                            last_line = Some(trimmed.to_string());
                            emit_log(&app_clone, &run_id_owned, &target_id_owned, "stdout", line);
                        }
                    }
                    Ok(None) => break,
                    Err(err) => {
                        emit_log(
                            &app_clone,
                            &run_id_owned,
                            &target_id_owned,
                            "stderr",
                            format!("[stdout 解码中断: {err}]"),
                        );
                        break;
                    }
                }
            }
            last_line
        })
    });

    let stderr_task = child.stderr.take().map(|stderr| {
        let app_clone = app.clone();
        let run_id_owned = run_id.to_string();
        let target_id_owned = target_id.to_string();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            let mut last_line: Option<String> = None;
            loop {
                match lines.next_line().await {
                    Ok(Some(line)) => {
                        let trimmed = line.trim();
                        if !trimmed.is_empty() {
                            last_line = Some(trimmed.to_string());
                            emit_log(&app_clone, &run_id_owned, &target_id_owned, "stderr", line);
                        }
                    }
                    Ok(None) => break,
                    Err(err) => {
                        emit_log(
                            &app_clone,
                            &run_id_owned,
                            &target_id_owned,
                            "stderr",
                            format!("[stderr 解码中断: {err}]"),
                        );
                        break;
                    }
                }
            }
            last_line
        })
    });

    let wait_res = child.wait().await;

    let last_stdout = match stdout_task {
        Some(handle) => handle.await.ok().flatten(),
        None => None,
    };
    let last_stderr = match stderr_task {
        Some(handle) => handle.await.ok().flatten(),
        None => None,
    };

    match wait_res {
        Ok(status) => {
            let exit_code = status.code().unwrap_or(-1);
            let success = status.success();
            let detail = if success {
                last_stdout
            } else {
                last_stderr.or(last_stdout)
            };
            (success, exit_code, detail)
        }
        Err(err) => {
            let msg = format!("等待命令退出失败: {err}");
            emit_log(app, run_id, target_id, "error", &msg);
            (false, -1, Some(msg))
        }
    }
}

pub async fn execute_direct_update(app: &AppHandle, item: &DependencyItem) -> CommandResult {
    let run_id = next_run_id("update");

    // Safety guard FIRST: locked or non-direct-update items must go through AI Handoff.
    if item.risk == RiskLevel::Locked || !item.can_direct_update {
        let summary = "该依赖已加锁或需要联动验证，请使用「一键派单给 AI Agent」安全处理".to_string();
        emit_log(app, &run_id, &item.id, "error", &summary);
        let _ = append_ledger(LedgerEntry {
            id: run_id.clone(),
            timestamp: now_iso(),
            target_id: item.id.clone(),
            target_name: item.name.clone(),
            action: "direct_update".into(),
            from_version: item.current_version.clone(),
            to_version: item.latest_version.clone(),
            success: false,
            summary: summary.clone(),
            rollback_cmd: None,
        });
        return CommandResult {
            run_id,
            target_id: item.id.clone(),
            success: false,
            exit_code: -1,
            summary,
            rollback_cmd: None,
        };
    }

    let spec = match build_update_spec(item) {
        Ok(spec) => spec,
        Err(summary) => {
            emit_log(app, &run_id, &item.id, "error", &summary);
            let _ = append_ledger(LedgerEntry {
                id: run_id.clone(),
                timestamp: now_iso(),
                target_id: item.id.clone(),
                target_name: item.name.clone(),
                action: "direct_update".into(),
                from_version: item.current_version.clone(),
                to_version: item.latest_version.clone(),
                success: false,
                summary: summary.clone(),
                rollback_cmd: None,
            });
            return CommandResult {
                run_id,
                target_id: item.id.clone(),
                success: false,
                exit_code: -1,
                summary,
                rollback_cmd: None,
            };
        }
    };

    emit_log(
        app,
        &run_id,
        &item.id,
        "info",
        format!(
            "开始直接更新 {} ({} -> {})",
            item.name,
            item.current_version.as_deref().unwrap_or("未知"),
            item.latest_version.as_deref().unwrap_or("最新"),
        ),
    );

    let (success, exit_code, detail) = spawn_and_stream(
        app,
        &run_id,
        &item.id,
        &spec.program,
        &spec.args,
        None,
        &spec.display,
    )
    .await;

    let summary = if success {
        format!("{} 更新成功 (exit={exit_code})", item.name)
    } else {
        match detail {
            Some(line) => format!("{} 更新失败 (exit={exit_code}): {line}", item.name),
            None => format!("{} 更新失败 (exit={exit_code})", item.name),
        }
    };

    emit_log(
        app,
        &run_id,
        &item.id,
        if success { "success" } else { "error" },
        &summary,
    );

    let _ = append_ledger(LedgerEntry {
        id: run_id.clone(),
        timestamp: now_iso(),
        target_id: item.id.clone(),
        target_name: item.name.clone(),
        action: "direct_update".into(),
        from_version: item.current_version.clone(),
        to_version: item.latest_version.clone(),
        success,
        summary: summary.clone(),
        rollback_cmd: spec.rollback_cmd.clone(),
    });

    CommandResult {
        run_id,
        target_id: item.id.clone(),
        success,
        exit_code,
        summary,
        rollback_cmd: spec.rollback_cmd,
    }
}

pub async fn run_smoke_command(
    app: &AppHandle,
    target_id: &str,
    target_name: &str,
    cwd: Option<&str>,
    command: &str,
) -> CommandResult {
    let run_id = next_run_id("smoke");
    let trimmed_cmd = command.trim();

    if trimmed_cmd.is_empty() {
        let summary = format!("{target_name} 未配置冒烟验证命令");
        emit_log(app, &run_id, target_id, "error", &summary);
        let _ = append_ledger(LedgerEntry {
            id: run_id.clone(),
            timestamp: now_iso(),
            target_id: target_id.to_string(),
            target_name: target_name.to_string(),
            action: "smoke_test".into(),
            from_version: None,
            to_version: None,
            success: false,
            summary: summary.clone(),
            rollback_cmd: None,
        });
        return CommandResult {
            run_id,
            target_id: target_id.to_string(),
            success: false,
            exit_code: -1,
            summary,
            rollback_cmd: None,
        };
    }

    if let Some(dir) = cwd.map(str::trim).filter(|d| !d.is_empty()) {
        emit_log(
            app,
            &run_id,
            target_id,
            "info",
            format!("在目录 {dir} 中执行 {target_name} 冒烟验证"),
        );
    } else {
        emit_log(
            app,
            &run_id,
            target_id,
            "info",
            format!("开始执行 {target_name} 冒烟验证"),
        );
    }

    #[cfg(windows)]
    let (program, args, display) = (
        "cmd",
        vec!["/C".to_string(), trimmed_cmd.to_string()],
        format!("cmd /C {trimmed_cmd}"),
    );

    #[cfg(not(windows))]
    let (program, args, display) = (
        "sh",
        vec!["-c".to_string(), trimmed_cmd.to_string()],
        format!("sh -c {trimmed_cmd}"),
    );

    let (success, exit_code, detail) =
        spawn_and_stream(app, &run_id, target_id, program, &args, cwd, &display).await;

    let summary = if success {
        format!("{target_name} 冒烟验证通过 (exit={exit_code})")
    } else {
        match detail {
            Some(line) => format!("{target_name} 冒烟验证失败 (exit={exit_code}): {line}"),
            None => format!("{target_name} 冒烟验证失败 (exit={exit_code})"),
        }
    };

    emit_log(
        app,
        &run_id,
        target_id,
        if success { "success" } else { "error" },
        &summary,
    );

    let _ = append_ledger(LedgerEntry {
        id: run_id.clone(),
        timestamp: now_iso(),
        target_id: target_id.to_string(),
        target_name: target_name.to_string(),
        action: "smoke_test".into(),
        from_version: None,
        to_version: None,
        success,
        summary: summary.clone(),
        rollback_cmd: None,
    });

    CommandResult {
        run_id,
        target_id: target_id.to_string(),
        success,
        exit_code,
        summary,
        rollback_cmd: None,
    }
}
