use crate::errors::{AppError, AppResult};

fn is_allowed_github_url(url: &str) -> bool {
    url.starts_with("https://github.com/Nisarg0077/NatTrack-Rust/")
        || url.starts_with("https://objects.githubusercontent.com/")
        || url.starts_with("https://release-assets.githubusercontent.com/")
}

#[tauri::command]
pub async fn download_and_install_update(
    app: tauri::AppHandle,
    download_url: String,
    file_name: String,
) -> AppResult<String> {
    if !is_allowed_github_url(&download_url) {
        return Err(AppError::InvalidParameter(
            "Untrusted update download URL".into(),
        ));
    }

    #[cfg(target_os = "android")]
    {
        let _ = app;
        let url = download_url.clone();
        let name = file_name.clone();
        tauri::async_runtime::spawn_blocking(move || {
            crate::commands::android::install_android_apk_update(url, name)
        })
        .await
        .map_err(|e| AppError::Platform(e.to_string()))??;
        return Ok("APK installer opened — confirm installation to update".into());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let safe_name: String = file_name
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
            .collect();
        let final_name = if safe_name.is_empty() {
            "NetTrack-update-setup.exe".to_string()
        } else {
            safe_name
        };

        let dest = std::env::temp_dir().join(&final_name);
        let dest_str = dest.to_string_lossy().to_string();
        let url = download_url.clone();

        let status = tauri::async_runtime::spawn_blocking(move || {
            std::process::Command::new("curl.exe")
                .args(["-fSL", "--retry", "2", "-o", &dest_str, &url])
                .creation_flags(CREATE_NO_WINDOW)
                .status()
        })
        .await
        .map_err(|e| AppError::Platform(e.to_string()))?
        .map_err(|e| AppError::Platform(format!("Failed to run curl.exe: {}", e)))?;

        if !status.success() || !dest.exists() {
            return Err(AppError::Platform(
                "Could not download Windows installer from GitHub Releases".into(),
            ));
        }

        if final_name.to_lowercase().ends_with(".msi") {
            std::process::Command::new("msiexec")
                .args(["/i", &dest.to_string_lossy()])
                .spawn()
                .map_err(|e| AppError::Platform(e.to_string()))?;
        } else {
            std::process::Command::new(&dest)
                .spawn()
                .map_err(|e| AppError::Platform(e.to_string()))?;
        }

        // Exit shortly after launching the installer so the Windows binary is not file-locked
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(700));
            app.exit(0);
        });

        return Ok(format!(
            "Downloaded {} and launched installer",
            final_name
        ));
    }

    #[cfg(not(any(target_os = "android", target_os = "windows")))]
    {
        let _ = app;
        Err(AppError::Platform(
            "In-app installer is only supported on Windows and Android".into(),
        ))
    }
}
