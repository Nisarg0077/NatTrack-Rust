import { invoke } from '@tauri-apps/api/core';
import type {
  DashboardPayload,
  RealtimeSpeed,
  AppUsage,
  ExportRecord,
  TelemetrySettings,
  SystemInfo,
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

  static async exportReport(format: ExportFormat, filter: DateRangeFilter = 'today'): Promise<ExportRecord> {
    if (!this.isTauriAvailable()) {
      return {
        id: 'mock-1',
        file_name: `NetTrack_Report_mock.${format}`,
        file_path: `/mock/path/NetTrack_Report_mock.${format}`,
        format,
        created_at: new Date().toISOString(),
        size_bytes: 4096,
        record_count: 12,
        date_range: filter,
      };
    }
    return await invoke<ExportRecord>('export_report', { format, filter });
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
