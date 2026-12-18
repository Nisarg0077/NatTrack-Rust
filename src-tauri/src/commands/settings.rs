use serde::Serialize;
use tauri::State;
use nettrack_core::models::TelemetrySettings;
use crate::errors::AppResult;
use crate::services::TelemetryService;

#[derive(Debug, Serialize)]
pub struct SystemInfo {
    pub os: String,
    pub arch: String,
    pub platform: String,
    pub app_version: String,
    pub engine_backend: String,
    pub is_mobile: bool,
}

#[tauri::command]
pub fn get_settings(service: State<'_, TelemetryService>) -> TelemetrySettings {
    service.get_settings()
}

#[tauri::command]
pub fn update_settings(
    settings: TelemetrySettings,
    service: State<'_, TelemetryService>,
) -> AppResult<bool> {
    #[cfg(target_os = "windows")]
    {
        if settings.start_at_boot {
            if let Ok(exe) = std::env::current_exe() {
                if let Some(exe_str) = exe.to_str() {
                    if let Err(e) = nettrack_core::startup::DesktopStartup::enable(exe_str) {
                        log::warn!("Failed to enable Windows startup: {}", e);
                    }
                }
            }
        } else if let Err(e) = nettrack_core::startup::DesktopStartup::disable() {
            log::warn!("Failed to disable Windows startup: {}", e);
        }
    }

    service.update_settings(settings)?;
    Ok(true)
}

#[tauri::command]
pub fn set_window_theme(
    #[allow(unused_variables)] app: tauri::AppHandle,
    #[allow(unused_variables)] is_dark: bool,
) -> AppResult<()> {
    #[cfg(target_os = "windows")]
    {
        use tauri::Manager;
        if let Some(window) = app.get_webview_window("main") {
            crate::platform::desktop::apply_native_vibrancy(&window, is_dark);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn get_system_info() -> SystemInfo {
    let os = std::env::consts::OS.to_string();
    let arch = std::env::consts::ARCH.to_string();
    
    #[cfg(target_os = "android")]
    let platform = "android".to_string();
    #[cfg(target_os = "windows")]
    let platform = "windows".to_string();
    #[cfg(target_os = "macos")]
    let platform = "macos".to_string();
    #[cfg(target_os = "linux")]
    let platform = "linux".to_string();
    #[cfg(not(any(target_os = "android", target_os = "windows", target_os = "macos", target_os = "linux")))]
    let platform = "other".to_string();

    #[cfg(target_os = "windows")]
    let engine_backend = "Win32 IP Helper (GetIfTable2, GetExtendedTcpTable)".to_string();
    #[cfg(target_os = "android")]
    let engine_backend = "Android JNI TrafficStats & PackageManager".to_string();
    #[cfg(not(any(target_os = "windows", target_os = "android")))]
    let engine_backend = "Cross-Platform Simulated Driver".to_string();

    #[cfg(mobile)]
    let is_mobile = true;
    #[cfg(not(mobile))]
    let is_mobile = false;

    SystemInfo {
        os,
        arch,
        platform,
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        engine_backend,
        is_mobile,
    }
}
