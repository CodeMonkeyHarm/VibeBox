use vibebox_lib::config::default_config;
use vibebox_lib::models::ItemStatus;
use vibebox_lib::providers::{github_stars, run_full_scan};

#[tokio::test]
async fn live_full_scan_and_stars_smoke() {
    let cfg = default_config();
    let report = run_full_scan(&cfg).await;

    println!(
        "=== VIBEBOX LIVE SCAN SUMMARY ===\nDeps: {}, SafeUpdates: {}, CautionUpdates: {}, LockedUpdates: {}, Projects: {}, HighRiskProjects: {}",
        report.summary.total_dependencies,
        report.summary.safe_updates,
        report.summary.caution_updates,
        report.summary.locked_updates,
        report.summary.projects_scanned,
        report.summary.high_risk_projects
    );

    for dep in &report.dependencies {
        println!(
            "  [DEP] {:<20} | {:<10} | {:?} -> {:?} | status={:?} | risk={:?} | direct={} | affected={:?}",
            dep.name,
            dep.provider,
            dep.current_version,
            dep.latest_version,
            dep.status,
            dep.risk,
            dep.can_direct_update,
            dep.affected_projects
        );
    }

    for proj in &report.projects {
        println!(
            "  [PRJ] {:<24} | risk={:?} | stack={:?} | constraints={:?}",
            proj.name, proj.risk, proj.stack, proj.constraints
        );
    }

    assert!(!report.dependencies.is_empty(), "Expected at least one dependency item");
    assert!(
        report
            .dependencies
            .iter()
            .any(|d| d.id == "git-core" && d.status != ItemStatus::NotInstalled),
        "Expected git-core to be detected"
    );

    match github_stars::fetch_starred_repos(&cfg).await {
        Ok(stars) => {
            println!("=== GITHUB STARS LIVE FETCH: {} repos ===", stars.len());
            for s in stars.iter().take(5) {
                println!(
                    "  [STAR] {} | ★{} | release={:?} | commit={:?} | deploy={} | unread={}",
                    s.full_name,
                    s.stars,
                    s.latest_release_tag,
                    s.latest_commit_sha,
                    s.deployment_tag,
                    s.has_unread_update
                );
            }
            assert!(!stars.is_empty(), "Expected starred repos from gh CLI");
        }
        Err(e) => {
            panic!("GitHub stars fetch failed: {e}");
        }
    }
}
