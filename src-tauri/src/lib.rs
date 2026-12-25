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
    Manager, Theme,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

fn resolve_is_light(window: &tauri::WebviewWindow, theme_pref: Option<&str>) -> bool {
    match theme_pref {
        Some("light") => true,
        Some("dark") => false,
        _ => matches!(window.theme(), Ok(Theme::Light)),
    }
}

fn apply_glass_effect(
    window: &tauri::WebviewWindow,
    material: &str,
    theme_pref: Option<&str>,
) -> Result<(), String> {
    let os_theme = match theme_pref {
        Some("light") => Some(Theme::Light),
        Some("dark") => Some(Theme::Dark),
        _ => None,
    };
    let _ = window.set_theme(os_theme);

    let is_light = resolve_is_light(window, theme_pref);
    let acrylic_color = if is_light {
        Color(244, 247, 252, 206)
    } else {
        Color(16, 18, 22, 215)
    };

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
            color: Some(acrylic_color),
            ..Default::default()
        },
    };
    window
        .set_effects(Some(config))
        .map_err(|e| format!("Failed to apply glass backdrop: {e}"))
}

#[tauri::command]
fn set_window_backdrop(
    app: tauri::AppHandle,
    material: String,
    theme: Option<String>,
) -> Result<String, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    apply_glass_effect(&win, &material, theme.as_deref())?;
    Ok(material)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://") || trimmed.starts_with("http://")) {
        return Err("Only http/https URLs are permitted".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Failed to open browser: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn test_nas_feed(source: String) -> Result<Vec<DependencyItem>, String> {
    providers::toolchain::fetch_nas_feed_items(&source).await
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
                let _ = apply_glass_effect(&win, "acrylic", None);
            }

            let show_item =
                MenuItem::with_id(app, "show", "打开灵匣 (VibeBox)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "退出灵匣 (VibeBox)", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("灵匣 (VibeBox) — 开发者依赖防崩工具箱")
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
            open_external_url,
            test_nas_feed,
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
