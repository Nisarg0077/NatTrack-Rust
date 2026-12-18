import { useState, useEffect } from 'react';
import { useTelemetry, type NavTab } from '../hooks/useTelemetry';
import { usePlatform } from '../hooks/usePlatform';

// Windows WinUI 3 UI
import { WinUIShell } from '../ui/windows/WinUIShell';
import { WinUIDashboard } from '../ui/windows/WinUIDashboard';
import { WinUIApps } from '../ui/windows/WinUIApps';
import { WinUIAnalytics } from '../ui/windows/WinUIAnalytics';
import { WinUIExport } from '../ui/windows/WinUIExport';
import { WinUISettings } from '../ui/windows/WinUISettings';
import { WinUIAppDetailDialog } from '../ui/windows/WinUIAppDetailDialog';

// Android Material 3 Expressive UI
import { MaterialExpressiveShell } from '../ui/android/MaterialExpressiveShell';
import { MaterialDashboard } from '../ui/android/MaterialDashboard';
import { MaterialApps } from '../ui/android/MaterialApps';
import { MaterialAnalytics } from '../ui/android/MaterialAnalytics';
import { MaterialExport } from '../ui/android/MaterialExport';
import { MaterialSettings } from '../ui/android/MaterialSettings';
import { MaterialAppDetailSheet } from '../ui/android/MaterialAppDetailSheet';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  const telemetry = useTelemetry();
  const uiTarget = usePlatform(telemetry.systemInfo);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('ui-windows', 'ui-android');
    root.classList.add(uiTarget === 'android' ? 'ui-android' : 'ui-windows');
  }, [uiTarget]);

  const getTabTitle = () => {
    switch (currentTab) {
      case 'overview':
        return 'Network Overview';
      case 'apps':
        return 'Applications';
      case 'analytics':
        return 'Analytics & Trends';
      case 'export':
        return 'Export Reports';
      case 'settings':
        return 'Settings';
    }
  };

  if (uiTarget === 'android') {
    return (
      <>
        <MaterialExpressiveShell
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          title={getTabTitle()}
          currentDownloadBps={telemetry.dashboard?.speed.current_rx_bps}
          selectedRange={telemetry.filter}
          onSelectRange={telemetry.handleFilterChange}
          onRefresh={telemetry.handleRefresh}
          isRefreshing={telemetry.isRefreshing}
          theme={telemetry.theme}
          onToggleTheme={telemetry.toggleTheme}
          notification={telemetry.notification}
          onDismissNotification={telemetry.dismissNotification}
        >
          {currentTab === 'overview' && (
            <MaterialDashboard
              data={telemetry.dashboard}
              onSelectApp={telemetry.setSelectedApp}
              onViewAllApps={() => setCurrentTab('apps')}
              monthlyLimitMb={telemetry.settings.monthly_data_limit_mb}
              alertThresholdPercent={telemetry.settings.alert_threshold_percent}
            />
          )}
          {currentTab === 'apps' && (
            <MaterialApps apps={telemetry.apps} onSelectApp={telemetry.setSelectedApp} />
          )}
          {currentTab === 'analytics' && <MaterialAnalytics data={telemetry.dashboard} />}
          {currentTab === 'export' && (
            <MaterialExport
              history={telemetry.exportHistory}
              onExport={telemetry.handleExport}
              filter={telemetry.filter}
            />
          )}
          {currentTab === 'settings' && (
            <MaterialSettings
              settings={telemetry.settings}
              onUpdateSettings={telemetry.updateSettings}
              systemInfo={telemetry.systemInfo}
              theme={telemetry.theme}
              onToggleTheme={telemetry.toggleTheme}
            />
          )}
        </MaterialExpressiveShell>

        <MaterialAppDetailSheet
          app={telemetry.selectedApp}
          onClose={() => telemetry.setSelectedApp(null)}
        />
      </>
    );
  }

  return (
    <>
      <WinUIShell
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        title={getTabTitle()}
        activeInterface={telemetry.dashboard?.active_interface}
        appVersion={telemetry.systemInfo?.app_version}
        selectedRange={telemetry.filter}
        onSelectRange={telemetry.handleFilterChange}
        onRefresh={telemetry.handleRefresh}
        isRefreshing={telemetry.isRefreshing}
        theme={telemetry.theme}
        onToggleTheme={telemetry.toggleTheme}
        notification={telemetry.notification}
        onDismissNotification={telemetry.dismissNotification}
      >
        {currentTab === 'overview' && (
          <WinUIDashboard
            data={telemetry.dashboard}
            filter={telemetry.filter}
            onSelectApp={telemetry.setSelectedApp}
            onViewAllApps={() => setCurrentTab('apps')}
            monthlyLimitMb={telemetry.settings.monthly_data_limit_mb}
            alertThresholdPercent={telemetry.settings.alert_threshold_percent}
          />
        )}
        {currentTab === 'apps' && (
          <WinUIApps apps={telemetry.apps} onSelectApp={telemetry.setSelectedApp} />
        )}
        {currentTab === 'analytics' && <WinUIAnalytics data={telemetry.dashboard} />}
        {currentTab === 'export' && (
          <WinUIExport
            history={telemetry.exportHistory}
            onExport={telemetry.handleExport}
            filter={telemetry.filter}
          />
        )}
        {currentTab === 'settings' && (
          <WinUISettings
            settings={telemetry.settings}
            onUpdateSettings={telemetry.updateSettings}
            systemInfo={telemetry.systemInfo}
            theme={telemetry.theme}
            onToggleTheme={telemetry.toggleTheme}
          />
        )}
      </WinUIShell>

      <WinUIAppDetailDialog
        app={telemetry.selectedApp}
        onClose={() => telemetry.setSelectedApp(null)}
      />
    </>
  );
}
