export type RiskLevel = "safe" | "caution" | "locked";
export type ItemStatus = "up_to_date" | "update_available" | "not_installed" | "error";
export type DependencyCategory = "runtime" | "creative" | "ai_cli" | "nas";

export interface DependencyItem {
  id: string;
  name: string;
  category: DependencyCategory;
  provider: string;
  package_ref: string;
  current_version: string | null;
  latest_version: string | null;
  status: ItemStatus;
  risk: RiskLevel;
  risk_reason: string;
  description: string;
  affected_projects: string[];
  can_direct_update: boolean;
  backup_hint: string | null;
  smoke_cmd: string | null;
  homepage: string | null;
  last_checked: string;
}

export interface WorkspaceProject {
  id: string;
  name: string;
  path: string;
  workspace_root: string;
  stack: string[];
  risk: RiskLevel;
  constraints: string[];
  linked_runtime_ids: string[];
  smoke_cmd: string | null;
  has_lockfile: boolean;
  is_git_repo: boolean;
}

export interface StarredRepo {
  full_name: string;
  description: string | null;
  url: string;
  stars: number;
  language: string | null;
  pushed_at: string;
  latest_release_tag: string | null;
  latest_release_name: string | null;
  latest_release_url: string | null;
  latest_release_at: string | null;
  latest_commit_sha: string | null;
  latest_commit_msg: string | null;
  has_unread_update: boolean;
  seen_version: string | null;
  deployment_tag: "none" | "local" | "nas" | string;
  local_path: string | null;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  target_id: string;
  target_name: string;
  action: "direct_update" | "smoke_test" | "ai_handoff" | string;
  from_version: string | null;
  to_version: string | null;
  success: boolean;
  summary: string;
  rollback_cmd: string | null;
}

export interface ScanSummary {
  total_dependencies: number;
  safe_updates: number;
  caution_updates: number;
  locked_updates: number;
  up_to_date: number;
  projects_scanned: number;
  high_risk_projects: number;
}

export interface FullScanReport {
  dependencies: DependencyItem[];
  projects: WorkspaceProject[];
  scanned_at: string;
  summary: ScanSummary;
}

export interface LogEvent {
  run_id: string;
  target_id: string;
  level: "info" | "stdout" | "stderr" | "success" | "error" | string;
  message: string;
  timestamp: string;
}

export interface CommandResult {
  run_id: string;
  target_id: string;
  success: boolean;
  exit_code: number;
  summary: string;
  rollback_cmd: string | null;
}

export interface HandoffRequestItem {
  id: string;
  name: string;
  provider: string;
  package_ref: string;
  current_version: string | null;
  latest_version: string | null;
  risk: RiskLevel;
  risk_reason: string;
  affected_projects: string[];
  backup_hint: string | null;
  smoke_cmd: string | null;
}

export interface HandoffResult {
  mode: string;
  dispatched: boolean;
  prompt: string;
  conversation_id: string | null;
  message: string;
}

export interface WingetTargetConfig {
  id: string;
  name: string;
  package_id: string;
  category: DependencyCategory;
  default_risk: RiskLevel;
  risk_reason: string;
  description: string;
  allow_direct_patch: boolean;
  backup_hint: string | null;
  smoke_cmd: string | null;
  homepage: string | null;
}

export interface GitRepoTargetConfig {
  id: string;
  name: string;
  path: string;
  category: DependencyCategory;
  risk: RiskLevel;
  risk_reason: string;
  description: string;
  smoke_cmd: string | null;
  homepage: string | null;
}

export interface AppConfig {
  workspace_roots: string[];
  winget_targets: WingetTargetConfig[];
  npm_global_packages: string[];
  git_tool_repos: GitRepoTargetConfig[];
  nas_feed_path: string | null;
  github_token: string | null;
  ai_handoff_mode: "antigravity" | "clipboard" | "codex_cli" | string;
  autostart_enabled: boolean;
  project_smoke_overrides: Record<string, string>;
}

export type NavTab =
  | "overview"
  | "runtime"
  | "creative"
  | "ai_cli"
  | "projects"
  | "stars"
  | "nas"
  | "ledger"
  | "settings";
