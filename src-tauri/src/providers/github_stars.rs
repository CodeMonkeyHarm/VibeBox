use crate::models::{AppConfig, GitRepoTargetConfig, StarredRepo};
use crate::providers::{hidden_cmd, run_cmd_timeout};
use crate::state;
use serde::Deserialize;
use std::collections::HashMap;
use std::path::Path;
use std::time::Duration;

const GRAPHQL_QUERY: &str = r#"
query {
  viewer {
    starredRepositories(first: 40, orderBy: { field: STARRED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        description
        url
        stargazerCount
        pushedAt
        primaryLanguage {
          name
        }
        latestRelease {
          tagName
          name
          publishedAt
          url
        }
        defaultBranchRef {
          target {
            ... on Commit {
              oid
              committedDate
              messageHeadline
            }
          }
        }
      }
    }
  }
}
"#;

#[derive(Debug, Deserialize)]
struct GraphQlResponse {
    data: Option<GraphQlData>,
    errors: Option<Vec<GraphQlError>>,
}

#[derive(Debug, Deserialize)]
struct GraphQlError {
    message: String,
}

#[derive(Debug, Deserialize)]
struct GraphQlData {
    viewer: Option<GraphQlViewer>,
}

#[derive(Debug, Deserialize)]
struct GraphQlViewer {
    #[serde(rename = "starredRepositories")]
    starred_repositories: Option<StarredRepoConnection>,
}

#[derive(Debug, Deserialize)]
struct StarredRepoConnection {
    nodes: Vec<Option<StarredRepoNode>>,
}

#[derive(Debug, Deserialize)]
struct StarredRepoNode {
    #[serde(rename = "nameWithOwner")]
    name_with_owner: String,
    description: Option<String>,
    url: String,
    #[serde(rename = "stargazerCount")]
    stargazer_count: u64,
    #[serde(rename = "pushedAt")]
    pushed_at: Option<String>,
    #[serde(rename = "primaryLanguage")]
    primary_language: Option<PrimaryLanguage>,
    #[serde(rename = "latestRelease")]
    latest_release: Option<LatestRelease>,
    #[serde(rename = "defaultBranchRef")]
    default_branch_ref: Option<DefaultBranchRef>,
}

#[derive(Debug, Deserialize)]
struct PrimaryLanguage {
    name: String,
}

#[derive(Debug, Deserialize)]
struct LatestRelease {
    #[serde(rename = "tagName")]
    tag_name: String,
    name: Option<String>,
    #[serde(rename = "publishedAt")]
    published_at: Option<String>,
    url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DefaultBranchRef {
    target: Option<CommitTarget>,
}

#[derive(Debug, Deserialize)]
struct CommitTarget {
    oid: Option<String>,
    #[serde(rename = "committedDate")]
    committed_date: Option<String>,
    #[serde(rename = "messageHeadline")]
    message_headline: Option<String>,
}

/// Fetch the user's latest 40 starred GitHub repositories via `gh api graphql`,
/// falling back to direct `reqwest` GraphQL call if `cfg.github_token` is configured.
pub async fn fetch_starred_repos(cfg: &AppConfig) -> Result<Vec<StarredRepo>, String> {
    let raw_nodes = match fetch_via_gh_cli().await {
        Ok(nodes) => nodes,
        Err(gh_err) => {
            if let Some(token) = cfg
                .github_token
                .as_deref()
                .map(str::trim)
                .filter(|t| !t.is_empty())
            {
                fetch_via_reqwest(token).await.map_err(|req_err| {
                    format!("gh CLI failed ({gh_err}); GitHub token fallback failed ({req_err})")
                })?
            } else {
                return Err(format!(
                    "gh api graphql failed ({gh_err}); no fallback github_token configured"
                ));
            }
        }
    };

    let persistent = state::load_state();
    let local_repo_map = build_local_repo_map(&cfg.git_tool_repos).await;

    let mut repos = Vec::with_capacity(raw_nodes.len());
    for node in raw_nodes {
        let full_name = node.name_with_owner;
        let full_name_lower = full_name.to_ascii_lowercase();

        let (latest_release_tag, latest_release_name, latest_release_url, latest_release_at) =
            match node.latest_release {
                Some(rel) => (
                    Some(rel.tag_name),
                    rel.name,
                    rel.url,
                    rel.published_at,
                ),
                None => (None, None, None, None),
            };

        let (latest_commit_sha, latest_commit_date, latest_commit_msg) =
            match node.default_branch_ref.and_then(|r| r.target) {
                Some(commit) => {
                    let short_sha = commit.oid.map(|oid| oid.chars().take(7).collect::<String>());
                    (short_sha, commit.committed_date, commit.message_headline)
                }
                None => (None, None, None),
            };

        let pushed_at = node
            .pushed_at
            .or(latest_commit_date)
            .unwrap_or_default();

        let meta = persistent.stars.get(&full_name);
        let seen_version = meta.and_then(|m| m.seen_version.clone());

        let latest_marker = latest_release_tag
            .as_deref()
            .or(latest_commit_sha.as_deref());

        let has_unread_update = match (latest_marker, seen_version.as_deref()) {
            (Some(latest), Some(seen)) => latest != seen,
            (Some(_), None) => true,
            (None, _) => false,
        };

        let matched_local_path = local_repo_map.get(&full_name_lower).cloned();

        let local_path = meta
            .and_then(|m| m.local_path.clone())
            .or(matched_local_path);

        let mut deployment_tag = meta
            .map(|m| m.deployment_tag.clone())
            .unwrap_or_else(|| "none".to_string());

        if deployment_tag.is_empty() || deployment_tag == "none" {
            if local_path.is_some() {
                deployment_tag = "local".to_string();
            } else {
                deployment_tag = "none".to_string();
            }
        }

        repos.push(StarredRepo {
            full_name,
            description: node.description,
            url: node.url,
            stars: node.stargazer_count,
            language: node.primary_language.map(|l| l.name),
            pushed_at,
            latest_release_tag,
            latest_release_name,
            latest_release_url,
            latest_release_at,
            latest_commit_sha,
            latest_commit_msg,
            has_unread_update,
            seen_version,
            deployment_tag,
            local_path,
        });
    }

    Ok(repos)
}

async fn fetch_via_gh_cli() -> Result<Vec<StarredRepoNode>, String> {
    let mut cmd = hidden_cmd("gh");
    cmd.args(["api", "graphql", "-f", &format!("query={GRAPHQL_QUERY}")]);

    let output = run_cmd_timeout(&mut cmd, 20).await?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if stderr.is_empty() {
            format!("gh exited with code {}", output.status.code().unwrap_or(-1))
        } else {
            stderr
        });
    }

    parse_graphql_payload(&output.stdout)
}

async fn fetch_via_reqwest(token: &str) -> Result<Vec<StarredRepoNode>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| format!("reqwest client build failed: {e}"))?;

    let resp = client
        .post("https://api.github.com/graphql")
        .header("Authorization", format!("Bearer {token}"))
        .header("User-Agent", "VibeBox/0.1.0")
        .json(&serde_json::json!({ "query": GRAPHQL_QUERY }))
        .send()
        .await
        .map_err(|e| format!("request failed: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("HTTP {status}: {body}"));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("read response body failed: {e}"))?;

    parse_graphql_payload(&bytes)
}

fn parse_graphql_payload(bytes: &[u8]) -> Result<Vec<StarredRepoNode>, String> {
    let parsed: GraphQlResponse =
        serde_json::from_slice(bytes).map_err(|e| format!("invalid GraphQL JSON: {e}"))?;

    if let Some(errors) = parsed.errors {
        if !errors.is_empty() {
            let msgs: Vec<String> = errors.into_iter().map(|e| e.message).collect();
            return Err(format!("GraphQL errors: {}", msgs.join("; ")));
        }
    }

    let nodes = parsed
        .data
        .and_then(|d| d.viewer)
        .and_then(|v| v.starred_repositories)
        .map(|c| c.nodes.into_iter().flatten().collect())
        .unwrap_or_default();

    Ok(nodes)
}

async fn build_local_repo_map(repos: &[GitRepoTargetConfig]) -> HashMap<String, String> {
    let mut map = HashMap::new();

    for repo in repos {
        if let Some(homepage) = repo.homepage.as_deref() {
            if let Some(slug) = extract_github_slug(homepage) {
                map.insert(slug, repo.path.clone());
            }
        }

        if Path::new(&repo.path).exists() {
            let mut cmd = hidden_cmd("git");
            cmd.args(["-C", &repo.path, "remote", "get-url", "origin"]);
            if let Ok(out) = run_cmd_timeout(&mut cmd, 3).await {
                if out.status.success() {
                    let remote = String::from_utf8_lossy(&out.stdout);
                    if let Some(slug) = extract_github_slug(remote.trim()) {
                        map.entry(slug).or_insert_with(|| repo.path.clone());
                    }
                }
            }
        }
    }

    map
}

fn extract_github_slug(url: &str) -> Option<String> {
    let trimmed = url.trim().trim_end_matches('/');
    let rest = if let Some(idx) = trimmed.to_ascii_lowercase().find("github.com/") {
        &trimmed[idx + "github.com/".len()..]
    } else if let Some(idx) = trimmed.to_ascii_lowercase().find("github.com:") {
        &trimmed[idx + "github.com:".len()..]
    } else {
        return None;
    };

    let clean = rest.strip_suffix(".git").unwrap_or(rest);
    let mut parts = clean.split('/');
    let owner = parts.next()?.trim();
    let repo = parts.next()?.trim();
    if owner.is_empty() || repo.is_empty() {
        return None;
    }

    Some(format!(
        "{}/{}",
        owner.to_ascii_lowercase(),
        repo.to_ascii_lowercase()
    ))
}
