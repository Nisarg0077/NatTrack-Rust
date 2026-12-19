use std::collections::HashMap;
use std::sync::{OnceLock, RwLock};
use tauri::State;
use nettrack_core::models::{AppUsage, DateRangeFilter};
use crate::services::TelemetryService;

#[tauri::command]
pub fn get_apps(filter: Option<String>, service: State<'_, TelemetryService>) -> Vec<AppUsage> {
    let f = match filter.as_deref() {
        Some("yesterday") => DateRangeFilter::Yesterday,
        Some("7d") => DateRangeFilter::Last7Days,
        Some("30d") => DateRangeFilter::Last30Days,
        _ => DateRangeFilter::Today,
    };
    service.get_apps(&f)
}

#[tauri::command]
pub fn get_app_trend(package: String, service: State<'_, TelemetryService>) -> Vec<u64> {
    service.get_app_trend(&package)
}

#[tauri::command]
pub fn get_app_icon(package_name: String) -> Option<String> {
    static ICON_CACHE: OnceLock<RwLock<HashMap<String, Option<String>>>> = OnceLock::new();
    let cache = ICON_CACHE.get_or_init(|| RwLock::new(HashMap::new()));

    if let Ok(guard) = cache.read() {
        if let Some(cached) = guard.get(&package_name) {
            return cached.clone();
        }
    }

    #[cfg(target_os = "android")]
    let icon = crate::commands::android::get_android_app_icon(package_name.clone());

    #[cfg(target_os = "windows")]
    let icon = extract_windows_app_icon(&package_name);

    #[cfg(not(any(target_os = "android", target_os = "windows")))]
    let icon: Option<String> = None;

    if let Ok(mut guard) = cache.write() {
        guard.insert(package_name, icon.clone());
    }

    icon
}

#[cfg(target_os = "windows")]
fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(((bytes.len() + 2) / 3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3F) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3F) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3F) as usize] as char
        } else {
            '='
        });
    }
    out
}

#[cfg(target_os = "windows")]
fn find_executable_path_by_name(exe_name: &str) -> Option<String> {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;
    use std::path::Path;
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };

    let target = exe_name.to_lowercase();
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE {
            return None;
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

        if Process32FirstW(snap, &mut entry) != 0 {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = OsString::from_wide(&entry.szExeFile[..len])
                    .to_string_lossy()
                    .to_lowercase();

                if name == target {
                    let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, entry.th32ProcessID);
                    if !handle.is_null() {
                        let mut buf = [0u16; 1024];
                        let mut size = buf.len() as u32;
                        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut size);
                        CloseHandle(handle);
                        if ok != 0 && size > 0 {
                            CloseHandle(snap);
                            return Some(
                                OsString::from_wide(&buf[..size as usize])
                                    .to_string_lossy()
                                    .to_string(),
                            );
                        }
                    }
                }

                if Process32NextW(snap, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
    }

    // Fallback to System32 if it's a known Windows binary
    let sys32 = format!(r"C:\Windows\System32\{}", exe_name);
    if Path::new(&sys32).exists() {
        return Some(sys32);
    }
    None
}

#[cfg(target_os = "windows")]
fn extract_windows_app_icon(exe_name: &str) -> Option<String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Graphics::Gdi::{
        DeleteObject, GetDC, GetDIBits, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER, BI_RGB,
        DIB_RGB_COLORS,
    };
    use windows_sys::Win32::UI::Shell::ExtractIconExW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{DestroyIcon, GetIconInfo, ICONINFO};

    let exe_path = find_executable_path_by_name(exe_name)?;
    let wide_path: Vec<u16> = OsStr::new(&exe_path).encode_wide().chain(Some(0)).collect();

    unsafe {
        let mut hicon = std::ptr::null_mut();
        let count = ExtractIconExW(wide_path.as_ptr(), 0, &mut hicon, std::ptr::null_mut(), 1);
        if count == 0 || hicon.is_null() {
            return None;
        }

        let mut icon_info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(hicon, &mut icon_info) == 0 {
            DestroyIcon(hicon);
            return None;
        }

        let hbm = if !icon_info.hbmColor.is_null() {
            icon_info.hbmColor
        } else {
            icon_info.hbmMask
        };

        let mut bm: BITMAP = std::mem::zeroed();
        if windows_sys::Win32::Graphics::Gdi::GetObjectW(
            hbm,
            std::mem::size_of::<BITMAP>() as i32,
            &mut bm as *mut _ as *mut _,
        ) == 0
        {
            if !icon_info.hbmColor.is_null() {
                DeleteObject(icon_info.hbmColor);
            }
            if !icon_info.hbmMask.is_null() {
                DeleteObject(icon_info.hbmMask);
            }
            DestroyIcon(hicon);
            return None;
        }

        let width = bm.bmWidth.max(1);
        let height = bm.bmHeight.max(1);

        let mut bi: BITMAPINFO = std::mem::zeroed();
        bi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bi.bmiHeader.biWidth = width;
        bi.bmiHeader.biHeight = -height; // Top-down
        bi.bmiHeader.biPlanes = 1;
        bi.bmiHeader.biBitCount = 32;
        bi.bmiHeader.biCompression = BI_RGB;

        let mut pixels = vec![0u8; (width * height * 4) as usize];
        let hdc_screen = GetDC(std::ptr::null_mut());
        let ok = GetDIBits(
            hdc_screen,
            hbm,
            0,
            height as u32,
            pixels.as_mut_ptr() as *mut _,
            &mut bi,
            DIB_RGB_COLORS,
        );
        if !hdc_screen.is_null() {
            ReleaseDC(std::ptr::null_mut(), hdc_screen);
        }

        if !icon_info.hbmColor.is_null() {
            DeleteObject(icon_info.hbmColor);
        }
        if !icon_info.hbmMask.is_null() {
            DeleteObject(icon_info.hbmMask);
        }
        DestroyIcon(hicon);

        if ok == 0 {
            return None;
        }

        // Convert BGRA -> RGBA and ensure legacy 0-alpha icons stay visible
        let mut all_zero_alpha = true;
        for px in pixels.chunks_exact_mut(4) {
            px.swap(0, 2);
            if px[3] != 0 {
                all_zero_alpha = false;
            }
        }
        if all_zero_alpha {
            for px in pixels.chunks_exact_mut(4) {
                px[3] = 255;
            }
        }

        let mut png_bytes = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut png_bytes, width as u32, height as u32);
            encoder.set_color(png::ColorType::Rgba);
            encoder.set_depth(png::BitDepth::Eight);
            let mut writer = encoder.write_header().ok()?;
            writer.write_image_data(&pixels).ok()?;
        }

        Some(encode_base64(&png_bytes))
    }
}
