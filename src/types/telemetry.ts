/**
 * TypeScript Data Models matching Rust `nettrack-core::models`
 */

export type InterfaceType = 'wifi' | 'ethernet' | 'cellular' | 'loopback' | 'other';

export interface NetworkInterfaceStats {
  name: string;
  display_name: string;
  interface_type: InterfaceType;
  mac_address: string;
  ipv4_address?: string | null;
  rx_bytes: number;
  tx_bytes: number;
  total_bytes: number;
  is_up: boolean;
}

export interface AppUsage {
  package_name: string;
  app_name: string;
  rx_bytes: number;
  tx_bytes: number;
  total_bytes: number;
  connection_count: number;
  icon_base64?: string | null;
  foreground_time_ms?: number | null;
}

export interface RealtimeSpeed {
  current_rx_bps: number;
  current_tx_bps: number;
  current_total_bps: number;
  peak_rx_bps: number;
  peak_tx_bps: number;
  timestamp_millis: number;
}

export interface DailyTelemetry {
  date: string;
  total_rx_bytes: number;
  total_tx_bytes: number;
  total_combined_bytes: number;
  peak_hour: number;
  peak_hour_bytes: number;
  hourly_distribution: number[];
}

export type DateRangeFilter = 'today' | 'yesterday' | '7d' | '30d';

export type ExportFormat = 'csv' | 'xlsx';

export interface ExportRecord {
  id: string;
  file_name: string;
  file_path: string;
  format: ExportFormat;
  created_at: string;
  size_bytes: number;
  record_count: number;
  date_range: string;
}

export type ThemePreference = 'system' | 'dark' | 'light';

export interface TelemetrySettings {
  polling_interval_secs: number;
  start_at_boot: boolean;
  minimize_to_tray: boolean;
  theme: ThemePreference;
  monet_enabled?: boolean;
  auto_check_updates?: boolean;
  monthly_data_limit_mb?: number | null;
  alert_threshold_percent?: number | null;
}

export interface SystemThemeInfo {
  is_dark: boolean;
  accent_color?: string | null;
  supports_monet: boolean;
  primary?: string | null;
  secondary?: string | null;
  tertiary?: string | null;
  surface?: string | null;
}

export interface AppUpdateInfo {
  available: boolean;
  current_version: string;
  latest_version: string;
  release_name: string;
  release_notes: string;
  release_url: string;
  download_url?: string | null;
  asset_name?: string | null;
  asset_size_bytes?: number | null;
}

export interface TelemetryMetadata {
  source: string;
  measured_at_millis: number;
  is_estimated: boolean;
  is_partial: boolean;
}

export interface DashboardPayload {
  speed: RealtimeSpeed;
  daily_summary: DailyTelemetry;
  monthly_total_bytes?: number;
  interfaces: NetworkInterfaceStats[];
  active_interface?: string | null;
  top_apps: AppUsage[];
  total_app_count: number;
  last_updated_millis: number;
  metadata?: TelemetryMetadata;
}

export interface SystemInfo {
  os: string;
  arch: string;
  platform: 'windows' | 'android' | 'macos' | 'linux' | 'other';
  app_version: string;
  engine_backend: string;
  is_mobile: boolean;
}

export interface DiagnosticsInfo {
  schema_version: number;
  last_error?: string | null;
  is_temp_fallback: boolean;
  data_dir?: string;
}

export interface AppError {
  type: 'Telemetry' | 'Export' | 'Storage' | 'InvalidParameter' | 'Platform' | 'Internal';
  message: string;
}

export interface DatabaseBackupRecord {
  file_name: string;
  file_path: string;
  created_at: string;
  size_bytes: number;
  days_count: number;
  apps_count: number;
}

export interface StoragePathsInfo {
  reports_dir: string;
  backups_dir: string;
  is_temp_fallback?: boolean;
}

export interface QuotaAlertStatus {
  level: 'warning' | 'exceeded';
  used_bytes: number;
  limit_bytes: number;
  percent: number;
}

export interface AndroidPermissionsStatus {
  usageStats: boolean;
  notifications: boolean;
  backgroundService: boolean;
  batteryUnrestricted?: boolean;
  verified?: boolean;
}
