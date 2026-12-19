import React from 'react';
import { Moon, Sun, Monitor, Palette, Download, RefreshCw, ShieldCheck, Activity } from 'lucide-react';
import { M3Card, M3ConnectedGroup, M3Switch } from './MaterialComponents';
import { TauriClient } from '../../services/tauri';
import type {
  TelemetrySettings,
  SystemInfo,
  SystemThemeInfo,
  AppUpdateInfo,
  ThemePreference,
  AndroidPermissionsStatus,
} from '../../types/telemetry';

export interface MaterialSettingsProps {
  settings: TelemetrySettings;
  onUpdateSettings: (settings: TelemetrySettings) => void;
  systemInfo: SystemInfo | null;
  systemTheme?: SystemThemeInfo | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  updateInfo?: AppUpdateInfo | null;
  isCheckingUpdate?: boolean;
  isInstallingUpdate?: boolean;
  onCheckForUpdates?: () => void;
  onInstallUpdate?: () => void;
  androidPermissions?: AndroidPermissionsStatus | null;
  onRefreshPermissions?: () => void;
}

export const MaterialSettings: React.FC<MaterialSettingsProps> = ({
  settings,
  onUpdateSettings,
  systemInfo,
  systemTheme,
  updateInfo,
  isCheckingUpdate,
  isInstallingUpdate,
  onCheckForUpdates,
  onInstallUpdate,
  androidPermissions,
  onRefreshPermissions,
}) => {
  const currentLimitMb = settings.monthly_data_limit_mb ?? 51200;
  const currentThreshold = settings.alert_threshold_percent ?? 85;

  return (
    <div className="space-y-4">
      {/* 0. Android Permissions & Background Service */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center gap-2">
          <Activity size={16} style={{ color: 'var(--m3-primary)' }} />
          <h3 className="text-sm font-bold">Android Permissions &amp; Background Monitor</h3>
        </div>

        <div
          className="p-3 rounded-[16px] flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--m3-surface-container)' }}
        >
          <div className="min-w-0">
            <div className="text-xs font-bold">App Usage Access</div>
            <div className="text-[11px] opacity-75">
              {androidPermissions?.usageStats
                ? 'Granted — tracking all installed apps'
                : 'Required to track other apps on Android 10+'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => TauriClient.requestAndroidUsageAccess()}
            className="px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 m3-pressable cursor-pointer"
            style={
              androidPermissions?.usageStats
                ? {
                    backgroundColor: 'var(--m3-surface-container-highest)',
                    color: 'var(--m3-success)',
                  }
                : {
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }
            }
          >
            {androidPermissions?.usageStats ? 'Granted' : 'Grant'}
          </button>
        </div>

        <div
          className="p-3 rounded-[16px] flex items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--m3-surface-container)' }}
        >
          <div className="min-w-0">
            <div className="text-xs font-bold">Notifications</div>
            <div className="text-[11px] opacity-75">
              {androidPermissions?.notifications
                ? 'Granted — background service & quota alerts enabled'
                : 'Needed for background monitoring & quota alerts'}
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await TauriClient.requestAndroidNotificationPermission();
              onRefreshPermissions?.();
            }}
            className="px-3 py-1.5 rounded-full text-xs font-semibold shrink-0 m3-pressable cursor-pointer"
            style={
              androidPermissions?.notifications
                ? {
                    backgroundColor: 'var(--m3-surface-container-highest)',
                    color: 'var(--m3-success)',
                  }
                : {
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }
            }
          >
            {androidPermissions?.notifications ? 'Granted' : 'Allow'}
          </button>
        </div>

        <M3Switch
          label="Background Monitoring Service"
          description="Keep tracking bandwidth when NetTrack is minimized"
          checked={androidPermissions?.backgroundService ?? true}
          onChange={async (checked) => {
            await TauriClient.setAndroidBackgroundService(checked);
            onRefreshPermissions?.();
          }}
        />
      </M3Card>

      {/* 1. Sampling Engine */}
      <M3Card tone="low" className="space-y-3">
        <div>
          <h3 className="text-sm font-bold">Telemetry Engine</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Background polling cadence
          </p>
        </div>

        <M3ConnectedGroup
          value={settings.polling_interval_secs.toString()}
          onChange={(val) =>
            onUpdateSettings({ ...settings, polling_interval_secs: parseInt(val, 10) })
          }
          options={[
            { value: '30', label: 'Fast (30s)' },
            { value: '60', label: 'Balanced (1m)' },
            { value: '300', label: 'Eco (5m)' },
          ]}
        />
      </M3Card>

      {/* 2. Monthly Data Quota */}
      <M3Card tone="low" className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Monthly Data Quota</h3>
            <span className="text-xs font-mono font-bold" style={{ color: 'var(--m3-primary)' }}>
              {Math.round(currentLimitMb / 1024)} GB
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Plan allowance &amp; alert threshold
          </p>
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <M3ConnectedGroup
            value={currentLimitMb.toString()}
            onChange={(val) =>
              onUpdateSettings({ ...settings, monthly_data_limit_mb: parseInt(val, 10) })
            }
            options={[
              { value: '10240', label: '10 GB' },
              { value: '25600', label: '25 GB' },
              { value: '51200', label: '50 GB' },
              { value: '102400', label: '100 GB' },
            ]}
          />
        </div>

        <div className="overflow-x-auto no-scrollbar">
          <M3ConnectedGroup
            value={currentThreshold.toString()}
            onChange={(val) =>
              onUpdateSettings({ ...settings, alert_threshold_percent: parseInt(val, 10) })
            }
            options={[
              { value: '75', label: '75% Alert' },
              { value: '85', label: '85% Alert' },
              { value: '90', label: '90% Alert' },
            ]}
          />
        </div>
      </M3Card>

      {/* 3. Appearance & Monet */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Material You &amp; Theme</h3>
          {systemTheme?.accent_color && (
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ backgroundColor: systemTheme.accent_color }}
              title={`System Monet Seed: ${systemTheme.accent_color}`}
            />
          )}
        </div>
        <M3ConnectedGroup
          value={settings.theme}
          onChange={(val) =>
            onUpdateSettings({ ...settings, theme: val as ThemePreference })
          }
          options={[
            { value: 'system', label: 'Auto', icon: <Monitor size={13} /> },
            { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
            { value: 'light', label: 'Light', icon: <Sun size={13} /> },
          ]}
        />
        <M3Switch
          label="Monet Dynamic Colors"
          description={
            systemTheme?.supports_monet
              ? 'Adapt Material 3 palette to your Android wallpaper'
              : 'Dynamic system color tinting (Android 12+)'
          }
          checked={settings.monet_enabled ?? true}
          onChange={(checked) => onUpdateSettings({ ...settings, monet_enabled: checked })}
        />
        <M3Switch
          label="Start Telemetry on Boot"
          description="Automatically track usage after device restart"
          checked={settings.start_at_boot}
          onChange={(checked) => onUpdateSettings({ ...settings, start_at_boot: checked })}
        />
      </M3Card>

      {/* 4. App Updates */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette size={15} style={{ color: 'var(--m3-primary)' }} />
            <h3 className="text-sm font-bold">App Updates</h3>
          </div>
          <span className="text-xs font-mono opacity-80">
            v{systemInfo?.app_version || '1.0.0'}
          </span>
        </div>
        <p className="text-xs" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {updateInfo?.available
            ? `New version v${updateInfo.latest_version} available (${updateInfo.asset_name || 'APK'})`
            : 'Check GitHub Releases for newer NetTrack APK builds'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCheckForUpdates}
            disabled={isCheckingUpdate || isInstallingUpdate}
            className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 m3-pressable cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-surface-container-high)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <RefreshCw size={13} className={isCheckingUpdate ? 'animate-spin' : ''} />
            <span>{isCheckingUpdate ? 'Checking...' : 'Check Updates'}</span>
          </button>
          {updateInfo?.available && (
            <button
              type="button"
              onClick={onInstallUpdate}
              disabled={isInstallingUpdate}
              className="px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 m3-pressable cursor-pointer"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              <Download size={13} />
              <span>{isInstallingUpdate ? 'Downloading...' : 'Download & Install'}</span>
            </button>
          )}
        </div>
      </M3Card>

      {/* 5. Diagnostics */}
      <M3Card tone="low" className="space-y-2 text-xs">
        <h3 className="text-sm font-bold mb-1">System Diagnostics</h3>
        <div className="flex justify-between py-1.5 border-b border-[var(--m3-outline-variant)]/40">
          <span style={{ color: 'var(--m3-on-surface-variant)' }}>Backend</span>
          <span className="font-semibold">{systemInfo?.engine_backend || 'Android TrafficStats'}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-[var(--m3-outline-variant)]/40">
          <span style={{ color: 'var(--m3-on-surface-variant)' }}>Architecture</span>
          <span className="font-semibold">
            {systemInfo?.platform.toUpperCase() || 'ANDROID'} • {systemInfo?.arch || 'aarch64'}
          </span>
        </div>
        <div className="flex justify-between py-1.5 items-center">
          <span className="flex items-center gap-1.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            <ShieldCheck size={14} style={{ color: 'var(--m3-success)' }} />
            Privacy
          </span>
          <span className="font-bold" style={{ color: 'var(--m3-success)' }}>
            100% Local (0 Cloud)
          </span>
        </div>
      </M3Card>
    </div>
  );
};
