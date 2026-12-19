use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader};
use crate::models::{AppUsage, InterfaceType, NetworkInterfaceStats};
use super::NetworkMonitor;

#[cfg(target_os = "android")]
use jni::objects::JValue;

pub struct AndroidNetworkMonitor;

impl AndroidNetworkMonitor {
    pub fn new() -> Self {
        Self
    }

    #[cfg(target_os = "android")]
    fn get_traffic_stats() -> Option<(u64, u64, u64, u64)> {
        let vm_ptr = ndk_context::android_context().vm();
        if vm_ptr.is_null() {
            return None;
        }
        let vm = unsafe { jni::JavaVM::from_raw(vm_ptr.cast()) }.ok()?;
        let mut env = vm.attach_current_thread().ok()?;

        let total_rx = env.call_static_method("android/net/TrafficStats", "getTotalRxBytes", "()J", &[]).ok()?.j().ok()?;
        let total_tx = env.call_static_method("android/net/TrafficStats", "getTotalTxBytes", "()J", &[]).ok()?.j().ok()?;
        let mobile_rx = env.call_static_method("android/net/TrafficStats", "getMobileRxBytes", "()J", &[]).ok()?.j().ok()?;
        let mobile_tx = env.call_static_method("android/net/TrafficStats", "getMobileTxBytes", "()J", &[]).ok()?.j().ok()?;

        if total_rx < 0 || total_tx < 0 {
            return None;
        }

        Some((
            total_rx as u64,
            total_tx as u64,
            mobile_rx.max(0) as u64,
            mobile_tx.max(0) as u64,
        ))
    }

    #[cfg(not(target_os = "android"))]
    fn get_traffic_stats() -> Option<(u64, u64, u64, u64)> {
        None
    }

    #[cfg(target_os = "android")]
    fn query_network_stats_manager(
        env: &mut jni::JNIEnv<'_>,
        context: &jni::objects::JObject<'_>,
    ) -> Option<Vec<AppUsage>> {
        let loader = env
            .call_method(context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])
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
        let bridge_cls = jni::objects::JClass::from(bridge_cls_obj);

        let arr_obj = env
            .call_static_method(
                bridge_cls,
                "queryTodayAppUsage",
                "(Landroid/content/Context;)[Ljava/lang/String;",
                &[JValue::Object(context)],
            )
            .ok()?
            .l()
            .ok()?;

        let arr = jni::objects::JObjectArray::from(arr_obj);
        let len = env.get_array_length(&arr).ok()?;
        if len <= 0 {
            return None;
        }

        let mut results = Vec::with_capacity(len as usize);
        for i in 0..len {
            let item = match env.get_object_array_element(&arr, i) {
                Ok(o) => o,
                Err(_) => continue,
            };
            let jstr = jni::objects::JString::from(item);
            let line: String = match env.get_string(&jstr) {
                Ok(s) => s.into(),
                Err(_) => continue,
            };
            let parts: Vec<&str> = line.split('\t').collect();
            if parts.len() >= 4 {
                let pkg = parts[0].to_string();
                let name = parts[1].to_string();
                let rx = parts[2].parse::<u64>().unwrap_or(0);
                let tx = parts[3].parse::<u64>().unwrap_or(0);
                let fg_ms = parts.get(4).and_then(|s| s.parse::<u64>().ok()).filter(|&v| v > 0);
                if rx == 0 && tx == 0 {
                    continue;
                }
                results.push(AppUsage {
                    package_name: pkg,
                    app_name: name,
                    rx_bytes: rx,
                    tx_bytes: tx,
                    total_bytes: rx.saturating_add(tx),
                    connection_count: 1,
                    icon_base64: None,
                    foreground_time_ms: fg_ms,
                });
            }
        }

        if results.is_empty() {
            None
        } else {
            results.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
            Some(results)
        }
    }

    #[cfg(target_os = "android")]
    fn get_app_usage_jni() -> Option<Vec<AppUsage>> {
        let vm_ptr = ndk_context::android_context().vm();
        let ctx_ptr = ndk_context::android_context().context();
        if vm_ptr.is_null() || ctx_ptr.is_null() {
            return None;
        }

        let vm = unsafe { jni::JavaVM::from_raw(vm_ptr.cast()) }.ok()?;
        let mut env = vm.attach_current_thread().ok()?;
        let context = unsafe { jni::objects::JObject::from_raw(ctx_ptr.cast()) };

        // 1. Prefer Android NetworkStatsManager (tracks ALL apps on Android 10+ when Usage Access is granted)
        if let Some(nsm_apps) = Self::query_network_stats_manager(&mut env, &context) {
            return Some(nsm_apps);
        }

        // 2. Fallback to TrafficStats per-UID querying

        // context.getPackageManager()
        let pm = env.call_method(&context, "getPackageManager", "()Landroid/content/pm/PackageManager;", &[]).ok()?.l().ok()?;

        // pm.getInstalledApplications(0)
        let apps_list = env.call_method(&pm, "getInstalledApplications", "(I)Ljava/util/List;", &[JValue::Int(0)]).ok()?.l().ok()?;

        // list.size()
        let size = env.call_method(&apps_list, "size", "()I", &[]).ok()?.i().ok()?;
        let mut results = Vec::new();

        for i in 0..size {
            let app_info = match env.call_method(&apps_list, "get", "(I)Ljava/lang/Object;", &[JValue::Int(i)]) {
                Ok(val) => match val.l() {
                    Ok(obj) => obj,
                    Err(_) => continue,
                },
                Err(_) => continue,
            };

            // info.uid
            let uid = match env.get_field(&app_info, "uid", "I") {
                Ok(val) => match val.i() {
                    Ok(u) => u,
                    Err(_) => continue,
                },
                Err(_) => continue,
            };

            // TrafficStats.getUidRxBytes(uid)
            let rx = match env.call_static_method("android/net/TrafficStats", "getUidRxBytes", "(I)J", &[JValue::Int(uid)]) {
                Ok(val) => val.j().unwrap_or(0).max(0) as u64,
                Err(_) => 0,
            };
            let tx = match env.call_static_method("android/net/TrafficStats", "getUidTxBytes", "(I)J", &[JValue::Int(uid)]) {
                Ok(val) => val.j().unwrap_or(0).max(0) as u64,
                Err(_) => 0,
            };

            if rx == 0 && tx == 0 {
                continue;
            }

            // info.packageName
            let pkg_name_obj = match env.get_field(&app_info, "packageName", "Ljava/lang/String;") {
                Ok(val) => val.l().ok(),
                Err(_) => None,
            };
            let pkg_name: String = if let Some(p) = pkg_name_obj {
                let jstr = jni::objects::JString::from(p);
                env.get_string(&jstr).map(|s| s.into()).unwrap_or_else(|_| format!("uid:{}", uid))
            } else {
                format!("uid:{}", uid)
            };

            // pm.getApplicationLabel(info).toString()
            let label_obj = env.call_method(&pm, "getApplicationLabel", "(Landroid/content/pm/ApplicationInfo;)Ljava/lang/CharSequence;", &[JValue::Object(&app_info)]).ok().and_then(|v| v.l().ok());
            let app_name: String = if let Some(lbl) = label_obj {
                let str_obj = env.call_method(&lbl, "toString", "()Ljava/lang/String;", &[]).ok().and_then(|v| v.l().ok());
                if let Some(s) = str_obj {
                    let jstr = jni::objects::JString::from(s);
                    env.get_string(&jstr).map(|s| s.into()).unwrap_or_else(|_| pkg_name.clone())
                } else {
                    pkg_name.clone()
                }
            } else {
                pkg_name.clone()
            };

            results.push(AppUsage {
                package_name: pkg_name,
                app_name,
                rx_bytes: rx,
                tx_bytes: tx,
                total_bytes: rx.saturating_add(tx),
                connection_count: 1,
                icon_base64: None,
                foreground_time_ms: None,
            });
        }

        results.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
        Some(results)
    }

    #[cfg(not(target_os = "android"))]
    fn get_app_usage_jni() -> Option<Vec<AppUsage>> {
        None
    }

    /// Read interface statistics from /proc/net/dev (fallback)
    fn parse_proc_net_dev(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        let file = File::open("/proc/net/dev").map_err(|e| format!("Cannot open /proc/net/dev: {}", e))?;
        let reader = BufReader::new(file);
        let mut list = Vec::new();

        for line in reader.lines().flatten() {
            if !line.contains(':') {
                continue;
            }
            let mut parts = line.split(':');
            let iface_name = match parts.next() {
                Some(name) => name.trim().to_string(),
                None => continue,
            };

            let data_str = match parts.next() {
                Some(data) => data.trim(),
                None => continue,
            };

            let fields: Vec<&str> = data_str.split_whitespace().collect();
            if fields.len() < 9 {
                continue;
            }

            let rx_bytes = fields[0].parse::<u64>().unwrap_or(0);
            let tx_bytes = fields[8].parse::<u64>().unwrap_or(0);

            if iface_name == "lo" {
                continue;
            }

            let (iface_type, display_name) = if iface_name.starts_with("wlan") {
                (InterfaceType::Wifi, format!("Wi-Fi ({})", iface_name))
            } else if iface_name.starts_with("rmnet") || iface_name.starts_with("ccmni") {
                (InterfaceType::Cellular, format!("Mobile Data ({})", iface_name))
            } else if iface_name.starts_with("eth") {
                (InterfaceType::Ethernet, format!("Ethernet ({})", iface_name))
            } else {
                (InterfaceType::Other, iface_name.clone())
            };

            list.push(NetworkInterfaceStats {
                name: iface_name,
                display_name,
                interface_type: iface_type,
                mac_address: String::new(),
                ipv4_address: None,
                rx_bytes,
                tx_bytes,
                total_bytes: rx_bytes.saturating_add(tx_bytes),
                is_up: rx_bytes > 0 || tx_bytes > 0,
            });
        }

        Ok(list)
    }

    /// Parse UID traffic from /proc/net/xt_qtaguid/stats if available
    fn parse_proc_qtaguid(&self) -> Result<HashMap<u32, (u64, u64)>, String> {
        let mut map: HashMap<u32, (u64, u64)> = HashMap::new();
        let Ok(file) = File::open("/proc/net/xt_qtaguid/stats") else {
            return Ok(map);
        };
        let reader = BufReader::new(file);

        for line in reader.lines().flatten() {
            let fields: Vec<&str> = line.split_whitespace().collect();
            if fields.len() >= 8 {
                if let (Ok(uid), Ok(rx), Ok(tx)) = (
                    fields[3].parse::<u32>(),
                    fields[5].parse::<u64>(),
                    fields[7].parse::<u64>(),
                ) {
                    let entry = map.entry(uid).or_insert((0, 0));
                    entry.0 = entry.0.saturating_add(rx);
                    entry.1 = entry.1.saturating_add(tx);
                }
            }
        }

        Ok(map)
    }
}

impl NetworkMonitor for AndroidNetworkMonitor {
    fn get_interface_stats(&self) -> Result<Vec<NetworkInterfaceStats>, String> {
        // Try TrafficStats first (standard on Android 10+ where /proc/net/dev is blocked by SELinux)
        if let Some((total_rx, total_tx, mobile_rx, mobile_tx)) = Self::get_traffic_stats() {
            let wifi_rx = total_rx.saturating_sub(mobile_rx);
            let wifi_tx = total_tx.saturating_sub(mobile_tx);

            let mut list = Vec::new();
            list.push(NetworkInterfaceStats {
                name: "wlan0".to_string(),
                display_name: "Wi-Fi (wlan0)".to_string(),
                interface_type: InterfaceType::Wifi,
                mac_address: String::new(),
                ipv4_address: None,
                rx_bytes: wifi_rx,
                tx_bytes: wifi_tx,
                total_bytes: wifi_rx.saturating_add(wifi_tx),
                is_up: true,
            });

            list.push(NetworkInterfaceStats {
                name: "rmnet0".to_string(),
                display_name: "Mobile Data (rmnet0)".to_string(),
                interface_type: InterfaceType::Cellular,
                mac_address: String::new(),
                ipv4_address: None,
                rx_bytes: mobile_rx,
                tx_bytes: mobile_tx,
                total_bytes: mobile_rx.saturating_add(mobile_tx),
                is_up: mobile_rx > 0 || mobile_tx > 0,
            });

            return Ok(list);
        }

        // Fallback to /proc/net/dev
        self.parse_proc_net_dev()
    }

    fn get_process_network_usage(&self) -> Result<Vec<AppUsage>, String> {
        // Try JNI TrafficStats + PackageManager
        if let Some(apps) = Self::get_app_usage_jni() {
            if !apps.is_empty() {
                return Ok(apps);
            }
        }

        // Fallback to /proc/net/xt_qtaguid/stats
        let uid_stats = self.parse_proc_qtaguid()?;
        let mut apps = Vec::new();

        for (uid, (rx, tx)) in uid_stats {
            if rx == 0 && tx == 0 {
                continue;
            }
            apps.push(AppUsage {
                package_name: format!("uid:{}", uid),
                app_name: format!("App #{}", uid),
                rx_bytes: rx,
                tx_bytes: tx,
                total_bytes: rx.saturating_add(tx),
                connection_count: 1,
                icon_base64: None,
                foreground_time_ms: None,
            });
        }

        apps.sort_by(|a, b| b.total_bytes.cmp(&a.total_bytes));
        Ok(apps)
    }

    fn get_system_totals(&self) -> Result<(u64, u64), String> {
        if let Some((total_rx, total_tx, _, _)) = Self::get_traffic_stats() {
            return Ok((total_rx, total_tx));
        }

        let ifaces = self.parse_proc_net_dev()?;
        let mut total_rx = 0u64;
        let mut total_tx = 0u64;
        for iface in ifaces {
            total_rx = total_rx.saturating_add(iface.rx_bytes);
            total_tx = total_tx.saturating_add(iface.tx_bytes);
        }
        Ok((total_rx, total_tx))
    }
}
