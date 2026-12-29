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
import { MaterialPermissionModal } from '../ui/android/MaterialPermissionModal';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('overview');
  const telemetry = useTelemetry();
  const uiTarget = usePlatform(telemetry.systemInfo);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('ui-windows', 'ui-android');
    root.classList.add(uiTarget === 'android' ? 'ui-android' : 'ui-windows');
  }, [uiTarget]);

  // Desktop keyboard shortcuts: Esc (close dialog), Ctrl+R (refresh), Ctrl+1..5 (tabs)
  useEffect(() => {
    if (uiTarget !== 'windows') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && telemetry.selectedApp) {
        telemetry.setSelectedApp(null);
        return;
      }
      if (!e.ctrlKey && !e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        telemetry.handleRefresh();
        return;
      }
      const tabMap: Record<string, NavTab> = {
        '1': 'overview',
        '2': 'apps',
        '3': 'analytics',
        '4': 'export',
        '5': 'settings',
      };
      if (tabMap[key]) {
        e.preventDefault();
        setCurrentTab(tabMap[key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [uiTarget, telemetry.selectedApp, telemetry.setSelectedApp, telemetry.handleRefresh]);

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
          metadata={telemetry.dashboard?.metadata}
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
              filteredSummary={telemetry.filteredSummary}
              apps={telemetry.apps}
              filter={telemetry.filter}
              rxHistory={telemetry.rxHistory}
              txHistory={telemetry.txHistory}
              onSelectApp={telemetry.setSelectedApp}
              onViewAllApps={() => setCurrentTab('apps')}
              monthlyLimitMb={telemetry.settings.monthly_data_limit_mb}
              alertThresholdPercent={telemetry.settings.alert_threshold_percent}
              androidPermissions={telemetry.androidPermissions}
            />
          )}
          {currentTab === 'apps' && (
            <MaterialApps apps={telemetry.apps} onSelectApp={telemetry.setSelectedApp} />
          )}
          {currentTab === 'analytics' && (
            <MaterialAnalytics
              data={telemetry.dashboard}
              filteredSummary={telemetry.filteredSummary}
              apps={telemetry.apps}
              filter={telemetry.filter}
              onSelectApp={telemetry.setSelectedApp}
            />
          )}
          {currentTab === 'export' && (
            <MaterialExport
              history={telemetry.exportHistory}
              backups={telemetry.databaseBackups}
              onExport={telemetry.handleExport}
              onDeleteExport={telemetry.handleDeleteExport}
              onOpenFileLocation={telemetry.handleOpenFileLocation}
              onShareReport={telemetry.handleShareReport}
              onExportDatabase={telemetry.handleExportDatabase}
              onImportDatabase={telemetry.handleImportDatabase}
              filter={telemetry.filter}
            />
          )}
          {currentTab === 'settings' && (
            <MaterialSettings
              settings={telemetry.settings}
              onUpdateSettings={telemetry.updateSettings}
              systemInfo={telemetry.systemInfo}
              systemTheme={telemetry.systemTheme}
              theme={telemetry.theme}
              onToggleTheme={telemetry.toggleTheme}
              updateInfo={telemetry.updateInfo}
              isCheckingUpdate={telemetry.isCheckingUpdate}
              isInstallingUpdate={telemetry.isInstallingUpdate}
              onCheckForUpdates={telemetry.handleCheckForUpdates}
              onInstallUpdate={telemetry.handleInstallUpdate}
              androidPermissions={telemetry.androidPermissions}
              onRefreshPermissions={telemetry.refreshAndroidPermissions}
            />
          )}
        </MaterialExpressiveShell>

        <MaterialAppDetailSheet
          app={telemetry.selectedApp}
          onClose={() => telemetry.setSelectedApp(null)}
        />

        <MaterialPermissionModal
          isOpen={telemetry.showPermissionPrompt}
          permissions={telemetry.androidPermissions}
          onRefresh={telemetry.refreshAndroidPermissions}
          onDismiss={telemetry.dismissPermissionPrompt}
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
        metadata={telemetry.dashboard?.metadata}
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
            filteredSummary={telemetry.filteredSummary}
            apps={telemetry.apps}
            filter={telemetry.filter}
            rxHistory={telemetry.rxHistory}
            txHistory={telemetry.txHistory}
            onSelectApp={telemetry.setSelectedApp}
            onViewAllApps={() => setCurrentTab('apps')}
            monthlyLimitMb={telemetry.settings.monthly_data_limit_mb}
            alertThresholdPercent={telemetry.settings.alert_threshold_percent}
          />
        )}
        {currentTab === 'apps' && (
          <WinUIApps
            apps={telemetry.apps}
            metadata={telemetry.dashboard?.metadata}
            onSelectApp={telemetry.setSelectedApp}
          />
        )}
        {currentTab === 'analytics' && (
          <WinUIAnalytics
            data={telemetry.dashboard}
            filteredSummary={telemetry.filteredSummary}
            apps={telemetry.apps}
            filter={telemetry.filter}
            onSelectApp={telemetry.setSelectedApp}
          />
        )}
        {currentTab === 'export' && (
          <WinUIExport
            history={telemetry.exportHistory}
            backups={telemetry.databaseBackups}
            storagePaths={telemetry.storagePaths}
            onExport={telemetry.handleExport}
            onDeleteExport={telemetry.handleDeleteExport}
            onOpenFileLocation={telemetry.handleOpenFileLocation}
            onShareReport={telemetry.handleShareReport}
            onExportDatabase={telemetry.handleExportDatabase}
            onImportDatabase={telemetry.handleImportDatabase}
            filter={telemetry.filter}
          />
        )}
        {currentTab === 'settings' && (
          <WinUISettings
            settings={telemetry.settings}
            onUpdateSettings={telemetry.updateSettings}
            systemInfo={telemetry.systemInfo}
            systemTheme={telemetry.systemTheme}
            theme={telemetry.theme}
            onToggleTheme={telemetry.toggleTheme}
            updateInfo={telemetry.updateInfo}
            isCheckingUpdate={telemetry.isCheckingUpdate}
            isInstallingUpdate={telemetry.isInstallingUpdate}
            onCheckForUpdates={telemetry.handleCheckForUpdates}
            onInstallUpdate={telemetry.handleInstallUpdate}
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
