use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RiskLevel {
    Safe,
    Caution,
    Locked,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ItemStatus {
    UpToDate,
    UpdateAvailable,
    NotInstalled,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum DependencyCategory {
    Runtime,
    Creative,
    AiCli,
    Nas,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DependencyItem {
    pub id: String,
    pub name: String,
    pub category: DependencyCategory,
    /// winget | npm_global | uv | rustup | git_repo | blender_ext | nas_feed
    pub provider: String,
    pub package_ref: String,
    pub current_version: Option<String>,
    pub latest_version: Option<String>,
    pub status: ItemStatus,
    pub risk: RiskLevel,
    pub risk_reason: String,
    pub description: String,
    pub affected_projects: Vec<String>,
    pub can_direct_update: bool,
    pub backup_hint: Option<String>,
    pub smoke_cmd: Option<String>,
    pub homepage: Option<String>,
    pub last_checked: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WorkspaceProject {
    pub id: String,
    pub name: String,
    pub path: String,
    pub workspace_root: String,
    pub stack: Vec<String>,
    pub risk: RiskLevel,
    pub constraints: Vec<String>,
    pub linked_runtime_ids: Vec<String>,
    pub smoke_cmd: Option<String>,
    pub has_lockfile: bool,
    pub is_git_repo: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StarredRepo {
    pub full_name: String,
    pub description: Option<String>,
    pub url: String,
    pub stars: u64,
    pub language: Option<String>,
    pub pushed_at: String,
    pub latest_release_tag: Option<String>,
    pub latest_release_name: Option<String>,
    pub latest_release_url: Option<String>,
    pub latest_release_at: Option<String>,
    pub latest_commit_sha: Option<String>,
    pub latest_commit_msg: Option<String>,
    pub has_unread_update: bool,
    pub seen_version: Option<String>,
    /// none | local | nas
    pub deployment_tag: String,
    pub local_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LedgerEntry {
    pub id: String,
    pub timestamp: String,
    pub target_id: String,
    pub target_name: String,
    /// direct_update | smoke_test | ai_handoff
    pub action: String,
    pub from_version: Option<String>,
    pub to_version: Option<String>,
    pub success: bool,
    pub summary: String,
    pub rollback_cmd: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScanSummary {
    pub total_dependencies: usize,
    pub safe_updates: usize,
    pub caution_updates: usize,
    pub locked_updates: usize,
    pub up_to_date: usize,
    pub projects_scanned: usize,
    pub high_risk_projects: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FullScanReport {
    pub dependencies: Vec<DependencyItem>,
    pub projects: Vec<WorkspaceProject>,
    pub scanned_at: String,
    pub summary: ScanSummary,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogEvent {
    pub run_id: String,
    pub target_id: String,
    pub level: String, // info | stdout | stderr | success | error
    pub message: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandResult {
    pub run_id: String,
    pub target_id: String,
    pub success: bool,
    pub exit_code: i32,
    pub summary: String,
    pub rollback_cmd: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HandoffRequestItem {
    pub id: String,
    pub name: String,
    pub provider: String,
    pub package_ref: String,
    pub current_version: Option<String>,
    pub latest_version: Option<String>,
    pub risk: RiskLevel,
    pub risk_reason: String,
    pub affected_projects: Vec<String>,
    pub backup_hint: Option<String>,
    pub smoke_cmd: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HandoffResult {
    pub mode: String,
    pub dispatched: bool,
    pub prompt: String,
    pub conversation_id: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WingetTargetConfig {
    pub id: String,
    pub name: String,
    pub package_id: String,
    pub category: DependencyCategory,
    pub default_risk: RiskLevel,
    pub risk_reason: String,
    pub description: String,
    pub allow_direct_patch: bool,
    pub backup_hint: Option<String>,
    pub smoke_cmd: Option<String>,
    pub homepage: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitRepoTargetConfig {
    pub id: String,
    pub name: String,
    pub path: String,
    pub category: DependencyCategory,
    pub risk: RiskLevel,
    pub risk_reason: String,
    pub description: String,
    pub smoke_cmd: Option<String>,
    pub homepage: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub workspace_roots: Vec<String>,
    pub winget_targets: Vec<WingetTargetConfig>,
    pub npm_global_packages: Vec<String>,
    pub git_tool_repos: Vec<GitRepoTargetConfig>,
    pub nas_feed_path: Option<String>,
    pub github_token: Option<String>,
    /// antigravity | clipboard | codex_cli
    pub ai_handoff_mode: String,
    pub autostart_enabled: bool,
    pub project_smoke_overrides: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct StarMeta {
    pub seen_version: Option<String>,
    pub deployment_tag: String,
    pub local_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PersistentState {
    pub stars: HashMap<String, StarMeta>,
    pub ledger: Vec<LedgerEntry>,
}

pub fn now_iso() -> String {
    chrono::Local::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true)
}
