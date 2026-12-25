import { invoke } from '@tauri-apps/api/core';
import type {
  DashboardPayload,
  DailyTelemetry,
  RealtimeSpeed,
  AppUsage,
  ExportRecord,
  DatabaseBackupRecord,
  StoragePathsInfo,
  QuotaAlertStatus,
  AndroidPermissionsStatus,
  TelemetrySettings,
  SystemInfo,
  DiagnosticsInfo,
  SystemThemeInfo,
  DateRangeFilter,
  ExportFormat,
} from '../types/telemetry';

export class TauriClient {
  private static isTauriAvailable(): boolean {
    return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  }

  static async getDashboard(): Promise<DashboardPayload> {
    if (!this.isTauriAvailable()) {
      return this.mockDashboard();
    }
    return await invoke<DashboardPayload>('get_dashboard');
  }

  static async getTelemetrySummary(filter: DateRangeFilter = 'today'): Promise<DailyTelemetry> {
    if (!this.isTauriAvailable()) {
      return this.mockDashboard().daily_summary;
    }
    return await invoke<DailyTelemetry>('get_telemetry_summary', { filter });
  }

  static async getRealtime(): Promise<RealtimeSpeed> {
    if (!this.isTauriAvailable()) {
      return this.mockRealtime();
    }
    return await invoke<RealtimeSpeed>('get_realtime');
  }

  static async getApps(filter: DateRangeFilter = 'today'): Promise<AppUsage[]> {
    if (!this.isTauriAvailable()) {
      return this.mockApps();
    }
    return await invoke<AppUsage[]>('get_apps', { filter });
  }

  static async getAppTrend(packageName: string): Promise<number[]> {
    if (!this.isTauriAvailable()) {
      return [1048576, 2097152, 1572864, 4194304, 3145728, 5242880, 2621440];
    }
    return await invoke<number[]>('get_app_trend', { package: packageName });
  }

  static async getAppIcon(packageName: string): Promise<string | null> {
    if (!this.isTauriAvailable()) return null;
    try {
      return await invoke<string | null>('get_app_icon', { packageName });
    } catch {
      return null;
    }
  }

  static async deleteExportRecord(id: string, filePath: string): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('delete_export_record', { id, filePath });
  }

  static async openFileLocation(filePath: string): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('open_file_location', { filePath });
  }

  static async shareReport(filePath: string, fileName: string): Promise<string> {
    if (!this.isTauriAvailable()) {
      return `Shared ${fileName} (preview mode)`;
    }
    return await invoke<string>('share_report', { filePath, fileName });
  }

  static async getSystemTheme(): Promise<SystemThemeInfo> {
    if (!this.isTauriAvailable()) {
      const isDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return {
        is_dark: isDark,
        accent_color: '#60CDFF',
        supports_monet: true,
      };
    }
    return await invoke<SystemThemeInfo>('get_system_theme');
  }

  static async downloadAndInstallUpdate(downloadUrl: string, fileName: string): Promise<string> {
    if (!this.isTauriAvailable()) {
      return 'Preview mode — updater requires native app';
    }
    return await invoke<string>('download_and_install_update', { downloadUrl, fileName });
  }

  static async exportReport(
    format: ExportFormat,
    filter: DateRangeFilter = 'today',
    customStart?: string,
    customEnd?: string
  ): Promise<ExportRecord> {
    if (!this.isTauriAvailable()) {
      return {
        id: 'mock-1',
        file_name: `NetTrack_Report_mock.${format}`,
        file_path: `/mock/path/NetTrack_Report_mock.${format}`,
        format,
        created_at: new Date().toISOString(),
        size_bytes: 4096,
        record_count: 12,
        date_range: customStart && customEnd ? `${customStart} to ${customEnd}` : filter,
      };
    }
    return await invoke<ExportRecord>('export_report', {
      format,
      filter: customStart && customEnd ? 'custom' : filter,
      customStart: customStart ?? null,
      customEnd: customEnd ?? null,
    });
  }

  static async getExportHistory(): Promise<ExportRecord[]> {
    if (!this.isTauriAvailable()) {
      return [];
    }
    return await invoke<ExportRecord[]>('get_export_history');
  }

  static async refreshTelemetry(): Promise<DashboardPayload> {
    if (!this.isTauriAvailable()) {
      return this.mockDashboard();
    }
    return await invoke<DashboardPayload>('refresh_telemetry');
  }

  static async getSettings(): Promise<TelemetrySettings> {
    if (!this.isTauriAvailable()) {
      return {
        polling_interval_secs: 60,
        start_at_boot: false,
        minimize_to_tray: true,
        theme: 'dark',
        monthly_data_limit_mb: 51200,
        alert_threshold_percent: 85,
      };
    }
    return await invoke<TelemetrySettings>('get_settings');
  }

  static async updateSettings(settings: TelemetrySettings): Promise<boolean> {
    if (!this.isTauriAvailable()) {
      return true;
    }
    return await invoke<boolean>('update_settings', { settings });
  }

  static async getSystemInfo(): Promise<SystemInfo> {
    if (!this.isTauriAvailable()) {
      return {
        os: 'preview',
        arch: 'x86_64',
        platform: 'windows',
        app_version: '2.0.0',
        engine_backend: 'Browser Simulator Preview',
        is_mobile: window.innerWidth < 820,
      };
    }
    return await invoke<SystemInfo>('get_system_info');
  }

  static async getDiagnostics(): Promise<DiagnosticsInfo> {
    if (!this.isTauriAvailable()) {
      return {
        schema_version: 1,
        last_error: null,
        is_temp_fallback: false,
      };
    }
    return await invoke<DiagnosticsInfo>('get_diagnostics');
  }

  static async exportDatabase(): Promise<DatabaseBackupRecord> {
    if (!this.isTauriAvailable()) {
      return {
        file_name: 'NetTrack_Backup_mock.json',
        file_path: 'Documents/NetTrack/Backups/NetTrack_Backup_mock.json',
        created_at: new Date().toISOString(),
        size_bytes: 2048,
        days_count: 1,
        apps_count: 3,
      };
    }
    return await invoke<DatabaseBackupRecord>('export_database');
  }

  static async importDatabase(jsonContent: string): Promise<DatabaseBackupRecord> {
    if (!this.isTauriAvailable()) {
      return {
        file_name: 'Imported Backup',
        file_path: 'local',
        created_at: new Date().toISOString(),
        size_bytes: jsonContent.length,
        days_count: 1,
        apps_count: 3,
      };
    }
    return await invoke<DatabaseBackupRecord>('import_database', { jsonContent });
  }

  static async listDatabaseBackups(): Promise<DatabaseBackupRecord[]> {
    if (!this.isTauriAvailable()) return [];
    return await invoke<DatabaseBackupRecord[]>('list_database_backups');
  }

  static async getStoragePaths(): Promise<StoragePathsInfo> {
    if (!this.isTauriAvailable()) {
      return {
        reports_dir: 'Documents/NetTrack/Reports',
        backups_dir: 'Documents/NetTrack/Backups',
      };
    }
    return await invoke<StoragePathsInfo>('get_storage_paths');
  }

  static async checkQuotaAlert(): Promise<QuotaAlertStatus | null> {
    if (!this.isTauriAvailable()) return null;
    return await invoke<QuotaAlertStatus | null>('check_quota_alert');
  }

  static async sendOsNotification(title: string, body: string): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('send_os_notification', { title, body }).catch(() => {});
  }

  /* Android Native Commands (via Rust JNI -> NetTrackBridge) */
  static async getAndroidPermissions(): Promise<AndroidPermissionsStatus | null> {
    if (!this.isTauriAvailable()) return null;
    try {
      return await invoke<AndroidPermissionsStatus>('get_android_permissions');
    } catch {
      return null;
    }
  }

  static async requestAndroidUsageAccess(): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('request_android_usage_access').catch(() => {});
  }

  static async requestAndroidNotificationPermission(): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('request_android_notification_permission').catch(() => {});
  }

  static async requestAndroidBatteryOptimization(): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('request_android_battery_optimization').catch(() => {});
  }

  static async setAndroidBackgroundService(enabled: boolean): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('set_android_background_service', { enabled }).catch(() => {});
  }

  static async setAndroidBootStart(enabled: boolean): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('set_android_boot_start', { enabled }).catch(() => {});
  }

  static async saveAndroidPublicFile(
    sourcePath: string,
    fileName: string,
    subFolder: 'Reports' | 'Backups',
    mimeType: string
  ): Promise<string | null> {
    if (!this.isTauriAvailable()) return null;
    try {
      const saved = await invoke<string>('save_android_public_file', {
        sourcePath,
        fileName,
        subFolder,
        mimeType,
      });
      return saved || null;
    } catch {
      return null;
    }
  }

  static async showAndroidQuotaNotification(title: string, body: string): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('show_android_quota_notification', { title, body }).catch(() => {});
  }

  static async updateAndroidNotificationTelemetry(
    title: string,
    summary: string,
    expanded: string
  ): Promise<void> {
    if (!this.isTauriAvailable()) return;
    await invoke('update_android_notification_telemetry', { title, summary, expanded }).catch(
      () => {}
    );
  }

  /* Mock Fallbacks for Dev & Headless Testing */
  private static mockDashboard(): DashboardPayload {
    return {
      speed: this.mockRealtime(),
      daily_summary: {
        date: new Date().toISOString().split('T')[0],
        total_rx_bytes: 2841640960,
        total_tx_bytes: 387973120,
        total_combined_bytes: 3229614080,
        peak_hour: 14,
        peak_hour_bytes: 524288000,
        hourly_distribution: [
          10485760, 5242880, 2097152, 1048576, 524288, 2097152,
          15728640, 41943040, 83886080, 157286400, 209715200, 314572800,
          262144000, 419430400, 524288000, 367001600, 209715200, 157286400,
          188743680, 125829120, 83886080, 52428800, 31457280, 15728640
        ],
      },
      interfaces: [
        {
          name: 'Wi-Fi',
          display_name: 'Intel(R) Wi-Fi 6E AX211',
          interface_type: 'wifi',
          mac_address: '3C:E1:A1:B2:C3:D4',
          ipv4_address: '192.168.1.105',
          rx_bytes: 2841640960,
          tx_bytes: 387973120,
          total_bytes: 3229614080,
          is_up: true,
        },
      ],
      active_interface: 'Intel(R) Wi-Fi 6E AX211',
      top_apps: this.mockApps(),
      total_app_count: 5,
      last_updated_millis: Date.now(),
    };
  }

  private static mockRealtime(): RealtimeSpeed {
    return {
      current_rx_bps: 14500000, // ~1.7 MB/s
      current_tx_bps: 2100000,  // ~250 KB/s
      current_total_bps: 16600000,
      peak_rx_bps: 45000000,
      peak_tx_bps: 8500000,
      timestamp_millis: Date.now(),
    };
  }

  private static mockApps(): AppUsage[] {
    return [
      {
        package_name: 'com.google.chrome',
        app_name: 'Google Chrome',
        rx_bytes: 1468006400,
        tx_bytes: 188743680,
        total_bytes: 1656750080,
        connection_count: 32,
      },
      {
        package_name: 'com.spotify.music',
        app_name: 'Spotify Music',
        rx_bytes: 471859200,
        tx_bytes: 20971520,
        total_bytes: 492830720,
        connection_count: 4,
      },
      {
        package_name: 'com.microsoft.teams',
        app_name: 'Microsoft Teams',
        rx_bytes: 367001600,
        tx_bytes: 83886080,
        total_bytes: 450887680,
        connection_count: 8,
      },
    ];
  }
}
