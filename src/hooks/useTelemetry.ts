import { useState, useEffect, useCallback } from 'react';
import { TauriClient } from '../services/tauri';
import type {
  DashboardPayload,
  AppUsage,
  ExportRecord,
  DateRangeFilter,
  ExportFormat,
  TelemetrySettings,
  SystemInfo,
} from '../types/telemetry';

export type NavTab = 'overview' | 'apps' | 'analytics' | 'export' | 'settings';

export interface NotificationMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message: string;
}

/**
 * Pure domain hook encapsulating all telemetry state, polling,
 * filtering, export, and settings persistence.
 * Completely decoupled from any platform UI rendering.
 */
export function useTelemetry() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [apps, setApps] = useState<AppUsage[]>([]);
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [filter, setFilter] = useState<DateRangeFilter>('today');
  const [selectedApp, setSelectedApp] = useState<AppUsage | null>(null);
  const [notification, setNotification] = useState<NotificationMessage | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [rxHistory, setRxHistory] = useState<number[]>([]);
  const [txHistory, setTxHistory] = useState<number[]>([]);
  const [settings, setSettings] = useState<TelemetrySettings>({
    polling_interval_secs: 60,
    start_at_boot: false,
    minimize_to_tray: true,
    theme: 'dark',
    monthly_data_limit_mb: 51200,
    alert_threshold_percent: 85,
  });

  const applyThemeClass = useCallback((nextTheme: 'dark' | 'light') => {
    document.documentElement.classList.remove('theme-dark', 'theme-light');
    document.documentElement.classList.add(nextTheme === 'light' ? 'theme-light' : 'theme-dark');
    if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
      import('@tauri-apps/api/core')
        .then(({ invoke }) => invoke('set_window_theme', { isDark: nextTheme === 'dark' }))
        .catch(() => {});
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    try {
      const [sys, dash, appList, history, userSettings] = await Promise.all([
        TauriClient.getSystemInfo(),
        TauriClient.getDashboard(),
        TauriClient.getApps(filter),
        TauriClient.getExportHistory(),
        TauriClient.getSettings(),
      ]);
      setSystemInfo(sys);
      setDashboard(dash);
      setApps(appList);
      setExportHistory(history);
      setSettings(userSettings);
      const initialTheme = userSettings.theme === 'light' ? 'light' : 'dark';
      setTheme(initialTheme);
      applyThemeClass(initialTheme);
    } catch (err: any) {
      setNotification({
        id: 'init-err',
        type: 'error',
        title: 'Telemetry Initialization',
        message: err?.message || 'Could not connect to native engine',
      });
    }
  }, [filter, applyThemeClass]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Real-time 1-second speed polling
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const speed = await TauriClient.getRealtime();
        setDashboard((prev) => (prev ? { ...prev, speed } : prev));
        setRxHistory((prev) => [...prev.slice(-20), speed.current_rx_bps]);
        setTxHistory((prev) => [...prev.slice(-20), speed.current_tx_bps]);
      } catch {
        // Ignore transient polling drops
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const handleFilterChange = useCallback(async (nextFilter: DateRangeFilter) => {
    setFilter(nextFilter);
    try {
      const updatedApps = await TauriClient.getApps(nextFilter);
      setApps(updatedApps);
    } catch (err: any) {
      setNotification({
        id: 'filter-err',
        type: 'error',
        title: 'Filter Error',
        message: err?.message || 'Failed to update filter',
      });
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [dash, appList] = await Promise.all([
        TauriClient.refreshTelemetry(),
        TauriClient.getApps(filter),
      ]);
      setDashboard(dash);
      setApps(appList);
      setNotification({
        id: `refresh-${Date.now()}`,
        type: 'success',
        title: 'Telemetry Refreshed',
        message: 'Metrics updated from native network driver',
      });
    } catch (err: any) {
      setNotification({
        id: `refresh-err-${Date.now()}`,
        type: 'error',
        title: 'Refresh Error',
        message: err?.message || 'Failed to query telemetry',
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [filter]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      applyThemeClass(next);
      setSettings((s) => {
        const updated = { ...s, theme: next as 'dark' | 'light' };
        TauriClient.updateSettings(updated).catch(() => {});
        return updated;
      });
      return next;
    });
  }, [applyThemeClass]);

  const updateSettings = useCallback((nextSettings: TelemetrySettings) => {
    setSettings(nextSettings);
    TauriClient.updateSettings(nextSettings).catch((err: any) => {
      setNotification({
        id: `settings-err-${Date.now()}`,
        type: 'error',
        title: 'Settings Error',
        message: err?.message || 'Failed to save preferences',
      });
    });
  }, []);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      try {
        const result = await TauriClient.exportReport(format, filter);
        const history = await TauriClient.getExportHistory();
        setExportHistory(history);
        setNotification({
          id: `export-${Date.now()}`,
          type: 'success',
          title: 'Export Saved',
          message: `Saved report to: ${result.file_path}`,
        });
      } catch (err: any) {
        setNotification({
          id: `export-err-${Date.now()}`,
          type: 'error',
          title: 'Export Failed',
          message: err?.message || 'Could not write export file',
        });
      }
    },
    [filter]
  );

  const dismissNotification = useCallback(() => {
    setNotification(null);
  }, []);

  return {
    dashboard,
    apps,
    exportHistory,
    filter,
    selectedApp,
    setSelectedApp,
    notification,
    dismissNotification,
    theme,
    toggleTheme,
    systemInfo,
    isRefreshing,
    rxHistory,
    txHistory,
    settings,
    updateSettings,
    handleFilterChange,
    handleRefresh,
    handleExport,
  };
}
