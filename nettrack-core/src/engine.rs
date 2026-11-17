use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};
use std::thread::{self, JoinHandle};
use std::time::Duration;

use crate::analytics::RateEstimator;
use crate::exporter::Exporter;
use crate::models::{
    AppUsage, DashboardPayload, DateRangeFilter, ExportFormat, ExportRecord, RealtimeSpeed,
    TelemetrySettings,
};
use crate::monitor::{create_platform_monitor, NetworkMonitor};
use crate::storage::TelemetryStorage;

pub struct TelemetryEngine {
    monitor: Box<dyn NetworkMonitor>,
    storage: Arc<TelemetryStorage>,
    rate_estimator: RwLock<RateEstimator>,
    dashboard_cache: RwLock<DashboardPayload>,
    is_running: AtomicBool,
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
        });

        // Perform initial baseline sample
        let _ = engine.sample_once();

        Ok(engine)
    }

    /// Execute a single telemetry sampling cycle
    pub fn sample_once(&self) -> Result<DashboardPayload, String> {
        let (rx_total, tx_total) = self.monitor.get_system_totals().unwrap_or((0, 0));
        let active_apps = self.monitor.get_process_network_usage().unwrap_or_default();
        let interfaces = self.monitor.get_interface_stats().unwrap_or_default();

        // 1. Update smoothed real-time speeds
        let speed = {
            let mut estimator = self.rate_estimator.write().unwrap();
            estimator.update(rx_total, tx_total)
        };

        // 2. Accumulate delta into local storage
        let _ = self.storage.record_sample(rx_total, tx_total, &active_apps);

        // 3. Assemble today's summary & top consuming applications
        let daily_summary = self.storage.get_today_telemetry();
        let all_apps = self.storage.get_app_usages(&DateRangeFilter::Today);
        let total_app_count = all_apps.len();
        let top_apps: Vec<AppUsage> = all_apps.into_iter().take(15).collect();

        let active_interface = interfaces
            .iter()
            .find(|i| i.is_up && i.total_bytes > 0)
            .map(|i| i.name.clone())
            .or_else(|| interfaces.first().map(|i| i.name.clone()));

        let payload = DashboardPayload {
            speed,
            daily_summary,
            interfaces,
            active_interface,
            top_apps,
            total_app_count,
            last_updated_millis: chrono::Local::now().timestamp_millis(),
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
        let daily = self.storage.get_today_telemetry();
        let target_dir = custom_dir.unwrap_or_else(|| {
            let default_exp = self.storage.get_export_dir();
            default_exp
        });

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
            daily.total_rx_bytes,
            daily.total_tx_bytes,
        )?;

        // Record in export history
        let _ = self.storage.add_export_record(record.clone());

        Ok(record)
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

    /// Spawn background daemon polling thread
    pub fn start_background_worker(self: &Arc<Self>) -> JoinHandle<()> {
        self.is_running.store(true, Ordering::SeqCst);
        let engine = Arc::clone(self);

        thread::spawn(move || {
            while engine.is_running.load(Ordering::Relaxed) {
                let interval_secs = engine.get_settings().polling_interval_secs.max(1);
                let _ = engine.sample_once();

                // Sample speeds every 1-2 seconds for responsive dials while batching disk updates
                for _ in 0..interval_secs {
                    if !engine.is_running.load(Ordering::Relaxed) {
                        break;
                    }
                    thread::sleep(Duration::from_secs(1));
                    // Fast rate estimate tick
                    let (rx, tx) = engine.monitor.get_system_totals().unwrap_or((0, 0));
                    let mut est = engine.rate_estimator.write().unwrap();
                    est.update(rx, tx);
                }
            }
        })
    }

    /// Stop background daemon polling thread
    pub fn stop_background_worker(&self) {
        self.is_running.store(false, Ordering::SeqCst);
    }
}
