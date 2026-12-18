pub mod commands;
pub mod errors;
pub mod platform;
pub mod services;

use tauri::Manager;
use services::TelemetryService;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // 1. Initialize Telemetry Service
    let telemetry_service = TelemetryService::new().unwrap_or_else(|e| {
        log::error!("TelemetryService default initialization failed: {}. Falling back to temp directory.", e);
        TelemetryService::with_storage_dir(std::env::temp_dir())
            .unwrap_or_else(|fatal| panic!("Fatal: Failed to initialize fallback storage: {}", fatal))
    });

    // 2. Start Continuous Background Telemetry Worker
    telemetry_service.start_worker();

    // 3. Assemble Tauri 2.0 Application
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .manage(telemetry_service.clone())
        .invoke_handler(tauri::generate_handler![
            // Telemetry Commands
            commands::get_dashboard,
            commands::get_realtime,
            commands::refresh_telemetry,
            // App Usage Commands
            commands::get_apps,
            commands::get_app_trend,
            // Export Commands
            commands::export_report,
            commands::get_export_history,
            // Settings & System Info Commands
            commands::get_settings,
            commands::update_settings,
            commands::set_window_theme,
            commands::get_system_info,
        ])
        .setup(move |app| {
            // Android/iOS dynamic app data directory handling
            if let Ok(app_dir) = app.path().app_data_dir() {
                let _ = std::fs::create_dir_all(&app_dir);
                if let Ok(preferred_service) = TelemetryService::with_storage_dir(app_dir) {
                    preferred_service.start_worker();
                    app.manage(preferred_service);
                }
            }

            // Desktop system tray and window interception
            #[cfg(desktop)]
            {
                if let Err(e) = platform::desktop::setup_desktop_integration(app.handle()) {
                    log::warn!("Desktop integration error: {}", e);
                }
            }

            // Mobile platform hooks
            #[cfg(mobile)]
            {
                if let Err(e) = platform::mobile::setup_mobile_integration(app.handle()) {
                    log::warn!("Mobile integration error: {}", e);
                }
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running nettrack application");
}
