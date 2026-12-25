use crate::models::{
    now_iso, AppConfig, DependencyCategory, DependencyItem, GitRepoTargetConfig, ItemStatus,
    RiskLevel,
};
use crate::providers::{hidden_cmd, parse_major_version, run_cmd_timeout};
use serde::Deserialize;
use serde_json::Value;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use tokio::task::JoinSet;

/// Check uv, Rust/rustup, global npm packages, configured git tool repos,
/// Blender extensions, and optional NAS JSON feed concurrently.
pub async fn check_toolchains(cfg: &AppConfig) -> Vec<DependencyItem> {
    let (uv_item, rust_item, npm_items, git_items, blender_item, nas_items) = tokio::join!(
        check_uv(),
        check_rustup(),
        check_npm_globals(&cfg.npm_global_packages),
        check_git_repos(&cfg.git_tool_repos),
        check_blender_extensions(),
        check_nas_feed(cfg.nas_feed_path.as_deref()),
    );

    let mut items = Vec::new();
    items.push(uv_item);
    items.push(rust_item);
    items.extend(npm_items);
    items.extend(git_items);
    items.push(blender_item);
    items.extend(nas_items);
    items
}

async fn check_uv() -> DependencyItem {
    let checked_at = now_iso();
    let mut cmd = hidden_cmd("uv");
    cmd.arg("--version");

    let (current_version, status) = match run_cmd_timeout(&mut cmd, 3).await {
        Ok(out) if out.status.success() => {
            let stdout = String::from_utf8_lossy(&out.stdout);
            let ver = stdout
                .split_whitespace()
                .nth(1)
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());
            match ver {
                Some(v) => (Some(v), ItemStatus::UpToDate),
                None => {
                    let trimmed = stdout.trim();
                    if trimmed.is_empty() {
                        (None, ItemStatus::NotInstalled)
                    } else {
                        (Some(trimmed.to_string()), ItemStatus::UpToDate)
                    }
                }
            }
        }
        _ => (None, ItemStatus::NotInstalled),
    };

    DependencyItem {
        id: "uv-manager".to_string(),
        name: "uv (Python 工具链)".to_string(),
        category: DependencyCategory::Runtime,
        provider: "uv".to_string(),
        package_ref: "uv".to_string(),
        current_version,
        latest_version: None,
        status,
        risk: RiskLevel::Safe,
        risk_reason: "独立静态二进制 Python 与虚拟环境管理器，补丁更新安全可控".to_string(),
        description: "Astral 高速 Python 包、工具与项目虚拟环境管理器".to_string(),
        affected_projects: Vec::new(),
        can_direct_update: true,
        backup_hint: None,
        smoke_cmd: Some("uv --version".to_string()),
        homepage: Some("https://docs.astral.sh/uv/".to_string()),
        last_checked: checked_at,
    }
}

async fn check_rustup() -> DependencyItem {
    let checked_at = now_iso();

    let mut rustc_cmd = hidden_cmd("rustc");
    rustc_cmd.arg("--version");

    let mut rustup_cmd = hidden_cmd("rustup");
    rustup_cmd.arg("check");

    let (rustc_res, rustup_res) = tokio::join!(
        run_cmd_timeout(&mut rustc_cmd, 4),
        run_cmd_timeout(&mut rustup_cmd, 10),
    );

    let current_from_rustc = match rustc_res {
        Ok(out) if out.status.success() => {
            let stdout = String::from_utf8_lossy(&out.stdout);
            stdout
                .split_whitespace()
                .nth(1)
                .map(|s| s.trim().to_string())
        }
        _ => None,
    };

    let mut latest_version: Option<String> = None;
    let mut current_from_rustup: Option<String> = None;
    let mut update_found = false;

    if let Ok(out) = rustup_res {
        if out.status.success() {
            let stdout = String::from_utf8_lossy(&out.stdout);
            for line in stdout.lines() {
                let trimmed = line.trim();
                if !trimmed.starts_with("stable") {
                    continue;
                }
                if let Some(idx) = trimmed.find("Update available") {
                    let after_label = &trimmed[idx + "Update available".len()..];
                    let tail = after_label
                        .split_once(':')
                        .map(|(_, rest)| rest.trim())
                        .unwrap_or_else(|| after_label.trim());
                    if let Some((cur_part, lat_part)) = tail.split_once("->") {
                        let cur_tok = cur_part.split_whitespace().next().map(|s| s.to_string());
                        let lat_tok = lat_part.split_whitespace().next().map(|s| s.to_string());
                        if cur_tok.is_some() {
                            current_from_rustup = cur_tok;
                        }
                        if lat_tok.is_some() {
                            latest_version = lat_tok;
                            update_found = true;
                        }
                    }
                } else if let Some(idx) = trimmed.find("Up to date") {
                    let after_label = &trimmed[idx + "Up to date".len()..];
                    let tail = after_label
                        .split_once(':')
                        .map(|(_, rest)| rest.trim())
                        .unwrap_or_else(|| after_label.trim());
                    if let Some(cur_tok) = tail.split_whitespace().next() {
                        current_from_rustup = Some(cur_tok.to_string());
                    }
                }
                break;
            }
        }
    }

    let current_version = current_from_rustc.or(current_from_rustup);
    let status = match (&current_version, update_found) {
        (Some(_), true) => ItemStatus::UpdateAvailable,
        (Some(_), false) => ItemStatus::UpToDate,
        (None, _) => ItemStatus::NotInstalled,
    };

    DependencyItem {
        id: "rust-stable".to_string(),
        name: "Rust Toolchain (stable)".to_string(),
        category: DependencyCategory::Runtime,
        provider: "rustup".to_string(),
        package_ref: "stable".to_string(),
        current_version,
        latest_version,
        status,
        risk: RiskLevel::Safe,
        risk_reason: "Rust stable 通道向后兼容，可安全通过 rustup update 跟随升级".to_string(),
        description: "Rust 编译器与 Cargo 工具链 (stable)".to_string(),
        affected_projects: Vec::new(),
        can_direct_update: true,
        backup_hint: None,
        smoke_cmd: Some("rustc --version && cargo --version".to_string()),
        homepage: Some("https://rustup.rs".to_string()),
        last_checked: checked_at,
    }
}

async fn check_npm_globals(packages: &[String]) -> Vec<DependencyItem> {
    if packages.is_empty() {
        return Vec::new();
    }

    let checked_at = now_iso();

    let mut list_cmd = hidden_cmd("cmd");
    list_cmd.args(["/C", "npm", "list", "-g", "--depth=0", "--json"]);

    let mut outdated_cmd = hidden_cmd("cmd");
    outdated_cmd.args(["/C", "npm", "outdated", "-g", "--json"]);

    let (list_res, outdated_res) = tokio::join!(
        run_cmd_timeout(&mut list_cmd, 12),
        run_cmd_timeout(&mut outdated_cmd, 15),
    );

    let list_json: Option<Value> = list_res
        .ok()
        .and_then(|out| serde_json::from_slice::<Value>(&out.stdout).ok());

    // Note: `npm outdated -g --json` exits with code 1 when updates exist — always parse stdout.
    let outdated_json: Option<Value> = outdated_res
        .ok()
        .and_then(|out| serde_json::from_slice::<Value>(&out.stdout).ok());

    let mut items = Vec::with_capacity(packages.len());

    for pkg in packages {
        let cur_from_list = list_json
            .as_ref()
            .and_then(|v| v.get("dependencies"))
            .and_then(|d| d.get(pkg))
            .and_then(|entry| entry.get("version"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let outdated_entry = outdated_json.as_ref().and_then(|v| v.get(pkg));

        let cur_from_outdated = outdated_entry
            .and_then(|e| e.get("current"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let latest_from_outdated = outdated_entry
            .and_then(|e| e.get("latest"))
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let current_version = cur_from_list.or(cur_from_outdated);
        let (status, latest_version) = match (&current_version, latest_from_outdated) {
            (None, _) => (ItemStatus::NotInstalled, None),
            (Some(cur), Some(lat)) if cur != &lat => (ItemStatus::UpdateAvailable, Some(lat)),
            (Some(_), _) => (ItemStatus::UpToDate, None),
        };

        let is_prerelease = [&current_version, &latest_version]
            .iter()
            .filter_map(|v| v.as_deref())
            .any(|v| {
                let low = v.to_ascii_lowercase();
                low.contains("-rc") || low.contains("-beta")
            });

        let is_major_bump = match (&current_version, &latest_version) {
            (Some(cur), Some(lat)) => match (parse_major_version(cur), parse_major_version(lat)) {
                (Some(c), Some(l)) => l > c,
                _ => false,
            },
            _ => false,
        };

        let (risk, can_direct_update, risk_reason) = if is_prerelease || is_major_bump {
            let reason = if is_prerelease && is_major_bump {
                "检测到预发布版本 (-rc/-beta) 且跨大版本，建议先查阅变更日志再更新".to_string()
            } else if is_prerelease {
                "检测到预发布版本 (-rc/-beta)，默认谨慎对待并禁用一键盲升".to_string()
            } else {
                "检测到跨大版本更新，可能存在 CLI 参数或配置破坏性变更".to_string()
            };
            (RiskLevel::Caution, false, reason)
        } else {
            (
                RiskLevel::Safe,
                true,
                "全局 npm CLI 工具，同大版本补丁升级风险低".to_string(),
            )
        };

        let id = format!(
            "npm-{}",
            pkg.trim_start_matches('@').replace(['/', '.'], "-")
        );

        let smoke_cmd = match pkg.as_str() {
            "pnpm" => Some("cmd /C pnpm --version".to_string()),
            "@openai/codex" => Some("cmd /C codex --version".to_string()),
            "@deepseek-ai/dsh" => Some("cmd /C dsh --version".to_string()),
            _ => None,
        };

        items.push(DependencyItem {
            id,
            name: pkg.clone(),
            category: DependencyCategory::AiCli,
            provider: "npm_global".to_string(),
            package_ref: pkg.clone(),
            current_version,
            latest_version,
            status,
            risk,
            risk_reason,
            description: format!("全局 npm 工具包 ({pkg})"),
            affected_projects: Vec::new(),
            can_direct_update,
            backup_hint: None,
            smoke_cmd,
            homepage: Some(format!("https://www.npmjs.com/package/{pkg}")),
            last_checked: checked_at.clone(),
        });
    }

    items
}

async fn check_git_repos(repos: &[GitRepoTargetConfig]) -> Vec<DependencyItem> {
    let mut join_set = JoinSet::new();
    for (idx, repo) in repos.iter().cloned().enumerate() {
        join_set.spawn(async move { (idx, check_single_git_repo(repo).await) });
    }

    let mut results: Vec<(usize, DependencyItem)> = Vec::with_capacity(repos.len());
    while let Some(res) = join_set.join_next().await {
        if let Ok(pair) = res {
            results.push(pair);
        }
    }

    results.sort_by_key(|(idx, _)| *idx);
    results.into_iter().map(|(_, item)| item).collect()
}

async fn check_single_git_repo(repo: GitRepoTargetConfig) -> DependencyItem {
    let checked_at = now_iso();
    let repo_path = Path::new(&repo.path);

    if !repo_path.exists() {
        return DependencyItem {
            id: repo.id,
            name: repo.name,
            category: repo.category,
            provider: "git_repo".to_string(),
            package_ref: repo.path,
            current_version: None,
            latest_version: None,
            status: ItemStatus::NotInstalled,
            risk: repo.risk,
            risk_reason: repo.risk_reason,
            description: repo.description,
            affected_projects: Vec::new(),
            can_direct_update: false,
            backup_hint: None,
            smoke_cmd: repo.smoke_cmd,
            homepage: repo.homepage,
            last_checked: checked_at,
        };
    }

    let mut head_cmd = hidden_cmd("git");
    head_cmd.args(["-C", &repo.path, "rev-parse", "--short", "HEAD"]);

    let mut tag_cmd = hidden_cmd("git");
    tag_cmd.args(["-C", &repo.path, "describe", "--tags", "--abbrev=0"]);

    let mut fetch_cmd = hidden_cmd("git");
    fetch_cmd.args(["-C", &repo.path, "fetch", "--quiet"]);

    let (head_res, tag_res, _fetch_res) = tokio::join!(
        run_cmd_timeout(&mut head_cmd, 4),
        run_cmd_timeout(&mut tag_cmd, 4),
        run_cmd_timeout(&mut fetch_cmd, 8),
    );

    let sha = head_res
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty());

    let tag = tag_res
        .ok()
        .filter(|o| o.status.success())
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .filter(|s| !s.is_empty());

    let current_version = match (tag, sha) {
        (Some(t), Some(s)) => Some(format!("{t} ({s})")),
        (Some(t), None) => Some(t),
        (None, Some(s)) => Some(s),
        (None, None) => None,
    };

    let mut behind_cmd = hidden_cmd("git");
    behind_cmd.args(["-C", &repo.path, "rev-list", "--count", "HEAD..@{u}"]);

    let incoming_count: usize = run_cmd_timeout(&mut behind_cmd, 4)
        .await
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| {
            String::from_utf8_lossy(&o.stdout)
                .trim()
                .parse::<usize>()
                .ok()
        })
        .unwrap_or(0);

    let (status, latest_version) = if current_version.is_none() {
        (ItemStatus::Error, None)
    } else if incoming_count > 0 {
        (
            ItemStatus::UpdateAvailable,
            Some(format!("+{incoming_count} commits")),
        )
    } else {
        (ItemStatus::UpToDate, None)
    };

    let can_direct_update = repo.risk == RiskLevel::Safe;

    DependencyItem {
        id: repo.id,
        name: repo.name,
        category: repo.category,
        provider: "git_repo".to_string(),
        package_ref: repo.path,
        current_version,
        latest_version,
        status,
        risk: repo.risk,
        risk_reason: repo.risk_reason,
        description: repo.description,
        affected_projects: Vec::new(),
        can_direct_update,
        backup_hint: Some("拉取前自动确认 git status 干净".to_string()),
        smoke_cmd: repo.smoke_cmd,
        homepage: repo.homepage,
        last_checked: checked_at,
    }
}

async fn check_blender_extensions() -> DependencyItem {
    let checked_at = now_iso();

    let scan_result = tokio::task::spawn_blocking(scan_blender_extensions_sync)
        .await
        .unwrap_or(None);

    let (current_version, status, description) = match scan_result {
        Some(names) => {
            let count = names.len();
            let desc = if names.is_empty() {
                "已检测到 Blender 配置目录，暂未发现第三方扩展或 blender_mcp.py".to_string()
            } else {
                format!("已检测扩展/插件: {}", names.join(", "))
            };
            (
                Some(format!("{count} 个扩展/插件")),
                ItemStatus::UpToDate,
                desc,
            )
        }
        None => (
            None,
            ItemStatus::NotInstalled,
            r"未在 %APPDATA%\Blender Foundation\Blender\ 发现配置目录".to_string(),
        ),
    };

    DependencyItem {
        id: "blender-extensions".to_string(),
        name: "Blender 扩展与插件".to_string(),
        category: DependencyCategory::Creative,
        provider: "blender_ext".to_string(),
        package_ref: "blender-extensions".to_string(),
        current_version,
        latest_version: None,
        status,
        risk: RiskLevel::Caution,
        risk_reason: "Blender 扩展及 blender_mcp.py 与宿主 API 版本强耦合，请结合 Blender 核心版本谨慎更新"
            .to_string(),
        description,
        affected_projects: Vec::new(),
        can_direct_update: false,
        backup_hint: Some(r"建议先备份 %APPDATA%\Blender Foundation\Blender\".to_string()),
        smoke_cmd: None,
        homepage: Some("https://extensions.blender.org".to_string()),
        last_checked: checked_at,
    }
}

fn scan_blender_extensions_sync() -> Option<Vec<String>> {
    let appdata = std::env::var("APPDATA")
        .map(PathBuf::from)
        .ok()
        .or_else(dirs::config_dir)?;
    let blender_root = appdata.join("Blender Foundation").join("Blender");
    if !blender_root.exists() {
        return None;
    }

    let mut found: BTreeSet<String> = BTreeSet::new();

    if let Ok(ver_entries) = fs::read_dir(&blender_root) {
        for ver_entry in ver_entries.flatten() {
            let ver_path = ver_entry.path();
            if !ver_path.is_dir() {
                continue;
            }

            // Scan `<ver>/extensions/<repo>/<ext>` (and direct subdirs if flat).
            let ext_root = ver_path.join("extensions");
            if ext_root.is_dir() {
                if let Ok(repo_entries) = fs::read_dir(&ext_root) {
                    for repo_entry in repo_entries.flatten() {
                        let repo_path = repo_entry.path();
                        let repo_name = repo_entry.file_name().to_string_lossy().to_string();
                        if !repo_path.is_dir()
                            || repo_name.starts_with('.')
                            || repo_name == "__pycache__"
                        {
                            continue;
                        }

                        if repo_path.join("blender_manifest.toml").is_file() {
                            found.insert(repo_name);
                            continue;
                        }

                        if let Ok(ext_entries) = fs::read_dir(&repo_path) {
                            for ext_entry in ext_entries.flatten() {
                                let ext_path = ext_entry.path();
                                let ext_name =
                                    ext_entry.file_name().to_string_lossy().to_string();
                                if ext_name.starts_with('.') || ext_name == "__pycache__" {
                                    continue;
                                }
                                if ext_path.is_dir() {
                                    found.insert(ext_name);
                                } else if ext_name.ends_with(".py") {
                                    found.insert(ext_name);
                                }
                            }
                        }
                    }
                }
            }

            // Check `<ver>/scripts/addons/blender_mcp.py` (or `blender_mcp` package dir).
            let addons_dir = ver_path.join("scripts").join("addons");
            if addons_dir.join("blender_mcp.py").is_file()
                || addons_dir.join("blender_mcp").is_dir()
            {
                found.insert("blender_mcp.py".to_string());
            }
        }
    }

    Some(found.into_iter().collect())
}

#[derive(Debug, Deserialize)]
struct NasFeedEntry {
    id: String,
    name: String,
    current_version: Option<String>,
    latest_version: Option<String>,
    status: Option<String>,
    risk: Option<String>,
    description: Option<String>,
    homepage: Option<String>,
}

fn parse_nas_payload(content: &str, source_label: &str) -> Result<Vec<DependencyItem>, String> {
    let checked_at = now_iso();
    let val: serde_json::Value =
        serde_json::from_str(content).map_err(|e| format!("Invalid NAS JSON: {e}"))?;

    // Case 1: Array — could be standard VibeBox entries, WUD /api/containers, or Argus summary list
    if let Some(arr) = val.as_array() {
        let mut out = Vec::new();
        for (idx, obj) in arr.iter().enumerate() {
            // Detect WUD (What's Up Docker) container object: has `image` object or `updateAvailable`
            if obj.get("image").is_some() || obj.get("updateAvailable").is_some() {
                let name = obj
                    .get("displayName")
                    .or_else(|| obj.get("name"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("docker-container")
                    .to_string();
                let id = obj
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(|s| format!("wud-{s}"))
                    .unwrap_or_else(|| format!("wud-{idx}-{name}"));
                let current_version = obj
                    .pointer("/image/tag/value")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());
                let update_avail = obj
                    .get("updateAvailable")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                let latest_version = obj
                    .pointer("/result/tag")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string())
                    .filter(|l| Some(l) != current_version.as_ref());
                let status = if update_avail || latest_version.is_some() {
                    ItemStatus::UpdateAvailable
                } else {
                    ItemStatus::UpToDate
                };
                let watcher = obj
                    .get("watcher")
                    .and_then(|v| v.as_str())
                    .unwrap_or("NAS Docker");
                let homepage = obj
                    .pointer("/result/link")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());

                out.push(DependencyItem {
                    id,
                    name,
                    category: DependencyCategory::Nas,
                    provider: "wud_api".to_string(),
                    package_ref: source_label.to_string(),
                    current_version,
                    latest_version,
                    status,
                    risk: RiskLevel::Caution,
                    risk_reason: "来自 NAS WUD 容器监控接口，升级前请核对镜像 Release Notes 与数据卷备份".to_string(),
                    description: format!("WUD 监控容器 ({watcher})"),
                    affected_projects: Vec::new(),
                    can_direct_update: false,
                    backup_hint: Some("建议确认 NAS 容器 AppData / 数据库卷已备份".to_string()),
                    smoke_cmd: None,
                    homepage,
                    last_checked: checked_at.clone(),
                });
                continue;
            }

            // Detect Argus service summary object: has `status.deployed_version` or `status.latest_version`
            if obj.get("status").and_then(|s| s.as_object()).is_some() {
                let id_raw = obj
                    .get("id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("argus-service");
                let current_version = obj
                    .pointer("/status/deployed_version")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string());
                let latest_version = obj
                    .pointer("/status/latest_version")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string());
                let status = match (&current_version, &latest_version) {
                    (Some(c), Some(l)) if c != l => ItemStatus::UpdateAvailable,
                    (Some(_), _) => ItemStatus::UpToDate,
                    _ => ItemStatus::NotInstalled,
                };
                let homepage = obj
                    .get("url")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string());

                out.push(DependencyItem {
                    id: format!("argus-{id_raw}"),
                    name: id_raw.to_string(),
                    category: DependencyCategory::Nas,
                    provider: "argus_api".to_string(),
                    package_ref: source_label.to_string(),
                    current_version,
                    latest_version,
                    status,
                    risk: RiskLevel::Caution,
                    risk_reason: "来自 NAS Argus 版本监控接口，可通过 Argus 审批或派单 AI 核查变更日志".to_string(),
                    description: "Argus 远端监控服务".to_string(),
                    affected_projects: Vec::new(),
                    can_direct_update: false,
                    backup_hint: Some("升级前建议确认服务配置与持久化卷快照".to_string()),
                    smoke_cmd: None,
                    homepage,
                    last_checked: checked_at.clone(),
                });
                continue;
            }

            // Default: Standard VibeBox NasFeedEntry
            if let Ok(entry) = serde_json::from_value::<NasFeedEntry>(obj.clone()) {
                let status = match entry.status.as_deref().map(|s| s.to_ascii_lowercase()) {
                    Some(ref s) if s == "update_available" => ItemStatus::UpdateAvailable,
                    Some(ref s) if s == "up_to_date" => ItemStatus::UpToDate,
                    Some(ref s) if s == "not_installed" => ItemStatus::NotInstalled,
                    Some(ref s) if s == "error" => ItemStatus::Error,
                    _ => match (&entry.current_version, &entry.latest_version) {
                        (Some(c), Some(l)) if c != l => ItemStatus::UpdateAvailable,
                        (Some(_), _) => ItemStatus::UpToDate,
                        _ => ItemStatus::NotInstalled,
                    },
                };

                let risk = match entry.risk.as_deref().map(|s| s.to_ascii_lowercase()) {
                    Some(ref r) if r == "safe" => RiskLevel::Safe,
                    Some(ref r) if r == "locked" => RiskLevel::Locked,
                    _ => RiskLevel::Caution,
                };

                out.push(DependencyItem {
                    id: entry.id.clone(),
                    name: entry.name,
                    category: DependencyCategory::Nas,
                    provider: "nas_feed".to_string(),
                    package_ref: entry.id,
                    current_version: entry.current_version,
                    latest_version: entry.latest_version,
                    status,
                    risk,
                    risk_reason: "来自 NAS 订阅源，请通过 NAS 面板或派单 AI 核对容器升级".to_string(),
                    description: entry
                        .description
                        .unwrap_or_else(|| "NAS 远端服务依赖项".to_string()),
                    affected_projects: Vec::new(),
                    can_direct_update: false,
                    backup_hint: Some("升级前建议对 NAS Docker Compose / 卷数据打快照".to_string()),
                    smoke_cmd: None,
                    homepage: entry.homepage,
                    last_checked: checked_at.clone(),
                });
            }
        }
        return Ok(out);
    }

    Err("NAS JSON root must be an array (compatible with VibeBox JSON, WUD /api/containers, or Argus)".to_string())
}

pub async fn fetch_nas_feed_items(source: &str) -> Result<Vec<DependencyItem>, String> {
    let trimmed = source.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    let content = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(6))
            .build()
            .map_err(|e| format!("HTTP client error: {e}"))?;
        let resp = client
            .get(trimmed)
            .send()
            .await
            .map_err(|e| format!("Failed to connect to NAS URL ({trimmed}): {e}"))?;
        if !resp.status().is_success() {
            return Err(format!("NAS endpoint returned HTTP {}", resp.status()));
        }
        resp.text()
            .await
            .map_err(|e| format!("Failed reading NAS response: {e}"))?
    } else {
        let path = PathBuf::from(trimmed);
        if !path.is_file() {
            return Err(format!("NAS JSON file not found: {trimmed}"));
        }
        tokio::fs::read_to_string(&path)
            .await
            .map_err(|e| format!("Failed reading NAS file ({trimmed}): {e}"))?
    };

    parse_nas_payload(&content, trimmed)
}

async fn check_nas_feed(nas_feed_path: Option<&str>) -> Vec<DependencyItem> {
    let Some(source) = nas_feed_path else {
        return Vec::new();
    };
    fetch_nas_feed_items(source).await.unwrap_or_default()
}
