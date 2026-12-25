use crate::config::config_dir;
use crate::models::{LedgerEntry, PersistentState, StarMeta};
use std::fs;
use std::path::PathBuf;

fn state_path() -> PathBuf {
    config_dir().join("state.json")
}

pub fn load_state() -> PersistentState {
    let path = state_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(state) = serde_json::from_str::<PersistentState>(&content) {
            return state;
        }
    }
    PersistentState::default()
}

pub fn save_state(state: &PersistentState) -> Result<(), String> {
    let dir = config_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("Create state dir failed: {e}"))?;
    let path = state_path();
    let tmp = path.with_extension("json.tmp");
    let data = serde_json::to_string_pretty(state).map_err(|e| format!("Serialize state failed: {e}"))?;
    fs::write(&tmp, data).map_err(|e| format!("Write temp state failed: {e}"))?;
    fs::rename(&tmp, &path).map_err(|e| format!("Rename state failed: {e}"))?;
    Ok(())
}

pub fn append_ledger(entry: LedgerEntry) -> Result<Vec<LedgerEntry>, String> {
    let mut state = load_state();
    state.ledger.insert(0, entry);
    if state.ledger.len() > 200 {
        state.ledger.truncate(200);
    }
    save_state(&state)?;
    Ok(state.ledger)
}

pub fn update_star_meta(
    full_name: &str,
    seen_version: Option<String>,
    deployment_tag: Option<String>,
    local_path: Option<Option<String>>,
) -> Result<StarMeta, String> {
    let mut state = load_state();
    let meta = state
        .stars
        .entry(full_name.to_string())
        .or_insert_with(|| StarMeta {
            seen_version: None,
            deployment_tag: "none".into(),
            local_path: None,
        });
    if let Some(sv) = seen_version {
        meta.seen_version = Some(sv);
    }
    if let Some(dt) = deployment_tag {
        meta.deployment_tag = dt;
    }
    if let Some(lp) = local_path {
        meta.local_path = lp;
    }
    let result = meta.clone();
    save_state(&state)?;
    Ok(result)
}
