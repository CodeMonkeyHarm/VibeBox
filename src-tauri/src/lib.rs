pub mod config;
pub mod handoff;
pub mod models;
pub mod providers;
pub mod runner;
pub mod state;

use models::{
    AppConfig, CommandResult, DependencyItem, FullScanReport, HandoffRequestItem, HandoffResult,
    LedgerEntry, StarredRepo, WorkspaceProject,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    utils::config::WindowEffectsConfig,
    window::{Color, Effect, EffectState},
    Manager,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

fn apply_glass_effect(window: &tauri::WebviewWindow, material: &str) -> Result<(), String> {
    let config = match material {
        "mica" => WindowEffectsConfig {
            effects: vec![Effect::Mica],
            state: Some(EffectState::Active),
            ..Default::default()
        },
        "tabbed" => WindowEffectsConfig {
            effects: vec![Effect::Tabbed],
            state: Some(EffectState::Active),
            ..Default::default()
        },
        _ => WindowEffectsConfig {
            effects: vec![Effect::Acrylic],
            state: Some(EffectState::Active),
            color: Some(Color(24, 24, 24, 155)),
            ..Default::default()
        },
    };
    window
        .set_effects(Some(config))
        .map_err(|e| format!("Failed to apply glass backdrop: {e}"))
}

#[tauri::command]
fn set_window_backdrop(app: tauri::AppHandle, material: String) -> Result<String, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    apply_glass_effect(&win, &material)?;
    Ok(material)
}

#[tauri::command]
async fn scan_all() -> Result<FullScanReport, String> {
    let cfg = config::load_config();
    Ok(providers::run_full_scan(&cfg).await)
}

#[tauri::command]
async fn fetch_stars() -> Result<Vec<StarredRepo>, String> {
    let cfg = config::load_config();
    providers::github_stars::fetch_starred_repos(&cfg).await
}

#[tauri::command]
fn mark_star_seen(full_name: String, version: String) -> Result<(), String> {
    state::update_star_meta(&full_name, Some(version), None, None)?;
    Ok(())
}

#[tauri::command]
fn set_star_deployment(
    full_name: String,
    tag: String,
    local_path: Option<String>,
) -> Result<(), String> {
    state::update_star_meta(&full_name, None, Some(tag), Some(local_path))?;
    Ok(())
}

#[tauri::command]
async fn run_direct_update(
    app: tauri::AppHandle,
    item: DependencyItem,
) -> Result<CommandResult, String> {
    Ok(runner::execute_direct_update(&app, &item).await)
}

#[tauri::command]
async fn run_smoke_test(
    app: tauri::AppHandle,
    target_id: String,
    target_name: String,
    cwd: Option<String>,
    command: String,
) -> Result<CommandResult, String> {
    Ok(runner::run_smoke_command(
        &app,
        &target_id,
        &target_name,
        cwd.as_deref(),
        &command,
    )
    .await)
}

#[tauri::command]
async fn dispatch_ai_handoff(
    items: Vec<HandoffRequestItem>,
    projects: Vec<WorkspaceProject>,
    extra_note: Option<String>,
) -> Result<HandoffResult, String> {
    let cfg = config::load_config();
    Ok(handoff::dispatch_ai_handoff(&cfg, items, projects, extra_note).await)
}

#[tauri::command]
fn get_ledger() -> Result<Vec<LedgerEntry>, String> {
    Ok(state::load_state().ledger)
}

#[tauri::command]
fn get_config(app: tauri::AppHandle) -> Result<AppConfig, String> {
    let mut cfg = config::load_config();
    if let Ok(enabled) = app.autolaunch().is_enabled() {
        cfg.autostart_enabled = enabled;
    }
    Ok(cfg)
}

#[tauri::command]
fn save_config(app: tauri::AppHandle, config: AppConfig) -> Result<(), String> {
    let _ = if config.autostart_enabled {
        app.autolaunch().enable()
    } else {
        app.autolaunch().disable()
    };
    crate::config::save_config(&config)
}

#[tauri::command]
fn set_autostart(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    if enabled {
        app.autolaunch()
            .enable()
            .map_err(|e| format!("Failed to enable autostart: {e}"))?;
    } else {
        app.autolaunch()
            .disable()
            .map_err(|e| format!("Failed to disable autostart: {e}"))?;
    }
    let mut cfg = config::load_config();
    cfg.autostart_enabled = enabled;
    let _ = config::save_config(&cfg);
    Ok(enabled)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = apply_glass_effect(&win, "acrylic");
            }

            let show_item =
                MenuItem::with_id(app, "show", "打开 VibeBox 工具箱", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出 VibeBox", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("VibeBox — 开发者依赖防崩工具箱")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.unminimize();
                            let _ = win.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_window_backdrop,
            scan_all,
            fetch_stars,
            mark_star_seen,
            set_star_deployment,
            run_direct_update,
            run_smoke_test,
            dispatch_ai_handoff,
            get_ledger,
            get_config,
            save_config,
            set_autostart,
        ])
        .run(tauri::generate_context!())
        .expect("error while running VibeBox");
}
