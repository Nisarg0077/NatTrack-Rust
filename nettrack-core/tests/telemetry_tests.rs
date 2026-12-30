use nettrack_core::analytics::RateEstimator;
use nettrack_core::exporter::Exporter;
use nettrack_core::models::{AppUsage, DateRangeFilter};
use nettrack_core::monitor::create_platform_monitor;
use nettrack_core::storage::TelemetryStorage;
use std::time::Duration;

#[test]
fn test_byte_formatting() {
    assert_eq!(Exporter::format_bytes(512), "512 B");
    assert_eq!(Exporter::format_bytes(1024), "1.00 KB");
    assert_eq!(Exporter::format_bytes(1024 * 1024), "1.00 MB");
    assert_eq!(Exporter::format_bytes(1024 * 1024 * 1024), "1.00 GB");
    assert_eq!(Exporter::format_bytes(1024 * 1024 * 1024 * 1024), "1.00 TB");
}

#[test]
fn test_rate_estimator() {
    let mut estimator = RateEstimator::new(0.5);
    // Baseline
    estimator.update(1000, 1000);
    std::thread::sleep(Duration::from_millis(100));
    // Sample +100KB rx
    let speed = estimator.update(1000 + 102400, 1000 + 51200);
    assert!(speed.current_rx_bps > 0.0);
    assert!(speed.current_tx_bps > 0.0);
    assert!(speed.peak_rx_bps >= speed.current_rx_bps);
}

#[test]
fn test_storage_and_accumulation() {
    let temp_dir = std::env::temp_dir().join(format!("nettrack_test_{}", std::process::id()));
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    let apps = vec![
        AppUsage {
            package_name: "test_browser.exe".to_string(),
            app_name: "Test Browser".to_string(),
            connection_count: 5,
            ..Default::default()
        },
        AppUsage {
            package_name: "test_service.exe".to_string(),
            app_name: "Test Service".to_string(),
            connection_count: 5,
            ..Default::default()
        },
    ];

    // First sample establishes baseline
    let _ = storage.record_sample(1000, 1000, &apps);

    // Second sample adds 10 MB download, 2 MB upload
    let (delta_rx, delta_tx) = storage
        .record_sample(1000 + 10 * 1024 * 1024, 1000 + 2 * 1024 * 1024, &apps)
        .expect("Record sample");

    assert_eq!(delta_rx, 10 * 1024 * 1024);
    assert_eq!(delta_tx, 2 * 1024 * 1024);

    let today = storage.get_today_telemetry();
    assert_eq!(today.total_rx_bytes, 10 * 1024 * 1024);
    assert_eq!(today.total_tx_bytes, 2 * 1024 * 1024);

    let app_usages = storage.get_app_usages(&DateRangeFilter::Today);
    assert_eq!(app_usages.len(), 2);
    // 50% split of 10MB = 5MB
    assert_eq!(app_usages[0].rx_bytes, 5 * 1024 * 1024);
    assert_eq!(app_usages[1].rx_bytes, 5 * 1024 * 1024);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_export_generation() {
    let apps = vec![AppUsage {
        package_name: "chrome.exe".to_string(),
        app_name: "Google Chrome".to_string(),
        rx_bytes: 1024 * 1024 * 50,
        tx_bytes: 1024 * 1024 * 10,
        total_bytes: 1024 * 1024 * 60,
        connection_count: 8,
        icon_base64: None,
        foreground_time_ms: None,
    }];

    let csv = Exporter::generate_csv(&apps, "Today", 1024 * 1024 * 50, 1024 * 1024 * 10);
    assert!(csv.contains("Google Chrome"));
    assert!(csv.contains("50.00 MB"));

    let xml = Exporter::generate_excel_xml(&apps, "Today", 1024 * 1024 * 50, 1024 * 1024 * 10);
    assert!(xml.contains("Google Chrome"));
    assert!(xml.contains("NetTrack Telemetry"));
}

#[test]
fn test_platform_monitor() {
    let monitor = create_platform_monitor();
    let ifaces = monitor.get_interface_stats().expect("Get interface stats");
    println!("Found {} network interfaces", ifaces.len());
    for iface in &ifaces {
        println!(" - {} ({}): rx={}, tx={}", iface.display_name, iface.name, iface.rx_bytes, iface.tx_bytes);
    }
    assert!(!ifaces.is_empty());

    let (rx, tx) = monitor.get_system_totals().expect("Get totals");
    println!("System totals: RX={}, TX={}", rx, tx);
    assert!(rx > 0 || tx > 0);
}

#[test]
fn test_schema_version_and_custom_range() {
    let temp_dir = std::env::temp_dir().join(format!("nettrack_schema_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create temp storage");

    assert_eq!(storage.get_schema_version(), 1);

    let apps = vec![AppUsage {
        package_name: "edge.exe".to_string(),
        app_name: "Microsoft Edge".to_string(),
        rx_bytes: 0,
        tx_bytes: 0,
        total_bytes: 0,
        connection_count: 2,
        icon_base64: None,
        foreground_time_ms: None,
    }];
    // Establish non-zero baseline sample, then record 4 MB RX / 1 MB TX delta
    storage.record_sample(1000, 1000, &apps).expect("Baseline sample");
    storage
        .record_sample(1000 + 4 * 1024 * 1024, 1000 + 1024 * 1024, &apps)
        .expect("Record sample");

    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let custom = storage.get_app_usages(&DateRangeFilter::Custom {
        start: today.clone(),
        end: today,
    });
    assert_eq!(custom.len(), 1);
    assert_eq!(custom[0].package_name, "edge.exe");
    assert_eq!(custom[0].rx_bytes, 4 * 1024 * 1024);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_worker_shutdown() {
    let temp_dir = std::env::temp_dir().join(format!("nettrack_worker_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let engine = nettrack_core::TelemetryEngine::with_storage_dir(temp_dir.clone())
        .expect("Create engine");

    engine.start_background_worker();
    engine.start_background_worker(); // idempotent check
    std::thread::sleep(std::time::Duration::from_millis(150));
    engine.stop_background_worker();

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_backup_restore_validation() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_backup_val_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    // Empty / invalid JSON rejected
    assert!(storage.import_database_from_json("").is_err());
    assert!(storage.import_database_from_json("{not valid json").is_err());

    // Record baseline + real delta and export valid bundle
    let apps = vec![AppUsage {
        package_name: "firefox.exe".to_string(),
        app_name: "Firefox".to_string(),
        connection_count: 1,
        ..Default::default()
    }];
    storage.record_sample(500, 500, &apps).expect("Baseline");
    storage
        .record_sample(500 + 2 * 1024 * 1024, 500 + 512 * 1024, &apps)
        .expect("Delta");

    let mut bundle = storage.export_database_bundle().expect("Export bundle");

    // Unsupported version rejected
    let mut bad_ver = bundle.clone();
    bad_ver.version = 99;
    let bad_ver_json = serde_json::to_string(&bad_ver).unwrap();
    let err = storage.import_database_from_json(&bad_ver_json).unwrap_err();
    assert!(err.contains("Unsupported backup schema version"));

    // Invalid date rejected
    let mut bad_date = bundle.clone();
    bad_date.days[0].date = "not-a-date".to_string();
    let bad_date_json = serde_json::to_string(&bad_date).unwrap();
    let err = storage.import_database_from_json(&bad_date_json).unwrap_err();
    assert!(err.contains("Invalid date"));

    // Duplicate date rejected
    let mut dup = bundle.clone();
    let first = dup.days[0].clone();
    dup.days.push(first);
    let dup_json = serde_json::to_string(&dup).unwrap();
    let err = storage.import_database_from_json(&dup_json).unwrap_err();
    assert!(err.contains("Duplicate date"));

    // Valid round-trip succeeds and clamps zero polling interval
    bundle.state.settings.polling_interval_secs = 0;
    let valid_json = serde_json::to_string(&bundle).unwrap();
    let rec = storage
        .import_database_from_json(&valid_json)
        .expect("Valid import");
    assert_eq!(rec.days_count, bundle.days.len());
    assert_eq!(storage.get_settings().polling_interval_secs, 60);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_system_totals_independent_of_app_totals_and_counter_reset() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_nt005_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    // Empty active apps list: system traffic still gets recorded authoritatively
    storage.record_sample(1000, 500, &[]).expect("Baseline");
    storage
        .record_sample(1000 + 3 * 1024 * 1024, 500 + 1024 * 1024, &[])
        .expect("Delta with no apps");

    // Counter reset (lower values than previous): treated as new boot counters without panic
    storage
        .record_sample(512 * 1024, 256 * 1024, &[])
        .expect("Counter reset");

    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let (sys_rx, sys_tx) = storage.get_system_totals_for_filter(&DateRangeFilter::Custom {
        start: today.clone(),
        end: today,
    });
    assert_eq!(sys_rx, 3 * 1024 * 1024 + 512 * 1024);
    assert_eq!(sys_tx, 1024 * 1024 + 256 * 1024);
    assert_eq!(storage.get_app_usages(&DateRangeFilter::Today).len(), 0);

    // RateEstimator counter-reset returns zero spike safely
    let mut estimator = RateEstimator::new(0.35);
    estimator.update(10_000_000, 5_000_000);
    std::thread::sleep(Duration::from_millis(20));
    let reset_speed = estimator.update(1000, 500);
    assert_eq!(reset_speed.current_rx_bps, 0.0);
    assert_eq!(reset_speed.current_tx_bps, 0.0);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_historical_date_filter_summary_does_not_leak_today() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_issue2_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    // Record data for Today only
    storage.record_sample(1000, 1000, &[]).expect("Baseline");
    storage
        .record_sample(1000 + 5 * 1024 * 1024, 1000 + 2 * 1024 * 1024, &[])
        .expect("Today delta");

    let today_summary = storage.get_telemetry_summary_for_filter(&DateRangeFilter::Today);
    assert_eq!(today_summary.total_rx_bytes, 5 * 1024 * 1024);
    assert_eq!(today_summary.total_tx_bytes, 2 * 1024 * 1024);

    // Yesterday has no recorded bucket — must return 0, not Today's data
    let yesterday_summary = storage.get_telemetry_summary_for_filter(&DateRangeFilter::Yesterday);
    assert_eq!(yesterday_summary.date, "Yesterday");
    assert_eq!(yesterday_summary.total_rx_bytes, 0);
    assert_eq!(yesterday_summary.total_tx_bytes, 0);
    assert_eq!(yesterday_summary.total_combined_bytes, 0);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_diagnostics_ring_buffer_and_metadata() {
    use nettrack_core::diagnostics::{get_recent_logs, log_event, LogCategory, LogLevel};
    log_event(LogCategory::Sampling, LogLevel::Info, "test telemetry event");
    let logs = get_recent_logs();
    assert!(logs.iter().any(|l| l.message == "test telemetry event"));

    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_meta_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let engine = nettrack_core::TelemetryEngine::with_storage_dir(temp_dir.clone())
        .expect("Create engine");
    let payload = engine.sample_once().expect("Sample");
    assert!(!payload.metadata.source.is_empty());
    assert!(payload.metadata.measured_at_millis > 0);
    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_etw_kernel_network_event_parser() {
    use nettrack_core::monitor::windows_etw::{parse_kernel_network_event, NetworkDirection};

    let make_payload = |pid: u32, size: u32| -> [u8; 8] {
        let mut buf = [0u8; 8];
        buf[0..4].copy_from_slice(&pid.to_le_bytes());
        buf[4..8].copy_from_slice(&size.to_le_bytes());
        buf
    };

    // TCPv4 Send (opcode 10)
    let tx4 = parse_kernel_network_event(10, &make_payload(1234, 4096)).unwrap();
    assert_eq!(tx4.pid, 1234);
    assert_eq!(tx4.direction, NetworkDirection::Tx);
    assert_eq!(tx4.size_bytes, 4096);

    // TCPv4 Recv (opcode 11)
    let rx4 = parse_kernel_network_event(11, &make_payload(5678, 8192)).unwrap();
    assert_eq!(rx4.pid, 5678);
    assert_eq!(rx4.direction, NetworkDirection::Rx);
    assert_eq!(rx4.size_bytes, 8192);

    // TCPv6 Send (opcode 26), UDPv4 Recv (opcode 43), UDPv6 Send (opcode 58)
    assert_eq!(
        parse_kernel_network_event(26, &make_payload(42, 512)).unwrap().direction,
        NetworkDirection::Tx
    );
    assert_eq!(
        parse_kernel_network_event(43, &make_payload(42, 256)).unwrap().direction,
        NetworkDirection::Rx
    );
    assert_eq!(
        parse_kernel_network_event(58, &make_payload(42, 128)).unwrap().direction,
        NetworkDirection::Tx
    );

    // Ignored / invalid cases
    assert!(parse_kernel_network_event(99, &make_payload(42, 128)).is_none());
    assert!(parse_kernel_network_event(10, &[0u8; 4]).is_none());
    assert!(parse_kernel_network_event(10, &make_payload(42, 0)).is_none());
}

#[test]
fn test_corrupt_sqlite_db_recovery() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_corrupt_db_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    std::fs::create_dir_all(&temp_dir).unwrap();
    let db_path = temp_dir.join("nettrack.db");
    std::fs::write(&db_path, b"this is definitely not a valid sqlite database file").unwrap();

    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Auto-quarantine and recover");
    assert_eq!(storage.get_schema_version(), 1);

    let quarantined_exists = std::fs::read_dir(&temp_dir)
        .unwrap()
        .flatten()
        .any(|e| {
            e.file_name()
                .to_string_lossy()
                .starts_with("nettrack.db.corrupt-")
        });
    assert!(quarantined_exists, "corrupt database must be quarantined");

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_corrupt_state_json_falls_back_safely() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_corrupt_state_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    {
        let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");
        storage.record_sample(100, 100, &[]).expect("Baseline");
        storage
            .record_sample(100 + 2 * 1024 * 1024, 100 + 512 * 1024, &[])
            .expect("Delta");
    }

    // Corrupt state.json while keeping valid SQLite DB
    std::fs::write(temp_dir.join("state.json"), "{broken json").unwrap();
    let reopened = TelemetryStorage::new(temp_dir.clone()).expect("Recover with default state");
    assert_eq!(reopened.get_settings().polling_interval_secs, 60);
    let today = reopened.get_today_telemetry();
    assert_eq!(today.total_rx_bytes, 2 * 1024 * 1024);
    assert_eq!(today.total_tx_bytes, 512 * 1024);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_legacy_backup_import_missing_optional_fields() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_legacy_backup_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    let today = chrono::Local::now().format("%Y-%m-%d").to_string();
    let legacy_json = format!(
        r#"{{
          "version": 1,
          "exported_at": "2026-12-01 12:00:00",
          "state": {{
            "settings": {{
              "polling_interval_secs": 30,
              "start_at_boot": false,
              "minimize_to_tray": true,
              "theme": "dark",
              "monthly_data_limit_mb": 25600,
              "alert_threshold_percent": 80
            }},
            "last_system_rx": 1000,
            "last_system_tx": 500,
            "export_history": []
          }},
          "days": [
            {{
              "date": "{today}",
              "total_rx_bytes": 1048576,
              "total_tx_bytes": 524288,
              "hourly_rx": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
              "hourly_tx": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
              "apps": {{
                "com.legacy.app": {{
                  "package_name": "com.legacy.app",
                  "app_name": "Legacy App",
                  "rx_bytes": 1048576,
                  "tx_bytes": 524288,
                  "total_bytes": 1572864,
                  "last_seen_millis": 1700000000000
                }}
              }}
            }}
          ]
        }}"#,
        today = today
    );

    let rec = storage
        .import_database_from_json(&legacy_json)
        .expect("Import legacy v1 backup");
    assert_eq!(rec.days_count, 1);
    let settings = storage.get_settings();
    assert!(settings.monet_enabled);
    assert!(settings.auto_check_updates);
    assert_eq!(settings.polling_interval_secs, 30);
    let apps = storage.get_app_usages(&DateRangeFilter::Today);
    assert_eq!(apps.len(), 1);
    assert_eq!(apps[0].foreground_time_ms, None);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_failed_backup_import_preserves_existing_data() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_failed_backup_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");

    storage.record_sample(100, 100, &[]).expect("Baseline");
    storage
        .record_sample(100 + 3 * 1024 * 1024, 100 + 1024 * 1024, &[])
        .expect("Delta");

    let mut s = storage.get_settings();
    s.polling_interval_secs = 300;
    storage.update_settings(s).expect("Update settings");

    assert!(storage.import_database_from_json("not json").is_err());
    assert!(storage
        .import_database_from_json(r#"{"version":999,"exported_at":"","state":{"settings":{"polling_interval_secs":60,"start_at_boot":false,"minimize_to_tray":true,"theme":"system","monthly_data_limit_mb":null,"alert_threshold_percent":85},"last_system_rx":0,"last_system_tx":0,"export_history":[]},"days":[]}"#)
        .is_err());

    let today = storage.get_today_telemetry();
    assert_eq!(today.total_rx_bytes, 3 * 1024 * 1024);
    assert_eq!(today.total_tx_bytes, 1024 * 1024);
    assert_eq!(storage.get_settings().polling_interval_secs, 300);

    let _ = std::fs::remove_dir_all(temp_dir);
}

#[test]
fn test_migration_idempotent_across_reopen() {
    let temp_dir =
        std::env::temp_dir().join(format!("nettrack_reopen_mig_test_{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&temp_dir);
    {
        let storage = TelemetryStorage::new(temp_dir.clone()).expect("Create storage");
        assert_eq!(storage.get_schema_version(), 1);
        storage.record_sample(100, 100, &[]).expect("Baseline");
        storage.record_sample(1124, 2148, &[]).expect("Delta");
    }
    let reopened = TelemetryStorage::new(temp_dir.clone()).expect("Reopen storage");
    assert_eq!(reopened.get_schema_version(), 1);
    let today = reopened.get_today_telemetry();
    assert_eq!(today.total_rx_bytes, 1024);
    assert_eq!(today.total_tx_bytes, 2048);

    let _ = std::fs::remove_dir_all(temp_dir);
}
