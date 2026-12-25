use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use crate::analytics::RateEstimator;
use crate::diagnostics::{log_event, LogCategory, LogLevel};
use crate::exporter::Exporter;
use crate::models::{
    AppUsage, DashboardPayload, DatabaseBackupRecord, DateRangeFilter, ExportFormat, ExportRecord,
    QuotaAlertStatus, RealtimeSpeed, TelemetryMetadata, TelemetrySettings,
};
use crate::monitor::{create_platform_monitor, NetworkMonitor};
use crate::storage::TelemetryStorage;

pub struct TelemetryEngine {
    monitor: Box<dyn NetworkMonitor>,
    storage: Arc<TelemetryStorage>,
    rate_estimator: RwLock<RateEstimator>,
    dashboard_cache: RwLock<DashboardPayload>,
    is_running: AtomicBool,
    worker_handle: Mutex<Option<JoinHandle<()>>>,
    last_error: RwLock<Option<String>>,
    last_alert_state: RwLock<(String, String)>, // (YYYY-MM, "none" | "warning" | "exceeded")
}

impl TelemetryEngine {
    /// Create a new TelemetryEngine with default storage and platform monitor
    pub fn new() -> Result<Arc<Self>, String> {
        let storage_dir = TelemetryStorage::default_storage_dir();
        Self::with_storage_dir(storage_dir)
    }

    /// Create with a custom storage path (useful for testing or custom app paths)
    pub fn with_storage_dir(storage_dir: PathBuf) -> Result<Arc<Self>, String> {
        let monitor = create_platform_monitor();
        let storage = Arc::new(TelemetryStorage::new(storage_dir)?);
        let rate_estimator = RwLock::new(RateEstimator::new(0.35)); // Fast smoothing factor
        let dashboard_cache = RwLock::new(DashboardPayload::default());

        let engine = Arc::new(Self {
            monitor,
            storage,
            rate_estimator,
            dashboard_cache,
            is_running: AtomicBool::new(false),
            worker_handle: Mutex::new(None),
            last_error: RwLock::new(None),
            last_alert_state: RwLock::new((String::new(), "none".to_string())),
        });

        // Perform initial baseline sample
        if let Err(err) = engine.sample_once() {
            eprintln!("[nettrack-core] Initial sample failed: {}", err);
        }

        Ok(engine)
    }

    /// Retrieve the most recent sampling error, if any
    pub fn get_last_error(&self) -> Option<String> {
        self.last_error.read().ok().and_then(|g| g.clone())
    }

    /// Retrieve the current SQLite schema user_version
    pub fn get_schema_version(&self) -> i64 {
        self.storage.get_schema_version()
    }

    /// Retrieve the active persistent storage directory
    pub fn get_data_dir(&self) -> PathBuf {
        self.storage.get_data_dir().to_path_buf()
    }

    fn record_error(&self, msg: String) {
        log_event(LogCategory::Sampling, LogLevel::Error, msg.clone());
        if let Ok(mut g) = self.last_error.write() {
            *g = Some(msg);
        }
    }

    fn platform_source_info(&self) -> (&'static str, bool) {
        #[cfg(target_os = "windows")]
        {
            if self.monitor.is_exact_per_app() {
                ("win32-etw", false)
            } else {
                ("win32-iphelper", true)
            }
        }
        #[cfg(target_os = "android")]
        {
            ("android-trafficstats", false)
        }
        #[cfg(not(any(target_os = "windows", target_os = "android")))]
        {
            ("mock", true)
        }
    }

    /// Execute a single telemetry sampling cycle
    pub fn sample_once(&self) -> Result<DashboardPayload, String> {
        let mut is_partial = false;
        let totals_res = self.monitor.get_system_totals();
        if let Err(ref err) = totals_res {
            is_partial = true;
            self.record_error(format!("get_system_totals failed: {}", err));
        }

        let apps_res = self.monitor.get_process_network_usage();
        if let Err(ref err) = apps_res {
            is_partial = true;
            self.record_error(format!("get_process_network_usage failed: {}", err));
        }
        let active_apps = apps_res.unwrap_or_default();

        let interfaces_res = self.monitor.get_interface_stats();
        let (interfaces, active_interface) = match interfaces_res {
            Ok(ifaces) => {
                let active = ifaces
                    .iter()
                    .find(|i| i.is_up && i.total_bytes > 0)
                    .map(|i| i.name.clone())
                    .or_else(|| ifaces.first().map(|i| i.name.clone()));
                (ifaces, active)
            }
            Err(err) => {
                is_partial = true;
                self.record_error(format!("get_interface_stats failed: {}", err));
                // Preserve last known good interface list instead of returning empty
                let prev = self.dashboard_cache.read().ok();
                (
                    prev.as_ref().map(|p| p.interfaces.clone()).unwrap_or_default(),
                    prev.and_then(|p| p.active_interface.clone()),
                )
            }
        };

        // 1. Only update smoothed speeds & accumulate deltas when system totals succeeded
        //    so failed monitor calls never inject fake zero/reset samples.
        let speed = match totals_res {
            Ok((rx_total, tx_total)) => {
                let speed = {
                    let mut estimator = self.rate_estimator.write().unwrap();
                    estimator.update(rx_total, tx_total)
                };
                if let Err(err) = self.storage.record_sample(rx_total, tx_total, &active_apps) {
                    is_partial = true;
                    log_event(
                        LogCategory::Storage,
                        LogLevel::Error,
                        format!("record_sample failed: {}", err),
                    );
                    if let Ok(mut g) = self.last_error.write() {
                        *g = Some(format!("record_sample failed: {}", err));
                    }
                }
                speed
            }
            Err(_) => self.get_current_speed(),
        };

        // 2. Assemble today's summary & top consuming applications
        let daily_summary = self.storage.get_today_telemetry();
        let all_apps = self.storage.get_app_usages(&DateRangeFilter::Today);
        let total_app_count = all_apps.len();
        let top_apps: Vec<AppUsage> = all_apps.into_iter().take(15).collect();

        let monthly_total_bytes = self.storage.get_current_month_total_bytes();
        let now_millis = chrono::Local::now().timestamp_millis();
        let (source, is_estimated) = self.platform_source_info();
        let payload = DashboardPayload {
            speed,
            daily_summary,
            monthly_total_bytes,
            interfaces,
            active_interface,
            top_apps,
            total_app_count,
            last_updated_millis: now_millis,
            metadata: TelemetryMetadata {
                source: source.to_string(),
                measured_at_millis: now_millis,
                is_estimated,
                is_partial,
            },
        };

        // Update in-memory cache
        if let Ok(mut cache) = self.dashboard_cache.write() {
            *cache = payload.clone();
        }

        Ok(payload)
    }

    /// Retrieve cached dashboard state with latest instantaneous speeds
    pub fn get_dashboard(&self) -> DashboardPayload {
        let mut d = self.dashboard_cache.read().unwrap().clone();
        d.speed = self.get_current_speed();
        d
    }

    /// Get instantaneous real-time speed rates
    pub fn get_current_speed(&self) -> RealtimeSpeed {
        let est = self.rate_estimator.read().unwrap();
        RealtimeSpeed {
            current_rx_bps: est.current_rx_bps,
            current_tx_bps: est.current_tx_bps,
            current_total_bps: est.current_rx_bps + est.current_tx_bps,
            peak_rx_bps: est.peak_rx_bps,
            peak_tx_bps: est.peak_tx_bps,
            timestamp_millis: chrono::Local::now().timestamp_millis(),
        }
    }

    /// Query application consumption filtered by time period
    pub fn get_app_usages(&self, filter: &DateRangeFilter) -> Vec<AppUsage> {
        self.storage.get_app_usages(filter)
    }

    /// Query authoritative system-level summary (totals, hourly curve, peak hour) for a filter
    pub fn get_telemetry_summary(&self, filter: &DateRangeFilter) -> crate::models::DailyTelemetry {
        self.storage.get_telemetry_summary_for_filter(filter)
    }

    /// Query 7-day trend history for an individual application
    pub fn get_app_7day_trend(&self, package_name: &str) -> Vec<u64> {
        self.storage.get_app_7day_trend(package_name)
    }

    /// Export telemetry to CSV or Excel XML file
    pub fn export_report(
        &self,
        format: ExportFormat,
        filter: DateRangeFilter,
        custom_dir: Option<PathBuf>,
    ) -> Result<ExportRecord, String> {
        let apps = self.get_app_usages(&filter);
        // Always pull authoritative system-level totals from daily_buckets (never sum estimated app usage)
        let (system_rx, system_tx) = self.storage.get_system_totals_for_filter(&filter);
        let target_dir = custom_dir.unwrap_or_else(|| self.storage.get_export_dir());

        let label = match &filter {
            DateRangeFilter::Today => "Today",
            DateRangeFilter::Yesterday => "Yesterday",
            DateRangeFilter::Last7Days => "Last 7 Days",
            DateRangeFilter::Last30Days => "Last 30 Days",
            DateRangeFilter::Custom { start, end } => &format!("{} to {}", start, end),
        };

        let record = Exporter::export_to_file(
            &target_dir,
            format,
            &apps,
            label,
            system_rx,
            system_tx,
        )?;

        // Record in export history (log errors instead of silently ignoring)
        if let Err(err) = self.storage.add_export_record(record.clone()) {
            self.record_error(format!("add_export_record failed: {}", err));
        }

        Ok(record)
    }

    /// Export complete local database (settings, history, and all daily buckets)
    pub fn export_database(&self, custom_dir: Option<PathBuf>) -> Result<DatabaseBackupRecord, String> {
        self.storage.export_database_to_file(custom_dir)
    }

    /// Import and restore a full database backup from JSON content
    pub fn import_database_json(&self, json_str: &str) -> Result<DatabaseBackupRecord, String> {
        let record = self.storage.import_database_from_json(json_str)?;
        let _ = self.sample_once();
        Ok(record)
    }

    /// Import a database backup from a file path on disk
    pub fn import_database_file(&self, path: &std::path::Path) -> Result<DatabaseBackupRecord, String> {
        let content = std::fs::read_to_string(path)
            .map_err(|e| format!("Failed to read backup file: {}", e))?;
        self.import_database_json(&content)
    }

    /// List available database backups
    pub fn list_database_backups(&self) -> Vec<DatabaseBackupRecord> {
        self.storage.list_database_backups()
    }

    /// Get reports export directory
    pub fn get_export_dir(&self) -> PathBuf {
        self.storage.get_export_dir()
    }

    /// Get database backups directory
    pub fn get_backup_dir(&self) -> PathBuf {
        self.storage.get_backup_dir()
    }

    /// Check if monthly quota threshold has been newly crossed (fires once per level per month)
    pub fn check_quota_alert(&self) -> Option<QuotaAlertStatus> {
        let settings = self.get_settings();
        let limit_mb = settings.monthly_data_limit_mb.unwrap_or(51200);
        if limit_mb == 0 {
            return None;
        }
        let limit_bytes = limit_mb.saturating_mul(1024 * 1024);
        let threshold_raw = settings.alert_threshold_percent.unwrap_or(85);
        if threshold_raw == 0 {
            return None;
        }
        let threshold_pct = threshold_raw as f64;

        let used_bytes = self.storage.get_current_month_total_bytes();
        let percent = (used_bytes as f64 / limit_bytes as f64) * 100.0;

        let level = if percent >= 100.0 {
            "exceeded"
        } else if percent >= threshold_pct {
            "warning"
        } else {
            return None;
        };

        let month_key = chrono::Local::now().format("%Y-%m").to_string();
        if let Ok(mut guard) = self.last_alert_state.write() {
            if guard.0 == month_key
                && (guard.1 == level || (guard.1 == "exceeded" && level == "warning"))
            {
                return None;
            }
            *guard = (month_key, level.to_string());
        }

        Some(QuotaAlertStatus {
            level: level.to_string(),
            used_bytes,
            limit_bytes,
            percent,
        })
    }

    /// Retrieve export history records
    pub fn get_export_history(&self) -> Vec<ExportRecord> {
        self.storage.get_export_history()
    }

    /// Delete an export history record
    pub fn delete_export_record(&self, id: &str) -> Result<(), String> {
        self.storage.delete_export_record(id)
    }

    /// Get current settings
    pub fn get_settings(&self) -> TelemetrySettings {
        self.storage.get_settings()
    }

    /// Update settings
    pub fn update_settings(&self, settings: TelemetrySettings) -> Result<(), String> {
        self.storage.update_settings(settings)
    }

    /// Spawn background daemon polling thread (idempotent)
    pub fn start_background_worker(self: &Arc<Self>) {
        if self.is_running.swap(true, Ordering::SeqCst) {
            return;
        }
        let engine = Arc::clone(self);

        let handle = thread::spawn(move || {
            while engine.is_running.load(Ordering::Relaxed) {
                let interval_secs = engine.get_settings().polling_interval_secs.max(1);
                if let Err(err) = engine.sample_once() {
                    engine.record_error(format!("Background sample failed: {}", err));
                }

                // Sample speeds every ~1s while checking shutdown every 100ms for fast exit
                for _ in 0..interval_secs {
                    for _ in 0..10 {
                        if !engine.is_running.load(Ordering::Relaxed) {
                            return;
                        }
                        thread::sleep(Duration::from_millis(100));
                    }
                    match engine.monitor.get_system_totals() {
                        Ok((rx, tx)) => {
                            if let Ok(mut est) = engine.rate_estimator.write() {
                                est.update(rx, tx);
                            }
                        }
                        Err(err) => {
                            engine.record_error(format!("Rate tick failed: {}", err));
                        }
                    }
                }
            }
        });

        if let Ok(mut guard) = self.worker_handle.lock() {
            *guard = Some(handle);
        }
    }

    /// Stop background daemon polling thread and wait for clean exit
    pub fn stop_background_worker(&self) {
        self.is_running.store(false, Ordering::SeqCst);
        if let Ok(mut guard) = self.worker_handle.lock() {
            if let Some(handle) = guard.take() {
                if handle.thread().id() != thread::current().id() {
                    let _ = handle.join();
                }
            }
        }
    }
}

impl Drop for TelemetryEngine {
    fn drop(&mut self) {
        self.stop_background_worker();
    }
}
