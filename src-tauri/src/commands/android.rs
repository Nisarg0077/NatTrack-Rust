use serde::Serialize;
use crate::errors::AppResult;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AndroidPermissionsStatus {
    pub usage_stats: bool,
    pub notifications: bool,
    pub background_service: bool,
    pub battery_unrestricted: bool,
    pub verified: bool,
}

#[cfg(target_os = "android")]
mod jni_bridge {
    use jni::objects::{JClass, JObject, JValue};
    use jni::JNIEnv;

    pub fn with_bridge<F, R>(f: F) -> Option<R>
    where
        F: FnOnce(&mut JNIEnv<'_>, &JObject<'_>, JClass<'_>) -> Option<R>,
    {
        let vm_ptr = ndk_context::android_context().vm();
        let ctx_ptr = ndk_context::android_context().context();
        if vm_ptr.is_null() || ctx_ptr.is_null() {
            return None;
        }
        let vm = unsafe { jni::JavaVM::from_raw(vm_ptr.cast()) }.ok()?;
        let mut env = vm.attach_current_thread().ok()?;
        let context = unsafe { JObject::from_raw(ctx_ptr.cast()) };

        let loader = env
            .call_method(&context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])
            .ok()?
            .l()
            .ok()?;
        let cls_name = env.new_string("com.nettrack.app.NetTrackBridge").ok()?;
        let bridge_cls_obj = env
            .call_method(
                &loader,
                "loadClass",
                "(Ljava/lang/String;)Ljava/lang/Class;",
                &[JValue::Object(&cls_name)],
            )
            .ok()?
            .l()
            .ok()?;
        let bridge_cls = JClass::from(bridge_cls_obj);

        f(&mut env, &context, bridge_cls)
    }
}

#[tauri::command]
pub fn get_android_permissions() -> AndroidPermissionsStatus {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        if let Some(status) = jni_bridge::with_bridge(|env, ctx, cls| {
            let usage_stats = env
                .call_static_method(
                    &cls,
                    "hasUsageStatsPermission",
                    "(Landroid/content/Context;)Z",
                    &[JValue::Object(ctx)],
                )
                .ok()?
                .z()
                .ok()?;
            let notifications = env
                .call_static_method(
                    &cls,
                    "hasNotificationPermission",
                    "(Landroid/content/Context;)Z",
                    &[JValue::Object(ctx)],
                )
                .ok()?
                .z()
                .ok()?;
            let background_service = env
                .call_static_method(
                    &cls,
                    "isBackgroundServiceRunning",
                    "(Landroid/content/Context;)Z",
                    &[JValue::Object(ctx)],
                )
                .ok()?
                .z()
                .ok()?;
            let battery_unrestricted = env
                .call_static_method(
                    &cls,
                    "isIgnoringBatteryOptimizations",
                    "(Landroid/content/Context;)Z",
                    &[JValue::Object(ctx)],
                )
                .ok()?
                .z()
                .ok()?;
            Some(AndroidPermissionsStatus {
                usage_stats,
                notifications,
                background_service,
                battery_unrestricted,
                verified: true,
            })
        }) {
            return status;
        }
    }

    // Never falsely report unverified permissions as granted
    AndroidPermissionsStatus {
        usage_stats: false,
        notifications: false,
        background_service: false,
        battery_unrestricted: false,
        verified: false,
    }
}

#[tauri::command]
pub fn request_android_battery_optimization() -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "requestIgnoreBatteryOptimizations",
                "(Landroid/content/Context;)V",
                &[JValue::Object(ctx)],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn request_android_usage_access() -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "openUsageStatsSettings",
                "(Landroid/content/Context;)V",
                &[JValue::Object(ctx)],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn request_android_notification_permission() -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "requestNotificationPermissionOrOpenSettings",
                "(Landroid/content/Context;)V",
                &[JValue::Object(ctx)],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn set_android_background_service(
    #[allow(unused_variables)] enabled: bool,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "setBackgroundServiceEnabled",
                "(Landroid/content/Context;Z)V",
                &[JValue::Object(ctx), JValue::Bool(if enabled { 1 } else { 0 })],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn set_android_boot_start(
    #[allow(unused_variables)] enabled: bool,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "setBootStartEnabled",
                "(Landroid/content/Context;Z)V",
                &[JValue::Object(ctx), JValue::Bool(if enabled { 1 } else { 0 })],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn save_android_public_file(
    #[allow(unused_variables)] source_path: String,
    #[allow(unused_variables)] file_name: String,
    #[allow(unused_variables)] sub_folder: String,
    #[allow(unused_variables)] mime_type: String,
) -> AppResult<String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JString, JValue};
        if let Some(paths) = jni_bridge::with_bridge(|env, ctx, cls| {
            let j_src = env.new_string(&source_path).ok()?;
            let j_name = env.new_string(&file_name).ok()?;
            let j_sub = env.new_string(&sub_folder).ok()?;
            let j_mime = env.new_string(&mime_type).ok()?;
            let res = env
                .call_static_method(
                    &cls,
                    "saveFromPathToPublicFolders",
                    "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                    &[
                        JValue::Object(ctx),
                        JValue::Object(&j_src),
                        JValue::Object(&j_name),
                        JValue::Object(&j_sub),
                        JValue::Object(&j_mime),
                    ],
                )
                .ok()?
                .l()
                .ok()?;
            let jstr = JString::from(res);
            env.get_string(&jstr).ok().map(|s| s.into())
        }) {
            return Ok(paths);
        }
    }
    Ok(String::new())
}

#[tauri::command]
pub fn show_android_quota_notification(
    #[allow(unused_variables)] title: String,
    #[allow(unused_variables)] body: String,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            let j_title = env.new_string(&title).ok()?;
            let j_body = env.new_string(&body).ok()?;
            env.call_static_method(
                &cls,
                "showQuotaAlertNotification",
                "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)V",
                &[
                    JValue::Object(ctx),
                    JValue::Object(&j_title),
                    JValue::Object(&j_body),
                ],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn update_android_notification_telemetry(
    #[allow(unused_variables)] title: String,
    #[allow(unused_variables)] summary: String,
    #[allow(unused_variables)] expanded: String,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            let j_title = env.new_string(&title).ok()?;
            let j_summary = env.new_string(&summary).ok()?;
            let j_expanded = env.new_string(&expanded).ok()?;
            env.call_static_method(
                &cls,
                "updateNotificationTelemetry",
                "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)V",
                &[
                    JValue::Object(ctx),
                    JValue::Object(&j_title),
                    JValue::Object(&j_summary),
                    JValue::Object(&j_expanded),
                ],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

#[tauri::command]
pub fn get_android_app_icon(
    #[allow(unused_variables)] package_name: String,
) -> Option<String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JString, JValue};
        if let Some(icon) = jni_bridge::with_bridge(|env, ctx, cls| {
            let j_pkg = env.new_string(&package_name).ok()?;
            let res = env
                .call_static_method(
                    &cls,
                    "getAppIconBase64",
                    "(Landroid/content/Context;Ljava/lang/String;)Ljava/lang/String;",
                    &[JValue::Object(ctx), JValue::Object(&j_pkg)],
                )
                .ok()?
                .l()
                .ok()?;
            let jstr = JString::from(res);
            let s: String = env.get_string(&jstr).ok()?.into();
            if s.is_empty() { None } else { Some(s) }
        }) {
            return Some(icon);
        }
    }
    None
}

#[tauri::command]
pub fn share_android_file(
    #[allow(unused_variables)] file_path: String,
    #[allow(unused_variables)] file_name: String,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JString, JValue};
        let result = jni_bridge::with_bridge(|env, ctx, cls| {
            let j_path = env.new_string(&file_path).ok()?;
            let j_name = env.new_string(&file_name).ok()?;
            let res = env
                .call_static_method(
                    &cls,
                    "shareFile",
                    "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                    &[
                        JValue::Object(ctx),
                        JValue::Object(&j_path),
                        JValue::Object(&j_name),
                    ],
                )
                .ok()?
                .l()
                .ok()?;
            let jstr = JString::from(res);
            let err_msg: String = env.get_string(&jstr).ok()?.into();
            Some(err_msg)
        });
        match result {
            Some(err) if err.is_empty() => return Ok(()),
            Some(err) => return Err(crate::errors::AppError::Export(err)),
            None => {
                return Err(crate::errors::AppError::Export(
                    "Android share bridge unavailable".into(),
                ))
            }
        }
    }
    #[cfg(not(target_os = "android"))]
    Ok(())
}

#[tauri::command]
pub fn open_android_downloads() -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "openDownloadsFolder",
                "(Landroid/content/Context;)V",
                &[JValue::Object(ctx)],
            )
            .ok()?;
            Some(())
        });
    }
    Ok(())
}

pub fn delete_android_public_file(
    #[allow(unused_variables)] file_name: String,
    #[allow(unused_variables)] sub_folder: String,
) {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            let j_name = env.new_string(&file_name).ok()?;
            let j_sub = env.new_string(&sub_folder).ok()?;
            env.call_static_method(
                &cls,
                "deletePublicFile",
                "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Z",
                &[
                    JValue::Object(ctx),
                    JValue::Object(&j_name),
                    JValue::Object(&j_sub),
                ],
            )
            .ok()?;
            Some(())
        });
    }
}

pub fn set_android_system_bars(#[allow(unused_variables)] is_dark: bool) {
    #[cfg(target_os = "android")]
    {
        use jni::objects::JValue;
        jni_bridge::with_bridge(|env, ctx, cls| {
            env.call_static_method(
                &cls,
                "setSystemBarsAppearance",
                "(Landroid/content/Context;Z)V",
                &[JValue::Object(ctx), JValue::Bool(if is_dark { 1 } else { 0 })],
            )
            .ok()?;
            Some(())
        });
    }
}

pub fn get_android_system_theme_raw() -> Option<String> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JString, JValue};
        return jni_bridge::with_bridge(|env, ctx, cls| {
            let res = env
                .call_static_method(
                    &cls,
                    "getSystemThemeInfo",
                    "(Landroid/content/Context;)Ljava/lang/String;",
                    &[JValue::Object(ctx)],
                )
                .ok()?
                .l()
                .ok()?;
            let jstr = JString::from(res);
            let s: String = env.get_string(&jstr).ok()?.into();
            Some(s)
        });
    }
    #[cfg(not(target_os = "android"))]
    None
}

pub fn install_android_apk_update(
    #[allow(unused_variables)] download_url: String,
    #[allow(unused_variables)] file_name: String,
) -> AppResult<()> {
    #[cfg(target_os = "android")]
    {
        use jni::objects::{JString, JValue};
        let result = jni_bridge::with_bridge(|env, ctx, cls| {
            let j_url = env.new_string(&download_url).ok()?;
            let j_name = env.new_string(&file_name).ok()?;
            let res = env
                .call_static_method(
                    &cls,
                    "downloadAndInstallApk",
                    "(Landroid/content/Context;Ljava/lang/String;Ljava/lang/String;)Ljava/lang/String;",
                    &[
                        JValue::Object(ctx),
                        JValue::Object(&j_url),
                        JValue::Object(&j_name),
                    ],
                )
                .ok()?
                .l()
                .ok()?;
            let jstr = JString::from(res);
            let err_msg: String = env.get_string(&jstr).ok()?.into();
            Some(err_msg)
        });
        match result {
            Some(err) if err.is_empty() => return Ok(()),
            Some(err) => return Err(crate::errors::AppError::Platform(err)),
            None => {
                return Err(crate::errors::AppError::Platform(
                    "Android updater bridge unavailable".into(),
                ))
            }
        }
    }
    #[cfg(not(target_os = "android"))]
    Ok(())
}
