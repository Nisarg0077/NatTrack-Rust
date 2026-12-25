pub mod commands;
pub mod errors;
pub mod platform;
pub mod services;

use tauri::Manager;
use services::TelemetryService;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            // Telemetry Commands
            commands::get_dashboard,
            commands::get_telemetry_summary,
            commands::get_realtime,
            commands::refresh_telemetry,
            commands::check_quota_alert,
            commands::send_os_notification,
            // App Usage Commands
            commands::get_apps,
            commands::get_app_trend,
            commands::get_app_icon,
            // Export & Database Backup Commands
            commands::export_report,
            commands::get_export_history,
            commands::delete_export_record,
            commands::open_file_location,
            commands::share_report,
            commands::export_database,
            commands::import_database,
            commands::list_database_backups,
            commands::get_storage_paths,
            // Settings & System Info Commands
            commands::get_settings,
            commands::update_settings,
            commands::set_window_theme,
            commands::get_system_theme,
            commands::get_system_info,
            commands::get_diagnostics,
            commands::download_and_install_update,
            // Android Native Bridge Commands
            commands::get_android_permissions,
            commands::request_android_usage_access,
            commands::request_android_notification_permission,
            commands::request_android_battery_optimization,
            commands::set_android_background_service,
            commands::set_android_boot_start,
            commands::save_android_public_file,
            commands::show_android_quota_notification,
            commands::update_android_notification_telemetry,
        ])
        .setup(move |app| {
            // 1. Initialize a single TelemetryService instance (app_data_dir -> default -> temp)
            let telemetry_service = app
                .path()
                .app_data_dir()
                .ok()
                .and_then(|app_dir| {
                    let _ = std::fs::create_dir_all(&app_dir);
                    TelemetryService::with_storage_dir(app_dir).ok()
                })
                .or_else(|| TelemetryService::new().ok())
                .unwrap_or_else(|| {
                    let tmp = std::env::temp_dir();
                    log::warn!(
                        "Primary storage unavailable; falling back to temporary directory: {}",
                        tmp.display()
                    );
                    TelemetryService::with_storage_dir(tmp)
                        .unwrap_or_else(|fatal| panic!("Fatal: Failed to initialize storage: {}", fatal))
                });

            // 2. Start background telemetry worker & register managed state
            telemetry_service.start_worker();
            app.manage(telemetry_service);

            // 3. Desktop system tray and window lifecycle
            #[cfg(desktop)]
            {
                if let Err(e) = platform::desktop::setup_desktop_integration(app.handle()) {
                    log::warn!("Desktop integration error: {}", e);
                }
            }

            // 4. Mobile platform hooks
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
