use crate::models::{now_iso, DependencyItem, ItemStatus, RiskLevel, WingetTargetConfig};
use crate::providers::{hidden_cmd, parse_major_version, run_cmd_timeout};
use tokio::task::JoinSet;

const WINGET_TIMEOUT_SECS: u64 = 20;

/// Check all configured winget targets concurrently and return dependency statuses
/// in the same order as `targets`.
pub async fn check_winget_targets(targets: &[WingetTargetConfig]) -> Vec<DependencyItem> {
    let mut join_set = JoinSet::new();

    for (idx, target) in targets.iter().cloned().enumerate() {
        join_set.spawn(async move { (idx, check_single_target(target).await) });
    }

    let mut results: Vec<(usize, DependencyItem)> = Vec::with_capacity(targets.len());
    while let Some(res) = join_set.join_next().await {
        if let Ok(pair) = res {
            results.push(pair);
        }
    }

    results.sort_by_key(|(idx, _)| *idx);
    results.into_iter().map(|(_, item)| item).collect()
}

async fn check_single_target(target: WingetTargetConfig) -> DependencyItem {
    let checked_at = now_iso();
    let mut cmd = hidden_cmd("winget");
    cmd.args([
        "list",
        "--id",
        &target.package_id,
        "--accept-source-agreements",
    ]);

    let parsed = match run_cmd_timeout(&mut cmd, WINGET_TIMEOUT_SECS).await {
        Ok(output) if output.status.success() => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            parse_winget_list_output(&stdout, &target.package_id)
        }
        _ => None,
    };

    let (current_version, latest_version, status) = match parsed {
        Some((Some(cur), Some(lat))) if cur != lat => {
            (Some(cur), Some(lat), ItemStatus::UpdateAvailable)
        }
        Some((Some(cur), _)) => (Some(cur), None, ItemStatus::UpToDate),
        _ => (None, None, ItemStatus::NotInstalled),
    };

    let major_bump = match (&current_version, &latest_version) {
        (Some(cur), Some(lat)) => match (parse_major_version(cur), parse_major_version(lat)) {
            (Some(cur_maj), Some(lat_maj)) => lat_maj > cur_maj,
            _ => false,
        },
        _ => false,
    };

    let (risk, risk_reason, can_direct_update) = if major_bump {
        (
            RiskLevel::Locked,
            format!(
                "{}（检测到跨大版本升级，已自动加锁拦截）",
                target.risk_reason
            ),
            false,
        )
    } else {
        let risk = target.default_risk.clone();
        let can_direct = target.allow_direct_patch && risk != RiskLevel::Locked;
        (risk, target.risk_reason.clone(), can_direct)
    };

    DependencyItem {
        id: target.id,
        name: target.name,
        category: target.category,
        provider: "winget".to_string(),
        package_ref: target.package_id,
        current_version,
        latest_version,
        status,
        risk,
        risk_reason,
        description: target.description,
        affected_projects: Vec::new(),
        can_direct_update,
        backup_hint: target.backup_hint,
        smoke_cmd: target.smoke_cmd,
        homepage: target.homepage,
        last_checked: checked_at,
    }
}

/// Locale-independent parser for `winget list --id <package_id>` output.
///
/// Finds the row containing `package_id` as a standalone token, slices everything
/// after it, merges standalone `<` with the following token (e.g. `< 3.15.2`), strips
/// trailing source identifiers (`winget` / `msstore`), and returns `(current, latest)`.
fn parse_winget_list_output(stdout: &str, package_id: &str) -> Option<(Option<String>, Option<String>)> {
    let needle_lower = package_id.to_ascii_lowercase();

    for raw_line in stdout.lines() {
        // Winget writes spinner progress separated by `\r`; keep the final segment.
        let line = raw_line.rsplit('\r').next().unwrap_or(raw_line);
        let Some(after) = find_after_package_id(line, package_id, &needle_lower) else {
            continue;
        };

        let raw_tokens: Vec<&str> = after.split_whitespace().collect();
        if raw_tokens.is_empty() {
            continue;
        }

        let mut tokens: Vec<String> = Vec::with_capacity(raw_tokens.len());
        let mut i = 0usize;
        while i < raw_tokens.len() {
            if raw_tokens[i] == "<" && i + 1 < raw_tokens.len() {
                tokens.push(format!("< {}", raw_tokens[i + 1]));
                i += 2;
            } else {
                tokens.push(raw_tokens[i].to_string());
                i += 1;
            }
        }

        if let Some(last) = tokens.last() {
            let last_lower = last.to_ascii_lowercase();
            if last_lower == "winget" || last_lower == "msstore" {
                tokens.pop();
            }
        }

        return match tokens.len() {
            0 => None,
            1 => Some((Some(tokens.remove(0)), None)),
            _ => {
                let current = tokens[0].clone();
                let latest = tokens[1].clone();
                Some((Some(current), Some(latest)))
            }
        };
    }

    None
}

/// Locate `package_id` inside `line` with token boundaries (whitespace or line start/end)
/// and return the slice immediately following `package_id`.
fn find_after_package_id<'a>(line: &'a str, package_id: &str, needle_lower: &str) -> Option<&'a str> {
    if let Some(idx) = line.find(package_id) {
        let end = idx + package_id.len();
        if has_token_boundaries(line, idx, end) {
            return Some(&line[end..]);
        }
    }

    // Fallback: case-insensitive match when ASCII length matches.
    let line_lower = line.to_ascii_lowercase();
    if line_lower.len() == line.len() {
        if let Some(idx) = line_lower.find(needle_lower) {
            let end = idx + needle_lower.len();
            if has_token_boundaries(line, idx, end) {
                return Some(&line[end..]);
            }
        }
    }

    None
}

fn has_token_boundaries(line: &str, start: usize, end: usize) -> bool {
    let left_ok = start == 0
        || line[..start]
            .chars()
            .next_back()
            .map(|c| c.is_whitespace())
            .unwrap_or(true);
    let right_ok = end >= line.len()
        || line[end..]
            .chars()
            .next()
            .map(|c| c.is_whitespace())
            .unwrap_or(true);
    left_ok && right_ok
}
