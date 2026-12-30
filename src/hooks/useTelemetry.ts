import { useState, useEffect, useCallback, useRef } from 'react';
import { TauriClient } from '../services/tauri';
import { applyMonetTheme } from '../theme/themeEngine';
import { checkGitHubReleaseUpdate } from '../services/updater';
import { formatBytes } from '../utils/formatters';
import type {
  DashboardPayload,
  DailyTelemetry,
  AppUsage,
  ExportRecord,
  DatabaseBackupRecord,
  StoragePathsInfo,
  AndroidPermissionsStatus,
  DateRangeFilter,
  ExportFormat,
  TelemetrySettings,
  SystemInfo,
  SystemThemeInfo,
  AppUpdateInfo,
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
 * filtering, export/import, quota notifications, and settings persistence.
 */
export function useTelemetry() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const dashboardRef = useRef<DashboardPayload | null>(null);
  dashboardRef.current = dashboard;
  const [apps, setApps] = useState<AppUsage[]>([]);
  const [filteredSummary, setFilteredSummary] = useState<DailyTelemetry | null>(null);
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [databaseBackups, setDatabaseBackups] = useState<DatabaseBackupRecord[]>([]);
  const [storagePaths, setStoragePaths] = useState<StoragePathsInfo | null>(null);
  const [androidPermissions, setAndroidPermissions] = useState<AndroidPermissionsStatus | null>(null);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);
  const [filter, setFilter] = useState<DateRangeFilter>('today');
  const filterRequestIdRef = useRef(0);
  const filterRef = useRef<DateRangeFilter>('today');
  filterRef.current = filter;
  const [selectedApp, setSelectedApp] = useState<AppUsage | null>(null);
  const [notification, setNotification] = useState<NotificationMessage | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [systemTheme, setSystemTheme] = useState<SystemThemeInfo | null>(null);
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isInstallingUpdate, setIsInstallingUpdate] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [rxHistory, setRxHistory] = useState<number[]>([]);
  const [txHistory, setTxHistory] = useState<number[]>([]);
  const [settings, setSettings] = useState<TelemetrySettings>({
    polling_interval_secs: 60,
    start_at_boot: false,
    minimize_to_tray: true,
    theme: 'system',
    monet_enabled: true,
    auto_check_updates: true,
    monthly_data_limit_mb: 51200,
    alert_threshold_percent: 85,
  });

  const applyThemeClass = useCallback(
    (
      nextPref: 'system' | 'dark' | 'light',
      monetEnabled: boolean,
      osTheme: SystemThemeInfo | null,
      platform?: string
    ) => {
      const browserDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const isDark =
        nextPref === 'system' ? (osTheme ? osTheme.is_dark : browserDark) : nextPref === 'dark';
      const resolved: 'dark' | 'light' = isDark ? 'dark' : 'light';
      setTheme(resolved);

      document.documentElement.classList.remove('theme-dark', 'theme-light');
      document.documentElement.classList.add(resolved === 'light' ? 'theme-light' : 'theme-dark');

      const themeColorMeta = document.querySelector('meta[name="theme-color"]');
      if (themeColorMeta) {
        themeColorMeta.setAttribute('content', resolved === 'light' ? '#F3F5FA' : '#111318');
      }

      const uiTarget = platform === 'android' ? 'android' : 'windows';
      applyMonetTheme(uiTarget, resolved === 'dark', monetEnabled, osTheme);

      if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
        import('@tauri-apps/api/core')
          .then(({ invoke }) => invoke('set_window_theme', { isDark: resolved === 'dark' }))
          .catch(() => {});
      }
    },
    []
  );

  const refreshSystemTheme = useCallback(async () => {
    try {
      const osTheme = await TauriClient.getSystemTheme();
      setSystemTheme(osTheme);
      return osTheme;
    } catch {
      return null;
    }
  }, []);

  const prevAndroidPermsRef = useRef<AndroidPermissionsStatus | null>(null);

  const refreshAndroidPermissions = useCallback(async (openIfMissing = false) => {
    const perms = await TauriClient.getAndroidPermissions();
    if (perms) {
      const prev = prevAndroidPermsRef.current;
      prevAndroidPermsRef.current = perms;
      setAndroidPermissions(perms);

      if (perms.verified === false) {
        return;
      }

      if (openIfMissing && (!perms.usageStats || !perms.notifications)) {
        setShowPermissionPrompt(true);
      } else if (perms.usageStats && perms.notifications) {
        setShowPermissionPrompt(false);
      }

      // Immediately reload telemetry & per-app usage when permissions transition to granted
      const usageNewlyGranted = (!prev || !prev.usageStats) && perms.usageStats;
      const notifNewlyGranted = (!prev || !prev.notifications) && perms.notifications;
      if (prev && (usageNewlyGranted || notifNewlyGranted)) {
        try {
          const [dash, appList] = await Promise.all([
            TauriClient.refreshTelemetry(),
            TauriClient.getApps(filterRef.current),
          ]);
          setDashboard(dash);
          setApps(appList);
        } catch {
          // Ignore transient refresh error
        }
      }
    }
  }, []);

  const loadInitialData = useCallback(async (retryCount = 0) => {
    try {
      const [sys, dash, appList, history, backups, paths, userSettings, osTheme] = await Promise.all([
        TauriClient.getSystemInfo(),
        TauriClient.getDashboard(),
        TauriClient.getApps(filterRef.current),
        TauriClient.getExportHistory(),
        TauriClient.listDatabaseBackups(),
        TauriClient.getStoragePaths(),
        TauriClient.getSettings(),
        TauriClient.getSystemTheme(),
      ]);
      setSystemInfo(sys);
      setDashboard(dash);
      setApps(appList);
      setExportHistory(history);
      setDatabaseBackups(backups);
      setStoragePaths(paths);
      setSettings(userSettings);
      setSystemTheme(osTheme);
      applyThemeClass(
        userSettings.theme,
        userSettings.monet_enabled ?? true,
        osTheme,
        sys.platform
      );
      if (sys.platform === 'android') {
        refreshAndroidPermissions(true);
      }
      // Silent startup check for newer GitHub releases (configurable in Settings)
      if (userSettings.auto_check_updates !== false) {
        checkGitHubReleaseUpdate(sys.app_version, sys.platform)
          .then((info) => {
            setUpdateInfo(info);
            if (info.available) {
              setNotification({
                id: `update-avail-${Date.now()}`,
                type: 'info',
                title: `Update Available (v${info.latest_version})`,
                message: 'Open Settings to download and install the latest release.',
              });
            }
          })
          .catch(() => {});
      }
    } catch (err: any) {
      console.error('[NetTrack] loadInitialData error:', err);
      if (retryCount < 2) {
        setTimeout(() => {
          loadInitialData(retryCount + 1);
        }, 600);
        return;
      }
      const errDetail =
        err?.message ||
        (typeof err === 'string' ? err : err ? JSON.stringify(err) : '') ||
        'Could not connect to native engine';
      setNotification({
        id: 'init-err',
        type: 'error',
        title: 'Telemetry Initialization',
        message: errDetail,
      });
    }
  }, [applyThemeClass, refreshAndroidPermissions]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Live auto-theme & Monet sync when OS theme/accent changes or window refocuses
  useEffect(() => {
    applyThemeClass(
      settings.theme,
      settings.monet_enabled ?? true,
      systemTheme,
      systemInfo?.platform
    );
  }, [settings.theme, settings.monet_enabled, systemTheme, systemInfo?.platform, applyThemeClass]);

  useEffect(() => {
    const onFocus = () => {
      if (systemInfo?.platform === 'android') {
        refreshAndroidPermissions();
      }
      refreshSystemTheme();
    };
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      refreshSystemTheme();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    mq?.addEventListener?.('change', onSchemeChange);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      mq?.removeEventListener?.('change', onSchemeChange);
    };
  }, [systemInfo, refreshAndroidPermissions, refreshSystemTheme]);

  // Poll permissions every 1.5s on Android while either permission is still missing
  useEffect(() => {
    if (systemInfo?.platform !== 'android') return;
    if (androidPermissions?.usageStats && androidPermissions?.notifications) return;
    const id = setInterval(() => {
      refreshAndroidPermissions();
    }, 1500);
    return () => clearInterval(id);
  }, [
    systemInfo?.platform,
    androidPermissions?.usageStats,
    androidPermissions?.notifications,
    refreshAndroidPermissions,
  ]);

  // Real-time 1-second self-scheduling polling (prevents overlapping/out-of-order requests
  // and pauses when the document is hidden, resuming immediately when visible again)
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let tickCount = 0;
    let consecutiveFailures = 0;
    let warnedStale = false;

    const scheduleNext = (delayMs = 1000) => {
      if (cancelled) return;
      if (timeoutId !== null) clearTimeout(timeoutId);
      timeoutId = setTimeout(pollOnce, delayMs);
    };

    const pollOnce = async () => {
      if (cancelled || inFlight) return;
      if (document.hidden) {
        scheduleNext(2000);
        return;
      }

      inFlight = true;
      try {
        const speed = await TauriClient.getRealtime();
        if (cancelled) return;
        if (consecutiveFailures > 0) {
          consecutiveFailures = 0;
          warnedStale = false;
        }
        setDashboard((prev) => (prev ? { ...prev, speed } : prev));
        setRxHistory((prev) => [...prev.slice(-20), speed.current_rx_bps]);
        setTxHistory((prev) => [...prev.slice(-20), speed.current_tx_bps]);

        tickCount += 1;

        if (tickCount % 10 === 0) {
          const alert = await TauriClient.checkQuotaAlert();
          if (cancelled) return;
          if (alert) {
            const title =
              alert.level === 'exceeded'
                ? 'Monthly Data Quota Exceeded'
                : 'Monthly Data Quota Warning';
            const body = `Used ${formatBytes(alert.used_bytes)} of ${formatBytes(alert.limit_bytes)} (${alert.percent.toFixed(1)}%)`;
            setNotification({
              id: `quota-${Date.now()}`,
              type: alert.level === 'exceeded' ? 'error' : 'info',
              title,
              message: body,
            });
            if (systemInfo?.platform === 'android') {
              await TauriClient.showAndroidQuotaNotification(title, body);
            } else {
              await TauriClient.sendOsNotification(title, body);
            }
          }
        }
      } catch (err) {
        if (cancelled) return;
        consecutiveFailures += 1;
        console.warn(`[NetTrack] Telemetry poll failure #${consecutiveFailures}:`, err);
        if (consecutiveFailures >= 5 && !warnedStale) {
          warnedStale = true;
          setNotification({
            id: `poll-stale-${Date.now()}`,
            type: 'error',
            title: 'Live Telemetry Interrupted',
            message: 'Unable to reach the native telemetry engine. Retrying automatically...',
          });
        }
      } finally {
        inFlight = false;
        scheduleNext(1000);
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !inFlight && !cancelled) {
        scheduleNext(50);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    scheduleNext(1000);

    return () => {
      cancelled = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [systemInfo]);

  const handleFilterChange = useCallback(async (nextFilter: DateRangeFilter) => {
    const requestId = ++filterRequestIdRef.current;
    try {
      const [updatedApps, summary] = await Promise.all([
        TauriClient.getApps(nextFilter),
        nextFilter === 'today'
          ? Promise.resolve(null)
          : TauriClient.getTelemetrySummary(nextFilter),
      ]);
      // Ignore stale responses if the user switched filters or refreshed while in flight
      if (requestId !== filterRequestIdRef.current) return;
      setFilter(nextFilter);
      setApps(updatedApps);
      setFilteredSummary(summary);
    } catch (err: any) {
      if (requestId !== filterRequestIdRef.current) return;
      // Keep the previous active filter intact so stale data is never shown under a wrong label
      setNotification({
        id: `filter-err-${Date.now()}`,
        type: 'error',
        title: 'Filter Error',
        message: err?.message || `Failed to load data for ${nextFilter}`,
      });
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    const requestId = ++filterRequestIdRef.current;
    const activeFilter = filter;
    setIsRefreshing(true);
    try {
      const [dash, appList, summary] = await Promise.all([
        TauriClient.refreshTelemetry(),
        TauriClient.getApps(activeFilter),
        activeFilter === 'today'
          ? Promise.resolve(null)
          : TauriClient.getTelemetrySummary(activeFilter),
      ]);
      if (requestId !== filterRequestIdRef.current) return;
      setDashboard(dash);
      setApps(appList);
      setFilteredSummary(summary);
      setNotification({
        id: `refresh-${Date.now()}`,
        type: 'success',
        title: 'Telemetry Refreshed',
        message: 'Metrics updated from native network driver',
      });
    } catch (err: any) {
      if (requestId !== filterRequestIdRef.current) return;
      setNotification({
        id: `refresh-err-${Date.now()}`,
        type: 'error',
        title: 'Refresh Error',
        message: err?.message || 'Failed to query telemetry',
      });
    } finally {
      if (requestId === filterRequestIdRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [filter]);

  const toggleTheme = useCallback(() => {
    const nextPref = theme === 'dark' ? 'light' : 'dark';
    setSettings((s) => {
      const updated = { ...s, theme: nextPref as 'dark' | 'light' };
      TauriClient.updateSettings(updated).catch(() => {});
      return updated;
    });
  }, [theme]);

  const handleCheckForUpdates = useCallback(async () => {
    setIsCheckingUpdate(true);
    try {
      const info = await checkGitHubReleaseUpdate(
        systemInfo?.app_version || '2.2.0',
        systemInfo?.platform || 'windows'
      );
      setUpdateInfo(info);
      setNotification({
        id: `upd-chk-${Date.now()}`,
        type: info.available ? 'info' : 'success',
        title: info.available
          ? `Update Available: v${info.latest_version}`
          : 'You Are Up to Date',
        message: info.available
          ? `Version v${info.latest_version} is ready to download and install.`
          : `NetTrack v${info.current_version} is the latest release.`,
      });
    } catch (err: any) {
      setNotification({
        id: `upd-err-${Date.now()}`,
        type: 'error',
        title: 'Update Check Failed',
        message: err?.message || 'Could not reach GitHub Releases',
      });
    } finally {
      setIsCheckingUpdate(false);
    }
  }, [systemInfo]);

  const handleInstallUpdate = useCallback(async () => {
    if (!updateInfo?.download_url || !updateInfo?.asset_name) {
      if (updateInfo?.release_url) {
        window.open(updateInfo.release_url, '_blank');
      }
      return;
    }
    setIsInstallingUpdate(true);
    try {
      const msg = await TauriClient.downloadAndInstallUpdate(
        updateInfo.download_url,
        updateInfo.asset_name
      );
      setNotification({
        id: `upd-inst-${Date.now()}`,
        type: 'success',
        title: 'Update Ready',
        message: msg,
      });
    } catch (err: any) {
      setNotification({
        id: `upd-inst-err-${Date.now()}`,
        type: 'error',
        title: 'Update Install Failed',
        message: err?.message || String(err) || 'Could not install update',
      });
    } finally {
      setIsInstallingUpdate(false);
    }
  }, [updateInfo]);

  const updateSettings = useCallback(
    (nextSettings: TelemetrySettings) => {
      setSettings(nextSettings);
      if (systemInfo?.platform === 'android') {
        TauriClient.setAndroidBootStart(nextSettings.start_at_boot);
      }
      TauriClient.updateSettings(nextSettings).catch((err: any) => {
        setNotification({
          id: `settings-err-${Date.now()}`,
          type: 'error',
          title: 'Settings Error',
          message: err?.message || 'Failed to save preferences',
        });
      });
    },
    [systemInfo]
  );

  const handleExport = useCallback(
    async (format: ExportFormat, customRange?: { start: string; end: string }) => {
      try {
        const result = await TauriClient.exportReport(
          format,
          filter,
          customRange?.start,
          customRange?.end
        );
        let displayPath = result.file_path;

        if (systemInfo?.platform === 'android') {
          const mime =
            format === 'csv'
              ? 'text/csv'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
          const publicPaths = await TauriClient.saveAndroidPublicFile(
            result.file_path,
            result.file_name,
            'Reports',
            mime
          );
          if (publicPaths) {
            displayPath = publicPaths;
          }
        }

        const history = await TauriClient.getExportHistory();
        setExportHistory(history);
        setNotification({
          id: `export-${Date.now()}`,
          type: 'success',
          title: 'Export Saved',
          message: `Saved to: ${displayPath}`,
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
    [filter, systemInfo]
  );

  const handleExportDatabase = useCallback(async () => {
    try {
      const backup = await TauriClient.exportDatabase();
      let displayPath = backup.file_path;

      if (systemInfo?.platform === 'android') {
        const publicPaths = await TauriClient.saveAndroidPublicFile(
          backup.file_path,
          backup.file_name,
          'Backups',
          'application/json'
        );
        if (publicPaths) {
          displayPath = publicPaths;
        }
      }

      const backups = await TauriClient.listDatabaseBackups();
      setDatabaseBackups(backups);
      setNotification({
        id: `db-export-${Date.now()}`,
        type: 'success',
        title: 'Database Exported',
        message: `Saved ${backup.days_count} days to: ${displayPath}`,
      });
    } catch (err: any) {
      setNotification({
        id: `db-export-err-${Date.now()}`,
        type: 'error',
        title: 'Database Export Failed',
        message: err?.message || 'Could not export database',
      });
    }
  }, [systemInfo]);

  const handleImportDatabase = useCallback(
    async (jsonContent: string) => {
      try {
        const imported = await TauriClient.importDatabase(jsonContent);
        await loadInitialData();
        setNotification({
          id: `db-import-${Date.now()}`,
          type: 'success',
          title: 'Database Imported',
          message: `Restored ${imported.days_count} days and ${imported.apps_count} app records`,
        });
      } catch (err: any) {
        setNotification({
          id: `db-import-err-${Date.now()}`,
          type: 'error',
          title: 'Database Import Failed',
          message: err?.message || 'Invalid backup file',
        });
      }
    },
    [loadInitialData]
  );

  const dismissNotification = useCallback(() => {
    setNotification(null);
  }, []);

  // Auto-dismiss notifications after a readable timeout
  useEffect(() => {
    if (!notification) return;
    const timeoutMs = notification.type === 'error' ? 6000 : 4000;
    const timer = setTimeout(() => {
      setNotification((curr) => (curr?.id === notification.id ? null : curr));
    }, timeoutMs);
    return () => clearTimeout(timer);
  }, [notification]);

  const dismissPermissionPrompt = useCallback(() => {
    setShowPermissionPrompt(false);
  }, []);

  const handleDeleteExport = useCallback(async (id: string, filePath: string) => {
    try {
      await TauriClient.deleteExportRecord(id, filePath);
      setExportHistory((prev) => prev.filter((item) => item.id !== id));
      setNotification({
        id: `del-${Date.now()}`,
        type: 'info',
        title: 'Report Deleted',
        message: 'Removed report from history and disk',
      });
    } catch (err: any) {
      setNotification({
        id: `del-err-${Date.now()}`,
        type: 'error',
        title: 'Delete Failed',
        message: err?.message || 'Could not delete report',
      });
    }
  }, []);

  const handleOpenFileLocation = useCallback(async (filePath: string) => {
    try {
      await TauriClient.openFileLocation(filePath);
    } catch (err: any) {
      setNotification({
        id: `open-err-${Date.now()}`,
        type: 'error',
        title: 'Could Not Open Folder',
        message: err?.message || String(err) || 'Report file or folder not found',
      });
    }
  }, []);

  const handleShareReport = useCallback(async (filePath: string, fileName: string) => {
    try {
      const statusMsg = await TauriClient.shareReport(filePath, fileName);
      if (statusMsg && systemInfo?.platform !== 'android') {
        setNotification({
          id: `share-${Date.now()}`,
          type: 'success',
          title: 'Ready to Share',
          message: statusMsg,
        });
      }
    } catch (err: any) {
      setNotification({
        id: `share-err-${Date.now()}`,
        type: 'error',
        title: 'Share Failed',
        message: err?.message || String(err) || 'Could not share report',
      });
    }
  }, [systemInfo]);

  return {
    dashboard,
    filteredSummary,
    apps,
    exportHistory,
    databaseBackups,
    storagePaths,
    androidPermissions,
    showPermissionPrompt,
    dismissPermissionPrompt,
    refreshAndroidPermissions,
    filter,
    selectedApp,
    setSelectedApp,
    notification,
    dismissNotification,
    theme,
    systemTheme,
    toggleTheme,
    systemInfo,
    updateInfo,
    isCheckingUpdate,
    isInstallingUpdate,
    handleCheckForUpdates,
    handleInstallUpdate,
    isRefreshing,
    rxHistory,
    txHistory,
    settings,
    updateSettings,
    handleFilterChange,
    handleRefresh,
    handleExport,
    handleDeleteExport,
    handleOpenFileLocation,
    handleShareReport,
    handleExportDatabase,
    handleImportDatabase,
  };
}
