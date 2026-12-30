use serde::{Deserialize, Serialize};

/// High-level network interface classification
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum InterfaceType {
    Wifi,
    Ethernet,
    Cellular,
    Loopback,
    Other,
}

impl Default for InterfaceType {
    fn default() -> Self {
        Self::Other
    }
}

/// Statistics for a specific hardware network adapter
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct NetworkInterfaceStats {
    pub name: String,
    pub display_name: String,
    pub interface_type: InterfaceType,
    pub mac_address: String,
    pub ipv4_address: Option<String>,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
    pub total_bytes: u64,
    pub is_up: bool,
}

/// Bandwidth consumption for an individual process or mobile application
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AppUsage {
    pub package_name: String,
    pub app_name: String,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
    pub total_bytes: u64,
    pub connection_count: u32,
    pub icon_base64: Option<String>,
    pub foreground_time_ms: Option<u64>,
}

impl AppUsage {
    pub fn new(package_name: impl Into<String>, app_name: impl Into<String>) -> Self {
        Self {
            package_name: package_name.into(),
            app_name: app_name.into(),
            ..Default::default()
        }
    }

    pub fn add_bytes(&mut self, rx: u64, tx: u64) {
        self.rx_bytes = self.rx_bytes.saturating_add(rx);
        self.tx_bytes = self.tx_bytes.saturating_add(tx);
        self.total_bytes = self.rx_bytes.saturating_add(self.tx_bytes);
    }
}

/// Real-time instantaneous speed & throughput rates
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct RealtimeSpeed {
    pub current_rx_bps: f64,
    pub current_tx_bps: f64,
    pub current_total_bps: f64,
    pub peak_rx_bps: f64,
    pub peak_tx_bps: f64,
    pub timestamp_millis: i64,
}

/// Aggregated telemetry for a full day
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DailyTelemetry {
    pub date: String, // "YYYY-MM-DD"
    pub total_rx_bytes: u64,
    pub total_tx_bytes: u64,
    pub total_combined_bytes: u64,
    pub peak_hour: u8,
    pub peak_hour_bytes: u64,
    pub hourly_distribution: Vec<u64>, // 24 entries
}

/// Date range query filter
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(tag = "type", content = "value")]
pub enum DateRangeFilter {
    Today,
    Yesterday,
    Last7Days,
    Last30Days,
    Custom { start: String, end: String },
}

impl Default for DateRangeFilter {
    fn default() -> Self {
        Self::Today
    }
}

/// Export file format
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ExportFormat {
    Csv,
    Xlsx,
}

impl Default for ExportFormat {
    fn default() -> Self {
        Self::Csv
    }
}

/// Metadata item in the export history log
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportRecord {
    pub id: String,
    pub file_name: String,
    pub file_path: String,
    pub format: ExportFormat,
    pub created_at: String,
    pub size_bytes: u64,
    pub record_count: usize,
    pub date_range: String,
}

fn default_monet_enabled() -> bool {
    true
}

fn default_auto_check_updates() -> bool {
    true
}

/// Global user & runtime telemetry settings
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TelemetrySettings {
    pub polling_interval_secs: u64,
    pub start_at_boot: bool,
    pub minimize_to_tray: bool,
    pub theme: String, // "system", "dark", "light"
    #[serde(default = "default_monet_enabled")]
    pub monet_enabled: bool,
    #[serde(default = "default_auto_check_updates")]
    pub auto_check_updates: bool,
    pub monthly_data_limit_mb: Option<u64>,
    pub alert_threshold_percent: Option<u8>,
}

impl Default for TelemetrySettings {
    fn default() -> Self {
        Self {
            polling_interval_secs: 60,
            start_at_boot: false,
            minimize_to_tray: true,
            theme: "system".to_string(),
            monet_enabled: true,
            auto_check_updates: true,
            monthly_data_limit_mb: None,
            alert_threshold_percent: Some(85),
        }
    }
}

/// Source transparency metadata attached to each dashboard snapshot
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct TelemetryMetadata {
    pub source: String,
    pub measured_at_millis: i64,
    pub is_estimated: bool,
    pub is_partial: bool,
}

/// Complete dashboard state payload returned to the UI
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DashboardPayload {
    pub speed: RealtimeSpeed,
    pub daily_summary: DailyTelemetry,
    #[serde(default)]
    pub monthly_total_bytes: u64,
    pub interfaces: Vec<NetworkInterfaceStats>,
    pub active_interface: Option<String>,
    pub top_apps: Vec<AppUsage>,
    pub total_app_count: usize,
    pub last_updated_millis: i64,
    #[serde(default)]
    pub metadata: TelemetryMetadata,
}

/// Metadata for an exported/imported full database backup file
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DatabaseBackupRecord {
    pub file_name: String,
    pub file_path: String,
    pub created_at: String,
    pub size_bytes: u64,
    pub days_count: usize,
    pub apps_count: usize,
}

/// Quota threshold alert event emitted once per crossing per billing month
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuotaAlertStatus {
    pub level: String, // "warning" | "exceeded"
    pub used_bytes: u64,
    pub limit_bytes: u64,
    pub percent: f64,
}
