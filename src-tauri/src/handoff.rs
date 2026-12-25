use crate::models::{
    now_iso, AppConfig, HandoffRequestItem, HandoffResult, LedgerEntry, RiskLevel, WorkspaceProject,
};
use crate::state::append_ledger;
use std::collections::HashSet;
use std::fmt::Write as _;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

static HANDOFF_COUNTER: AtomicU64 = AtomicU64::new(1);

fn next_handoff_id() -> String {
    let seq = HANDOFF_COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("handoff-{}-{seq}", chrono::Local::now().timestamp_millis())
}

fn risk_label(risk: &RiskLevel) -> &'static str {
    match risk {
        RiskLevel::Safe => "安全 (Safe)",
        RiskLevel::Caution => "需谨慎 (Caution)",
        RiskLevel::Locked => "已加锁 (Locked)",
    }
}

fn build_short_title(items: &[HandoffRequestItem]) -> String {
    if items.is_empty() {
        return "环境安全检查".into();
    }
    let joined = items
        .iter()
        .map(|i| i.name.as_str())
        .collect::<Vec<_>>()
        .join(", ");
    let mut chars = joined.chars();
    let truncated: String = chars.by_ref().take(36).collect();
    if chars.next().is_some() {
        format!("{truncated}...")
    } else {
        truncated
    }
}

fn select_relevant_projects<'a>(
    items: &[HandoffRequestItem],
    projects: &'a [WorkspaceProject],
) -> Vec<&'a WorkspaceProject> {
    let affected_names: HashSet<&str> = items
        .iter()
        .flat_map(|item| item.affected_projects.iter().map(String::as_str))
        .collect();
    let item_ids: HashSet<&str> = items.iter().map(|item| item.id.as_str()).collect();

    let mut matched = Vec::new();
    let mut seen_ids = HashSet::new();

    // 1. Directly affected projects (by name or linked runtime id)
    for project in projects {
        let by_name = affected_names.contains(project.name.as_str());
        let by_runtime = project
            .linked_runtime_ids
            .iter()
            .any(|rid| item_ids.contains(rid.as_str()));
        if by_name || by_runtime {
            if seen_ids.insert(project.id.as_str()) {
                matched.push(project);
            }
        }
    }

    // 2. Also include locked/caution workspace projects so the Agent never violates redlines
    for project in projects {
        if matches!(project.risk, RiskLevel::Locked | RiskLevel::Caution)
            && seen_ids.insert(project.id.as_str())
        {
            matched.push(project);
        }
    }

    matched
}

fn build_handoff_prompt(
    items: &[HandoffRequestItem],
    projects: &[WorkspaceProject],
    extra_note: Option<&str>,
) -> String {
    let mut out = String::new();
    let _ = writeln!(out, "# VibeBox 安全更新与联动验证任务\n");
    let _ = writeln!(out, "> 生成时间: {}", now_iso());
    let _ = writeln!(
        out,
        "> 目标: 请按下方依赖清单与本地工作区项目红线，安全完成依赖更新、冒烟验证与结果汇总。\n"
    );

    let _ = writeln!(out, "## 1. 待处理依赖清单（共 {} 项）\n", items.len());
    if items.is_empty() {
        let _ = writeln!(out, "- 当前未指定具体依赖项，请结合项目红线与附加说明执行巡检。\n");
    } else {
        for (idx, item) in items.iter().enumerate() {
            let current = item.current_version.as_deref().unwrap_or("未安装/未知");
            let latest = item.latest_version.as_deref().unwrap_or("最新");
            let _ = writeln!(
                out,
                "### {}. {} (`{}`)",
                idx + 1,
                item.name,
                item.id
            );
            let _ = writeln!(
                out,
                "- **Provider / 包标识**: `{}` / `{}`",
                item.provider, item.package_ref
            );
            let _ = writeln!(out, "- **版本变更**: `{current}` -> `{latest}`");
            let _ = writeln!(out, "- **风险等级**: {}", risk_label(&item.risk));
            if !item.risk_reason.trim().is_empty() {
                let _ = writeln!(out, "- **风险说明**: {}", item.risk_reason.trim());
            }
            if !item.affected_projects.is_empty() {
                let _ = writeln!(
                    out,
                    "- **受影响项目**: {}",
                    item.affected_projects.join(", ")
                );
            }
            if let Some(hint) = item.backup_hint.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                let _ = writeln!(out, "- **备份提示**: {hint}");
            }
            if let Some(smoke) = item.smoke_cmd.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                let _ = writeln!(out, "- **冒烟命令**: `{smoke}`");
            }
            let _ = writeln!(out);
        }
    }

    let relevant_projects = select_relevant_projects(items, projects);
    let _ = writeln!(
        out,
        "## 2. 受影响及高风险工作区项目红线（共 {} 个）\n",
        relevant_projects.len()
    );
    if relevant_projects.is_empty() {
        let _ = writeln!(out, "- 暂无匹配的工作区项目红线记录。\n");
    } else {
        for project in relevant_projects {
            let stack_str = if project.stack.is_empty() {
                "未知".to_string()
            } else {
                project.stack.join(", ")
            };
            let _ = writeln!(
                out,
                "### {} [{}]",
                project.name,
                risk_label(&project.risk)
            );
            let _ = writeln!(out, "- **项目路径**: `{}`", project.path);
            let _ = writeln!(out, "- **技术栈**: {stack_str}");
            let _ = writeln!(
                out,
                "- **工程特征**: Lockfile={} | Git仓库={}",
                if project.has_lockfile { "有" } else { "无" },
                if project.is_git_repo { "是" } else { "否" }
            );
            if !project.constraints.is_empty() {
                let _ = writeln!(out, "- **红线约束**:");
                for constraint in &project.constraints {
                    let _ = writeln!(out, "  - {constraint}");
                }
            }
            if let Some(smoke) = project
                .smoke_cmd
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let _ = writeln!(out, "- **项目冒烟命令**: `{smoke}`");
            }
            let _ = writeln!(out);
        }
    }

    let _ = writeln!(out, "## 3. 五步安全执行协议（必须严格遵守）\n");
    let _ = writeln!(
        out,
        "1. **变更前备份快照**：在执行任何升级操作之前，先按上述备份提示完成配置文件、插件目录或当前状态备份，并记录升级前精确版本号/Commit SHA。"
    );
    let _ = writeln!(
        out,
        "2. **按拓扑顺序分步执行**：优先更新底层运行时与独立 CLI，再处理上层工具、扩展或 MCP 桥接仓库；每完成一项立即核对命令退出码与实际版本。"
    );
    let _ = writeln!(
        out,
        "3. **严守项目红线，禁止擅动加锁依赖**：绝不在主工作树中擅自升级标记为 `Locked`（已加锁）的组件或项目内部锁定依赖（如 lockfile / 目标框架版本）；如确需验证升级兼容性，必须在独立的 `git worktree` 隔离分支中操作。"
    );
    let _ = writeln!(
        out,
        "4. **执行只读冒烟验证**：升级后依次运行依赖自身及受影响项目的冒烟验证命令（`smoke_cmd`），确认版本正常、构建与核心功能无回归。"
    );
    let _ = writeln!(
        out,
        "5. **失败自动回滚与结果汇总**：若任意更新或冒烟验证失败，立即利用旧版本命令或备份快照回滚至升级前状态；最后输出简洁总结（成功项、跳过/回滚项、验证日志摘要与后续建议）。"
    );

    if let Some(note) = extra_note.map(str::trim).filter(|s| !s.is_empty()) {
        let _ = writeln!(out, "\n## 4. 用户附加说明\n");
        let _ = writeln!(out, "{note}");
    }

    out
}

async fn try_dispatch_antigravity(title: &str, prompt: &str) -> (bool, Option<String>, String) {
    let addr = std::env::var("ANTIGRAVITY_LS_ADDRESS")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());
    let token = std::env::var("ANTIGRAVITY_CSRF_TOKEN")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());

    let (Some(addr), Some(token)) = (addr, token) else {
        return (
            false,
            None,
            "未检测到 Antigravity 本地会话凭证 (ANTIGRAVITY_LS_ADDRESS / ANTIGRAVITY_CSRF_TOKEN)。已为您生成完整安全更新 Prompt，请点击「复制 Prompt」并粘贴到 Antigravity 中执行。".into(),
        );
    };

    let base_url = if addr.starts_with("http://") || addr.starts_with("https://") {
        addr.trim_end_matches('/').to_string()
    } else {
        format!("http://{}", addr.trim_end_matches('/'))
    };
    let endpoint = format!("{base_url}/product.v1.ConversationService/CreateConversation");

    let client = match reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
    {
        Ok(c) => c,
        Err(err) => {
            return (
                false,
                None,
                format!(
                    "初始化 HTTP 客户端失败 ({err})。已生成完整安全更新 Prompt，请点击「复制 Prompt」并粘贴到 Antigravity 中执行。"
                ),
            );
        }
    };

    let body = serde_json::json!({
        "title": title,
        "model": "flash",
        "tags": ["vibebox", "update"],
        "prompt": [{ "text": prompt }],
    });

    match client
        .post(&endpoint)
        .header("Content-Type", "application/json")
        .header("Connect-Protocol-Version", "1")
        .header("x-antigravity-csrf-token", token)
        .json(&body)
        .send()
        .await
    {
        Ok(resp) if resp.status().as_u16() == 200 => {
            let parsed = resp.json::<serde_json::Value>().await.ok();
            let conversation_id = parsed.as_ref().and_then(|val| {
                val.pointer("/conversation/id")
                    .or_else(|| val.get("id"))
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
            });
            let message = match &conversation_id {
                Some(cid) => format!("已成功派单至 Antigravity 新会话 (ID: {cid})"),
                None => "已成功派单至 Antigravity 新会话".into(),
            };
            (true, conversation_id, message)
        }
        Ok(resp) => {
            let status = resp.status();
            (
                false,
                None,
                format!(
                    "Antigravity 接口返回 HTTP {status}，自动派单未成功。已为您保留完整 Prompt，请点击「复制 Prompt」并手动粘贴到 Antigravity 中执行。"
                ),
            )
        }
        Err(err) => (
            false,
            None,
            format!(
                "无法连接本地 Antigravity 服务 ({err})。已为您生成完整安全更新 Prompt，请点击「复制 Prompt」并粘贴到 Antigravity 中执行。"
            ),
        ),
    }
}

pub async fn dispatch_ai_handoff(
    cfg: &AppConfig,
    items: Vec<HandoffRequestItem>,
    projects: Vec<WorkspaceProject>,
    extra_note: Option<String>,
) -> HandoffResult {
    let mode = cfg.ai_handoff_mode.trim().to_string();
    let prompt = build_handoff_prompt(&items, &projects, extra_note.as_deref());
    let short_title = build_short_title(&items);
    let title = format!("VibeBox 安全更新任务 ({short_title})");

    let (dispatched, conversation_id, message) = match mode.as_str() {
        "antigravity" => try_dispatch_antigravity(&title, &prompt).await,
        "clipboard" => (
            true,
            None,
            "已生成完整安全更新 Prompt（剪贴板模式），请点击「复制 Prompt」并粘贴到 AI Agent 中执行。".into(),
        ),
        "codex_cli" => (
            true,
            None,
            "已生成适配 Codex CLI 的完整安全更新 Prompt，请点击「复制 Prompt」并在 Codex CLI 会话中执行。".into(),
        ),
        other => (
            true,
            None,
            format!(
                "未识别的派单模式「{other}」，已回退为 Prompt 生成模式，请点击「复制 Prompt」并粘贴到您的 AI Agent 中执行。"
            ),
        ),
    };

    let (target_id, target_name, from_version, to_version) = if items.len() == 1 {
        let only = &items[0];
        (
            only.id.clone(),
            only.name.clone(),
            only.current_version.clone(),
            only.latest_version.clone(),
        )
    } else {
        (
            "ai-handoff-batch".to_string(),
            format!("AI 派单 ({short_title})"),
            None,
            None,
        )
    };

    let _ = append_ledger(LedgerEntry {
        id: next_handoff_id(),
        timestamp: now_iso(),
        target_id,
        target_name,
        action: "ai_handoff".into(),
        from_version,
        to_version,
        success: dispatched,
        summary: message.clone(),
        rollback_cmd: None,
    });

    HandoffResult {
        mode,
        dispatched,
        prompt,
        conversation_id,
        message,
    }
}
