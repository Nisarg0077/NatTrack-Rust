use serde::Serialize;
use tauri::State;
use nettrack_core::models::{DatabaseBackupRecord, DateRangeFilter, ExportFormat, ExportRecord};
use crate::errors::AppResult;
use crate::services::TelemetryService;

#[derive(Debug, Serialize)]
pub struct StoragePathsInfo {
    pub reports_dir: String,
    pub backups_dir: String,
    pub is_temp_fallback: bool,
}

#[tauri::command]
pub fn export_report(
    format: String,
    filter: Option<String>,
    custom_start: Option<String>,
    custom_end: Option<String>,
    service: State<'_, TelemetryService>,
) -> AppResult<ExportRecord> {
    let fmt = match format.to_lowercase().as_str() {
        "csv" => ExportFormat::Csv,
        _ => ExportFormat::Xlsx,
    };
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        Some("custom") => match (custom_start, custom_end) {
            (Some(start), Some(end)) if !start.is_empty() && !end.is_empty() => {
                DateRangeFilter::Custom { start, end }
            }
            _ => DateRangeFilter::Today,
        },
        _ => DateRangeFilter::Today,
    };
    service.export_report(fmt, f, None)
}

#[tauri::command]
pub fn get_export_history(service: State<'_, TelemetryService>) -> Vec<ExportRecord> {
    service.get_export_history()
}

#[tauri::command]
pub fn export_database(service: State<'_, TelemetryService>) -> AppResult<DatabaseBackupRecord> {
    service.export_database()
}

#[tauri::command]
pub fn import_database(
    json_content: String,
    service: State<'_, TelemetryService>,
) -> AppResult<DatabaseBackupRecord> {
    service.import_database_json(&json_content)
}

#[tauri::command]
pub fn list_database_backups(service: State<'_, TelemetryService>) -> Vec<DatabaseBackupRecord> {
    service.list_database_backups()
}

#[tauri::command]
pub fn get_storage_paths(service: State<'_, TelemetryService>) -> StoragePathsInfo {
    let export_dir = service.get_export_dir();
    let temp_dir = std::env::temp_dir();
    let is_temp_fallback = export_dir.starts_with(&temp_dir);
    StoragePathsInfo {
        reports_dir: export_dir.to_string_lossy().to_string(),
        backups_dir: service.get_backup_dir().to_string_lossy().to_string(),
        is_temp_fallback,
    }
}

#[tauri::command]
pub fn delete_export_record(
    id: String,
    file_path: String,
    service: State<'_, TelemetryService>,
) -> AppResult<()> {
    let p = std::path::Path::new(&file_path);
    if p.exists() {
        let _ = std::fs::remove_file(p);
    }
    #[cfg(target_os = "android")]
    {
        if let Some(file_name) = p.file_name().and_then(|n| n.to_str()) {
            crate::commands::android::delete_android_public_file(
                file_name.to_string(),
                "Reports".to_string(),
            );
        }
    }
    service.delete_export_record(&id)
}

#[cfg(target_os = "windows")]
fn normalize_windows_path(path: &str) -> String {
    let trimmed = path.strip_prefix(r"\\?\").unwrap_or(path);
    trimmed.replace('/', "\\")
}

#[cfg(target_os = "windows")]
fn copy_file_to_windows_clipboard(file_path: &str) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::{GlobalFree, POINT};
    use windows_sys::Win32::System::DataExchange::{
        CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
    };
    use windows_sys::Win32::System::Memory::{
        GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE, GMEM_ZEROINIT,
    };
    use windows_sys::Win32::UI::Shell::DROPFILES;

    const CF_HDROP: u32 = 15;

    let wide_path: Vec<u16> = OsStr::new(file_path)
        .encode_wide()
        .chain(std::iter::once(0))
        .chain(std::iter::once(0))
        .collect();

    let header_size = std::mem::size_of::<DROPFILES>();
    let total_bytes = header_size + wide_path.len() * std::mem::size_of::<u16>();

    unsafe {
        let hmem = GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, total_bytes);
        if hmem.is_null() {
            return Err("Failed to allocate clipboard memory".into());
        }

        let ptr = GlobalLock(hmem);
        if ptr.is_null() {
            let _ = GlobalFree(hmem);
            return Err("Failed to lock clipboard memory".into());
        }

        let dropfiles = DROPFILES {
            pFiles: header_size as u32,
            pt: POINT { x: 0, y: 0 },
            fNC: 0,
            fWide: 1,
        };
        std::ptr::write(ptr as *mut DROPFILES, dropfiles);

        let dest_u16 = (ptr as *mut u8).add(header_size) as *mut u16;
        std::ptr::copy_nonoverlapping(wide_path.as_ptr(), dest_u16, wide_path.len());
        let _ = GlobalUnlock(hmem);

        if OpenClipboard(std::ptr::null_mut()) == 0 {
            let _ = GlobalFree(hmem);
            return Err("Could not open Windows clipboard".into());
        }

        EmptyClipboard();
        let res = SetClipboardData(CF_HDROP, hmem);
        let _ = CloseClipboard();

        if res.is_null() {
            let _ = GlobalFree(hmem);
            return Err("Failed to set file on Windows clipboard".into());
        }
    }

    Ok(())
}

#[tauri::command]
pub fn open_file_location(#[allow(unused_variables)] file_path: String) -> AppResult<()> {
    #[cfg(target_os = "windows")]
    {
        let normalized = normalize_windows_path(&file_path);
        let p = std::path::Path::new(&normalized);
        if p.exists() {
            std::process::Command::new("explorer")
                .args(["/select,", &normalized])
                .spawn()
                .map_err(|e| crate::errors::AppError::Export(e.to_string()))?;
        } else if let Some(parent) = p.parent().filter(|d| d.exists()) {
            std::process::Command::new("explorer")
                .arg(parent)
                .spawn()
                .map_err(|e| crate::errors::AppError::Export(e.to_string()))?;
        } else {
            return Err(crate::errors::AppError::Export(
                "Report file or folder no longer exists".into(),
            ));
        }
    }
    #[cfg(target_os = "android")]
    {
        crate::commands::android::open_android_downloads()?;
    }
    Ok(())
}

#[tauri::command]
pub fn share_report(
    #[allow(unused_variables)] file_path: String,
    #[allow(unused_variables)] file_name: String,
) -> AppResult<String> {
    #[cfg(target_os = "android")]
    {
        crate::commands::android::share_android_file(file_path, file_name)?;
        Ok("Opened Android share sheet".to_string())
    }
    #[cfg(target_os = "windows")]
    {
        let normalized = normalize_windows_path(&file_path);
        let p = std::path::Path::new(&normalized);
        if !p.exists() {
            return Err(crate::errors::AppError::Export(format!(
                "Report file not found: {}",
                file_name
            )));
        }
        copy_file_to_windows_clipboard(&normalized)
            .map_err(crate::errors::AppError::Export)?;
        Ok(format!(
            "Copied {} to clipboard — paste (Ctrl+V) in any app to share",
            file_name
        ))
    }
    #[cfg(not(any(target_os = "android", target_os = "windows")))]
    {
        Ok("Sharing is not supported on this platform".to_string())
    }
}
