pub mod github_stars;
pub mod toolchain;
pub mod winget;
pub mod workspace;

use crate::models::{
    now_iso, AppConfig, DependencyItem, FullScanReport, ItemStatus, RiskLevel, ScanSummary,
};
use std::collections::HashSet;
use std::process::{Output, Stdio};
use std::time::Duration;
use tokio::process::Command;

/// Create a `tokio::process::Command` that will never flash a console window on Windows
/// and cleans up the child process if dropped on timeout.
pub fn hidden_cmd(program: &str) -> Command {
    let mut cmd = Command::new(program);
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    #[cfg(windows)]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

/// Run a prepared `Command` with a hard timeout, returning its `Output` or an error message.
pub async fn run_cmd_timeout(cmd: &mut Command, timeout_secs: u64) -> Result<Output, String> {
    match tokio::time::timeout(Duration::from_secs(timeout_secs), cmd.output()).await {
        Ok(Ok(output)) => Ok(output),
        Ok(Err(e)) => Err(format!("spawn failed: {e}")),
        Err(_) => Err(format!("timed out after {timeout_secs}s")),
    }
}

/// Extract the leading major version integer from a version string such as
/// `"24.1.0"`, `"v3.15.2"`, `"< 3.15.2"`, or `"1.85.0-rc.1"`.
pub fn parse_major_version(version: &str) -> Option<u64> {
    let trimmed = version.trim();
    let start = trimmed.find(|c: char| c.is_ascii_digit())?;
    let digits: String = trimmed[start..]
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    if digits.is_empty() {
        None
    } else {
        digits.parse::<u64>().ok()
    }
}

/// Run winget, toolchain, and workspace scans concurrently, cross-link affected projects,
/// and assemble the `FullScanReport`.
pub async fn run_full_scan(cfg: &AppConfig) -> FullScanReport {
    let (winget_deps, toolchain_deps, projects) = tokio::join!(
        winget::check_winget_targets(&cfg.winget_targets),
        toolchain::check_toolchains(cfg),
        workspace::scan_workspaces(cfg),
    );

    let mut dependencies: Vec<DependencyItem> =
        Vec::with_capacity(winget_deps.len() + toolchain_deps.len());
    dependencies.extend(winget_deps);
    dependencies.extend(toolchain_deps);

    for dep in &mut dependencies {
        let mut seen: HashSet<String> = dep.affected_projects.iter().cloned().collect();
        for project in &projects {
            if project.linked_runtime_ids.iter().any(|rid| rid == &dep.id)
                && seen.insert(project.name.clone())
            {
                dep.affected_projects.push(project.name.clone());
            }
        }
        dep.affected_projects.sort();
    }

    let mut safe_updates = 0usize;
    let mut caution_updates = 0usize;
    let mut locked_updates = 0usize;
    let mut up_to_date = 0usize;

    for dep in &dependencies {
        match dep.status {
            ItemStatus::UpdateAvailable => match dep.risk {
                RiskLevel::Safe => safe_updates += 1,
                RiskLevel::Caution => caution_updates += 1,
                RiskLevel::Locked => locked_updates += 1,
            },
            ItemStatus::UpToDate => up_to_date += 1,
            ItemStatus::NotInstalled | ItemStatus::Error => {}
        }
    }

    let high_risk_projects = projects
        .iter()
        .filter(|p| p.risk == RiskLevel::Locked)
        .count();

    let summary = ScanSummary {
        total_dependencies: dependencies.len(),
        safe_updates,
        caution_updates,
        locked_updates,
        up_to_date,
        projects_scanned: projects.len(),
        high_risk_projects,
    };

    FullScanReport {
        dependencies,
        projects,
        scanned_at: now_iso(),
        summary,
    }
}
