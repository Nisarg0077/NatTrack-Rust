use std::sync::Arc;
use tauri::Manager;
use tauri::State;

#[cfg(desktop)]
use tauri::menu::{Menu, MenuItem};
#[cfg(desktop)]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

use nettrack_core::models::{AppUsage, DashboardPayload, DateRangeFilter, ExportFormat, ExportRecord, RealtimeSpeed};
use nettrack_core::TelemetryEngine;

#[tauri::command]
fn get_dashboard(engine: State<'_, Arc<TelemetryEngine>>) -> DashboardPayload {
    engine.get_dashboard()
}

#[tauri::command]
fn get_realtime(engine: State<'_, Arc<TelemetryEngine>>) -> RealtimeSpeed {
    engine.get_current_speed()
}

#[tauri::command]
fn get_apps(filter: Option<String>, engine: State<'_, Arc<TelemetryEngine>>) -> Vec<AppUsage> {
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    engine.get_app_usages(&f)
}

#[tauri::command]
fn get_app_trend(package: String, engine: State<'_, Arc<TelemetryEngine>>) -> Vec<u64> {
    engine.get_app_7day_trend(&package)
}

#[tauri::command]
fn export_report(
    format: String,
    filter: Option<String>,
    engine: State<'_, Arc<TelemetryEngine>>,
) -> Result<ExportRecord, String> {
    let fmt = match format.to_lowercase().as_str() {
        "csv" => ExportFormat::Csv,
        _ => ExportFormat::Xlsx,
    };
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    engine.export_report(fmt, f, None)
}

#[tauri::command]
fn get_export_history(engine: State<'_, Arc<TelemetryEngine>>) -> Vec<ExportRecord> {
    engine.get_export_history()
}

#[tauri::command]
fn refresh_telemetry(engine: State<'_, Arc<TelemetryEngine>>) -> bool {
    let _ = engine.sample_once();
    true
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let engine = TelemetryEngine::new().unwrap_or_else(|e| {
        log::error!("TelemetryEngine initialization fallback: {}", e);
        TelemetryEngine::with_storage_dir(std::env::temp_dir())
            .unwrap_or_else(|_| panic!("Fatal: cannot start telemetry engine"))
    });
    engine.start_background_worker();

    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .manage(engine)
        .invoke_handler(tauri::generate_handler![
            get_dashboard,
            get_realtime,
            get_apps,
            get_app_trend,
            export_report,
            get_export_history,
            refresh_telemetry,
        ])
        .setup(|app| {
            // If app_data_dir is provided dynamically by OS (e.g. Android JNI context):
            if let Ok(app_dir) = app.path().app_data_dir() {
                let _ = std::fs::create_dir_all(&app_dir);
                if let Ok(preferred_engine) = TelemetryEngine::with_storage_dir(app_dir) {
                    preferred_engine.start_background_worker();
                    app.manage(preferred_engine);
                }
            }

            #[cfg(desktop)]
            {
                // Setup System Tray
                let show_item = MenuItem::with_id(app, "show", "Show NetTrack", true, None::<&str>)?;
                let hide_item = MenuItem::with_id(app, "hide", "Hide to Tray", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit NetTrack", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show_item, &hide_item, &quit_item])?;

                let mut tray_builder = TrayIconBuilder::new()
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .tooltip("NetTrack — High-Performance Network Telemetry")
                    .on_menu_event(|app, event| {
                        match event.id.as_ref() {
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
                        }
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

                let _tray = tray_builder.build(app)?;

                // Configure Desktop Window
                if let Some(main_window) = app.get_webview_window("main") {
                    let _ = main_window.center();
                    let _ = main_window.set_focus();

                    // Intercept close button -> minimize to system tray instead of exiting
                    let win_clone = main_window.clone();
                    main_window.on_window_event(move |event| {
                        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                            api.prevent_close();
                            let _ = win_clone.hide();
                        }
                    });
                }
            }
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building nettrack tauri application");
}
