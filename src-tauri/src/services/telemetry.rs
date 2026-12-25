use std::path::PathBuf;
use std::sync::Arc;
use nettrack_core::models::{
    AppUsage, DashboardPayload, DatabaseBackupRecord, DateRangeFilter, ExportFormat, ExportRecord,
    QuotaAlertStatus, RealtimeSpeed, TelemetrySettings,
};
use nettrack_core::TelemetryEngine;
use crate::errors::{AppError, AppResult};

/// High-level service managing telemetry engine lifecycle and thread synchronization
#[derive(Clone)]
pub struct TelemetryService {
    engine: Arc<TelemetryEngine>,
}

impl TelemetryService {
    /// Initialize with default persistent storage
    pub fn new() -> AppResult<Self> {
        let engine = TelemetryEngine::new()
            .map_err(|e| AppError::Storage(format!("Failed to initialize telemetry engine: {}", e)))?;
        Ok(Self { engine })
    }

    /// Initialize with custom application data directory
    pub fn with_storage_dir(path: PathBuf) -> AppResult<Self> {
        let engine = TelemetryEngine::with_storage_dir(path)
            .map_err(|e| AppError::Storage(format!("Failed to initialize storage at path: {}", e)))?;
        Ok(Self { engine })
    }

    /// Spawn the continuous 1-second sampling background thread
    pub fn start_worker(&self) {
        self.engine.start_background_worker();
    }

    /// Retrieve full dashboard snapshot
    pub fn get_dashboard(&self) -> DashboardPayload {
        self.engine.get_dashboard()
    }

    /// Retrieve instantaneous real-time speed rates
    pub fn get_realtime_speed(&self) -> RealtimeSpeed {
        self.engine.get_current_speed()
    }

    /// Retrieve per-application usage metrics for a date range
    pub fn get_apps(&self, filter: &DateRangeFilter) -> Vec<AppUsage> {
        self.engine.get_app_usages(filter)
    }

    /// Retrieve authoritative system-level summary for a date range
    pub fn get_telemetry_summary(
        &self,
        filter: &DateRangeFilter,
    ) -> nettrack_core::models::DailyTelemetry {
        self.engine.get_telemetry_summary(filter)
    }

    /// Retrieve 7-day usage trend for an application
    pub fn get_app_trend(&self, package: &str) -> Vec<u64> {
        self.engine.get_app_7day_trend(package)
    }

    /// Export telemetry to CSV or XLSX
    pub fn export_report(
        &self,
        format: ExportFormat,
        filter: DateRangeFilter,
        target_dir: Option<PathBuf>,
    ) -> AppResult<ExportRecord> {
        self.engine
            .export_report(format, filter, target_dir)
            .map_err(|e| AppError::Export(e))
    }

    /// Retrieve past export log records
    pub fn get_export_history(&self) -> Vec<ExportRecord> {
        self.engine.get_export_history()
    }

    /// Trigger an immediate hardware telemetry sample
    pub fn sample_once(&self) -> AppResult<DashboardPayload> {
        self.engine
            .sample_once()
            .map_err(|e| AppError::Telemetry(e))
    }

    /// Retrieve current settings
    pub fn get_settings(&self) -> TelemetrySettings {
        self.engine.get_settings()
    }

    /// Update telemetry settings
    pub fn update_settings(&self, settings: TelemetrySettings) -> AppResult<()> {
        self.engine
            .update_settings(settings)
            .map_err(|e| AppError::Storage(e))
    }

    /// Direct access to underlying engine Arc
    pub fn inner(&self) -> Arc<TelemetryEngine> {
        self.engine.clone()
    }

    pub fn export_database(&self) -> AppResult<DatabaseBackupRecord> {
        self.engine.export_database(None).map_err(AppError::Export)
    }

    pub fn import_database_json(&self, json_str: &str) -> AppResult<DatabaseBackupRecord> {
        self.engine
            .import_database_json(json_str)
            .map_err(AppError::Storage)
    }

    pub fn list_database_backups(&self) -> Vec<DatabaseBackupRecord> {
        self.engine.list_database_backups()
    }

    pub fn get_export_dir(&self) -> PathBuf {
        self.engine.get_export_dir()
    }

    pub fn get_backup_dir(&self) -> PathBuf {
        self.engine.get_backup_dir()
    }

    pub fn check_quota_alert(&self) -> Option<QuotaAlertStatus> {
        self.engine.check_quota_alert()
    }

    pub fn delete_export_record(&self, id: &str) -> AppResult<()> {
        self.engine
            .delete_export_record(id)
            .map_err(AppError::Storage)
    }

    pub fn get_last_error(&self) -> Option<String> {
        self.engine.get_last_error()
    }

    pub fn get_schema_version(&self) -> i64 {
        self.engine.get_schema_version()
    }

    pub fn get_data_dir(&self) -> PathBuf {
        self.engine.get_data_dir()
    }
}
