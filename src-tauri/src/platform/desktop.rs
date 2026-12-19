use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Runtime};
use crate::errors::{AppError, AppResult};
use crate::services::TelemetryService;

/// Apply native Windows 11 Mica (or Windows 10 Acrylic fallback) DWM backdrop blur
#[cfg(target_os = "windows")]
pub fn apply_native_vibrancy<R: Runtime>(window: &tauri::WebviewWindow<R>, is_dark: bool) {
    if window_vibrancy::apply_mica(window, Some(is_dark)).is_err() {
        let tint = if is_dark {
            Some((24, 24, 28, 175))
        } else {
            Some((245, 245, 248, 185))
        };
        let _ = window_vibrancy::apply_acrylic(window, tint);
    }
}

/// Configure system tray and desktop window lifecycle behaviors
pub fn setup_desktop_integration<R: Runtime>(app: &AppHandle<R>) -> AppResult<()> {
    // 1. Setup System Tray
    let show_item = MenuItem::with_id(app, "show", "Show NetTrack", true, None::<&str>)
        .map_err(|e| AppError::Platform(e.to_string()))?;
    let hide_item = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)
        .map_err(|e| AppError::Platform(e.to_string()))?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit NetTrack", true, None::<&str>)
        .map_err(|e| AppError::Platform(e.to_string()))?;
    let menu = Menu::with_items(app, &[&show_item, &hide_item, &quit_item])
        .map_err(|e| AppError::Platform(e.to_string()))?;

    let mut tray_builder = TrayIconBuilder::new()
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("NetTrack — Network Telemetry")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                }
            }
            "hide" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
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
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.unminimize();
                    let _ = w.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon() {
        tray_builder = tray_builder.icon(icon.clone());
    }

    let _tray = tray_builder
        .build(app)
        .map_err(|e| AppError::Platform(e.to_string()))?;

    // 2. Configure Desktop Window & Native DWM Vibrancy
    if let Some(main_window) = app.get_webview_window("main") {
        // Seamless WinUI 3 custom titlebar with native Mica frame
        let _ = main_window.set_decorations(false);

        let is_dark = app
            .try_state::<TelemetryService>()
            .map(|s| match s.get_settings().theme.as_str() {
                "light" => false,
                "dark" => true,
                _ => {
                    #[cfg(target_os = "windows")]
                    {
                        crate::commands::settings::windows_system_is_dark()
                    }
                    #[cfg(not(target_os = "windows"))]
                    {
                        true
                    }
                }
            })
            .unwrap_or(true);

        #[cfg(target_os = "windows")]
        apply_native_vibrancy(&main_window, is_dark);

        let _ = main_window.center();
        let _ = main_window.set_focus();

        // Intercept close button: minimize to tray if enabled in settings, otherwise exit
        let win_clone = main_window.clone();
        let app_handle = app.clone();
        main_window.on_window_event(move |event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let should_minimize = app_handle
                    .try_state::<TelemetryService>()
                    .map(|s| s.get_settings().minimize_to_tray)
                    .unwrap_or(true);

                if should_minimize {
                    api.prevent_close();
                    let _ = win_clone.hide();
                }
            }
        });
    }

    Ok(())
}
