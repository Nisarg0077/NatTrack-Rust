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

#[derive(Debug, Serialize)]
pub struct DiagnosticsInfo {
    pub schema_version: i64,
    pub last_error: Option<String>,
    pub is_temp_fallback: bool,
    pub data_dir: String,
}

#[tauri::command]
pub fn get_diagnostics(service: State<'_, TelemetryService>) -> DiagnosticsInfo {
    let data_dir_path = service.get_data_dir();
    let is_temp_fallback = data_dir_path.starts_with(std::env::temp_dir());
    DiagnosticsInfo {
        schema_version: service.get_schema_version(),
        last_error: service.get_last_error(),
        is_temp_fallback,
        data_dir: data_dir_path.to_string_lossy().to_string(),
    }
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
    #[cfg(target_os = "android")]
    {
        crate::commands::android::set_android_system_bars(is_dark);
    }
    Ok(())
}

#[derive(Debug, Serialize)]
pub struct SystemThemeInfo {
    pub is_dark: bool,
    pub accent_color: Option<String>,
    pub supports_monet: bool,
    pub primary: Option<String>,
    pub secondary: Option<String>,
    pub tertiary: Option<String>,
    pub surface: Option<String>,
}

#[cfg(target_os = "windows")]
fn read_windows_dword(subkey: &str, value_name: &str) -> Option<u32> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegOpenKeyExW, RegQueryValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ, REG_DWORD,
    };

    let subkey_w: Vec<u16> = OsStr::new(subkey).encode_wide().chain(std::iter::once(0)).collect();
    let val_w: Vec<u16> = OsStr::new(value_name).encode_wide().chain(std::iter::once(0)).collect();

    unsafe {
        let mut hkey: HKEY = std::ptr::null_mut();
        if RegOpenKeyExW(HKEY_CURRENT_USER, subkey_w.as_ptr(), 0, KEY_READ, &mut hkey) != 0 {
            return None;
        }
        let mut data: u32 = 0;
        let mut data_len: u32 = std::mem::size_of::<u32>() as u32;
        let mut reg_type: u32 = 0;
        let status = RegQueryValueExW(
            hkey,
            val_w.as_ptr(),
            std::ptr::null_mut(),
            &mut reg_type,
            &mut data as *mut u32 as *mut u8,
            &mut data_len,
        );
        RegCloseKey(hkey);
        if status == 0 && reg_type == REG_DWORD {
            Some(data)
        } else {
            None
        }
    }
}

#[cfg(target_os = "windows")]
pub fn windows_system_is_dark() -> bool {
    read_windows_dword(
        r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
        "AppsUseLightTheme",
    )
    .map(|v| v == 0)
    .unwrap_or(true)
}

#[tauri::command]
pub fn get_system_theme() -> SystemThemeInfo {
    #[cfg(target_os = "windows")]
    {
        let is_dark = windows_system_is_dark();
        let abgr = read_windows_dword(r"Software\Microsoft\Windows\DWM", "AccentColor")
            .or_else(|| {
                read_windows_dword(
                    r"Software\Microsoft\Windows\CurrentVersion\Explorer\Accent",
                    "AccentColorMenu",
                )
            });
        let accent_color = abgr.map(|c| {
            let r = c & 0xFF;
            let g = (c >> 8) & 0xFF;
            let b = (c >> 16) & 0xFF;
            format!("#{:02X}{:02X}{:02X}", r, g, b)
        });
        return SystemThemeInfo {
            is_dark,
            accent_color,
            supports_monet: true,
            primary: None,
            secondary: None,
            tertiary: None,
            surface: None,
        };
    }

    #[cfg(target_os = "android")]
    {
        if let Some(raw) = crate::commands::android::get_android_system_theme_raw() {
            let parts: Vec<&str> = raw.split('|').collect();
            let is_dark = parts.first().map(|s| *s == "true").unwrap_or(true);
            let non_empty = |idx: usize| -> Option<String> {
                parts
                    .get(idx)
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string())
            };
            let supports_monet = parts.get(2).map(|s| *s == "true").unwrap_or(false);
            return SystemThemeInfo {
                is_dark,
                accent_color: non_empty(1),
                supports_monet,
                primary: non_empty(3),
                secondary: non_empty(4),
                tertiary: non_empty(5),
                surface: non_empty(6),
            };
        }
    }

    #[allow(unreachable_code)]
    SystemThemeInfo {
        is_dark: true,
        accent_color: None,
        supports_monet: false,
        primary: None,
        secondary: None,
        tertiary: None,
        surface: None,
    }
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
