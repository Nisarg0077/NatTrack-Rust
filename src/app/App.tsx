import { useState, useEffect, useCallback } from 'react';
import { TauriClient } from '../services/tauri';
import { DesktopSidebar } from '../components/navigation/DesktopSidebar';
import { DesktopToolbar } from '../components/navigation/DesktopToolbar';
import { MobileCapsuleNav, type NavTab } from '../components/navigation/MobileCapsuleNav';
import { DashboardView } from '../features/dashboard/DashboardView';
import { AppsView } from '../features/apps/AppsView';
import { AppDetailModal } from '../features/apps/AppDetailModal';
import { AnalyticsView } from '../features/analytics/AnalyticsView';
import { ExportView } from '../features/export/ExportView';
import { SettingsView } from '../features/settings/SettingsView';
import { GlassToast, type ToastMessage } from '../components/glass';
import { ProductionBackground } from '../components/common/ProductionBackground';
import type {
  DashboardPayload,
  AppUsage,
  ExportRecord,
  DateRangeFilter,
  ExportFormat,
  TelemetrySettings,
  SystemInfo,
} from '../types/telemetry';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [apps, setApps] = useState<AppUsage[]>([]);
  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [filter, setFilter] = useState<DateRangeFilter>('today');
  const [selectedApp, setSelectedApp] = useState<AppUsage | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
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

  // Load initial telemetry & system configuration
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
      if (userSettings.theme === 'light') {
        setTheme('light');
        document.documentElement.className = 'theme-light';
      }
    } catch (err: any) {
      setToast({
        id: 'init-err',
        type: 'error',
        title: 'Telemetry Initialization',
        message: err?.message || 'Could not connect to native engine',
      });
    }
  }, [filter]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Real-time 1-second speedometer loop
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const speed = await TauriClient.getRealtime();
        setDashboard((prev) => (prev ? { ...prev, speed } : prev));
        setRxHistory((prev) => [...prev.slice(-20), speed.current_rx_bps]);
        setTxHistory((prev) => [...prev.slice(-20), speed.current_tx_bps]);
      } catch {
        // Silently skip transient polling drops
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Filter change handler
  const handleFilterChange = async (nextFilter: DateRangeFilter) => {
    setFilter(nextFilter);
    try {
      const updatedApps = await TauriClient.getApps(nextFilter);
      setApps(updatedApps);
    } catch (err: any) {
      setToast({
        id: 'filter-err',
        type: 'error',
        title: 'Filter Error',
        message: err?.message || 'Failed to update filter',
      });
    }
  };

  // Immediate manual refresh
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const refreshed = await TauriClient.refreshTelemetry();
      setDashboard(refreshed);
      const updatedApps = await TauriClient.getApps(filter);
      setApps(updatedApps);
      setToast({
        id: 'refresh-ok',
        type: 'success',
        title: 'Telemetry Synchronized',
        message: 'Loaded latest hardware counters',
        duration: 2500,
      });
    } catch (err: any) {
      setToast({
        id: 'refresh-err',
        type: 'error',
        title: 'Refresh Error',
        message: err?.message || 'Failed to refresh telemetry',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Theme toggle
  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.className = next === 'dark' ? 'theme-dark' : 'theme-light';
    TauriClient.updateSettings({ ...settings, theme: next });
  };

  // Export report
  const handleExport = async (format: ExportFormat, exportFilter: DateRangeFilter) => {
    try {
      const record = await TauriClient.exportReport(format, exportFilter);
      setExportHistory((prev) => [record, ...prev]);
      setToast({
        id: 'export-ok',
        type: 'success',
        title: 'Export Generated',
        message: `Saved ${record.file_name} (${(record.size_bytes / 1024).toFixed(1)} KB)`,
        duration: 4500,
      });
    } catch (err: any) {
      setToast({
        id: 'export-err',
        type: 'error',
        title: 'Export Failed',
        message: err?.message || 'Could not write export file',
      });
    }
  };

  // View title helper
  const getTabTitle = () => {
    switch (currentTab) {
      case 'overview':
        return 'Network Overview';
      case 'apps':
        return 'Application Bandwidth';
      case 'analytics':
        return 'Analytics & Distribution';
      case 'export':
        return 'Export Telemetry';
      case 'settings':
        return 'Preferences & Engine';
    }
  };

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-bg-base text-text-primary select-none">
      {/* 0. Apple Studio Dark Ambient Lighting */}
      <ProductionBackground />

      {/* 1. Desktop macOS Tahoe Sidebar (Hidden on Mobile) */}
      <DesktopSidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        activeInterface={dashboard?.active_interface}
        appVersion={systemInfo?.app_version}
      />

      {/* 2. Main Body Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Desktop Frosted Toolbar (Top) */}
        <DesktopToolbar
          title={getTabTitle()}
          subtitle={dashboard ? `Updated ${new Date(dashboard.last_updated_millis).toLocaleTimeString()}` : 'Connecting...'}
          filter={filter}
          onFilterChange={handleFilterChange}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSearchClick={() => setCurrentTab('apps')}
        />

        {/* Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto px-4 md:px-8 pt-4 sm:pt-6 pb-32 md:pb-6">
          <div className="max-w-6xl mx-auto">
            {currentTab === 'overview' && (
              <DashboardView
                data={dashboard}
                onSelectApp={setSelectedApp}
                onViewAllApps={() => setCurrentTab('apps')}
                filter={filter}
                onFilterChange={handleFilterChange}
                rxHistory={rxHistory}
                txHistory={txHistory}
              />
            )}
            {currentTab === 'apps' && <AppsView apps={apps} onSelectApp={setSelectedApp} />}
            {currentTab === 'analytics' && <AnalyticsView data={dashboard} />}
            {currentTab === 'export' && (
              <ExportView history={exportHistory} onExport={handleExport} filter={filter} />
            )}
            {currentTab === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={(s) => {
                  setSettings(s);
                  TauriClient.updateSettings(s);
                }}
                systemInfo={systemInfo}
                theme={theme}
                onToggleTheme={toggleTheme}
              />
            )}
          </div>
        </main>

        {/* 3. Mobile Floating Capsule Navigation (Android/iOS 26 Style from ref_android.png) */}
        <MobileCapsuleNav
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          onSearchClick={() => setCurrentTab('apps')}
          currentDownloadBps={dashboard?.speed.current_rx_bps}
        />
      </div>

      {/* 4. App Detail Modal */}
      <AppDetailModal app={selectedApp} onClose={() => setSelectedApp(null)} />

      {/* 5. Centered Liquid Glass Toast Notifications */}
      <GlassToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
