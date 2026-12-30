import React, { useState, useEffect } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Download,
  RefreshCw,
  ShieldCheck,
  Activity,
  Gauge,
  Database,
  Bell,
  BatteryCharging,
  Palette,
  Info,
  Sparkles,
} from 'lucide-react';
import { M3Card, M3ConnectedGroup, M3Switch } from './MaterialComponents';
import { ChangelogModal } from '../../components/common/ChangelogModal';
import { TauriClient } from '../../services/tauri';
import type {
  TelemetrySettings,
  SystemInfo,
  DiagnosticsInfo,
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

const SectionLabel: React.FC<{ icon: React.ReactNode; title: string }> = ({ icon, title }) => (
  <div
    className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider"
    style={{ color: 'var(--m3-primary)' }}
  >
    {icon}
    <span>{title}</span>
  </div>
);

interface StatusRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  granted: boolean;
  grantedLabel: string;
  actionLabel: string;
  onAction: () => void;
}

const StatusRow: React.FC<StatusRowProps> = ({
  icon,
  title,
  subtitle,
  granted,
  grantedLabel,
  actionLabel,
  onAction,
}) => (
  <div className="flex items-center justify-between gap-3 py-2.5">
    <div className="flex items-center gap-3 min-w-0">
      <div
        className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
        style={{
          backgroundColor: granted
            ? 'var(--m3-surface-container-high)'
            : 'var(--m3-primary-container)',
          color: granted ? 'var(--m3-success)' : 'var(--m3-on-primary-container)',
        }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-bold truncate">{title}</div>
        <div className="text-[11px] opacity-75 truncate">{subtitle}</div>
      </div>
    </div>
    <button
      type="button"
      onClick={onAction}
      className="px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 m3-pressable cursor-pointer"
      style={
        granted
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
      {granted ? grantedLabel : actionLabel}
    </button>
  </div>
);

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

  const limitPresets = [0, 10240, 51200, 102400];
  const thresholdPresets = [0, 75, 85, 90];
  const isCustomLimit = !limitPresets.includes(currentLimitMb);
  const isCustomThreshold = !thresholdPresets.includes(currentThreshold);

  const [showCustomLimit, setShowCustomLimit] = useState(isCustomLimit);
  const [customLimitGb, setCustomLimitGb] = useState(
    currentLimitMb > 0 ? String(Number((currentLimitMb / 1024).toFixed(2))) : '150'
  );
  const [showCustomThreshold, setShowCustomThreshold] = useState(isCustomThreshold);
  const [customThresholdInput, setCustomThresholdInput] = useState(
    currentThreshold > 0 ? String(currentThreshold) : '80'
  );
  const [diagnostics, setDiagnostics] = useState<DiagnosticsInfo | null>(null);
  const [showChangelog, setShowChangelog] = useState(false);

  useEffect(() => {
    TauriClient.getDiagnostics().then(setDiagnostics).catch(() => {});
  }, []);

  useEffect(() => {
    if (isCustomLimit) {
      setShowCustomLimit(true);
      setCustomLimitGb(String(Number((currentLimitMb / 1024).toFixed(2))));
    }
  }, [currentLimitMb, isCustomLimit]);

  useEffect(() => {
    if (isCustomThreshold) {
      setShowCustomThreshold(true);
      setCustomThresholdInput(String(currentThreshold));
    }
  }, [currentThreshold, isCustomThreshold]);

  const formatQuotaBadge = (mb: number) => {
    if (mb <= 0) return 'No Limit';
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  };

  const applyCustomLimit = () => {
    const parsed = parseFloat(customLimitGb);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onUpdateSettings({ ...settings, monthly_data_limit_mb: Math.round(parsed * 1024) });
  };

  const applyCustomThreshold = () => {
    const parsed = parseInt(customThresholdInput, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) return;
    onUpdateSettings({ ...settings, alert_threshold_percent: parsed });
  };

  return (
    <div className="space-y-5 pb-4">
      {/* 1. Permissions & Background */}
      <section className="space-y-2">
        <SectionLabel icon={<ShieldCheck size={13} />} title="Permissions & Background" />
        <M3Card
          tone="low"
          className="py-2 [&>*+*]:border-t [&>*+*]:border-[color:color-mix(in_srgb,var(--m3-outline-variant)_35%,transparent)]"
        >
          <StatusRow
            icon={<Activity size={16} />}
            title="App Usage Access"
            subtitle={
              androidPermissions?.usageStats
                ? 'Tracking per-app data & foreground time'
                : 'Required to track other apps'
            }
            granted={Boolean(androidPermissions?.usageStats)}
            grantedLabel="Granted"
            actionLabel="Grant"
            onAction={() => TauriClient.requestAndroidUsageAccess()}
          />
          <StatusRow
            icon={<Bell size={16} />}
            title="Notifications"
            subtitle={
              androidPermissions?.notifications
                ? 'Live speed panel & quota alerts active'
                : 'Required for live speed & alerts'
            }
            granted={Boolean(androidPermissions?.notifications)}
            grantedLabel="Granted"
            actionLabel="Allow"
            onAction={async () => {
              await TauriClient.requestAndroidNotificationPermission();
              onRefreshPermissions?.();
            }}
          />
          <StatusRow
            icon={<BatteryCharging size={16} />}
            title="Unrestricted Battery"
            subtitle={
              androidPermissions?.batteryUnrestricted
                ? 'Survives swiping away from Recents'
                : 'Prevents OS from stopping monitor'
            }
            granted={Boolean(androidPermissions?.batteryUnrestricted)}
            grantedLabel="Allowed"
            actionLabel="Allow"
            onAction={async () => {
              await TauriClient.requestAndroidBatteryOptimization();
              onRefreshPermissions?.();
            }}
          />
          <div className="pt-2.5 space-y-2">
            <M3Switch
              label="Background Monitoring"
              description="Keep tracking in an isolated monitor service"
              checked={androidPermissions?.backgroundService ?? true}
              onChange={async (checked) => {
                await TauriClient.setAndroidBackgroundService(checked);
                onRefreshPermissions?.();
              }}
            />
            <M3Switch
              label="Start on Boot"
              description="Auto-resume monitoring after device restart"
              checked={settings.start_at_boot}
              onChange={(checked) => onUpdateSettings({ ...settings, start_at_boot: checked })}
            />
          </div>
        </M3Card>
      </section>

      {/* 2. Data Quota & Alerts */}
      <section className="space-y-2">
        <SectionLabel icon={<Database size={13} />} title="Data Quota & Alerts" />
        <M3Card tone="low" className="space-y-4">
          {/* Monthly Allowance */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold">Monthly Allowance</div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  Set a cap, choose No Limit, or enter custom GB
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold shrink-0"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                  color: 'var(--m3-on-primary-container)',
                }}
              >
                {formatQuotaBadge(currentLimitMb)}
              </span>
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <M3ConnectedGroup
                value={showCustomLimit ? 'custom' : currentLimitMb.toString()}
                onChange={(val) => {
                  if (val === 'custom') {
                    setShowCustomLimit(true);
                    return;
                  }
                  setShowCustomLimit(false);
                  onUpdateSettings({ ...settings, monthly_data_limit_mb: parseInt(val, 10) });
                }}
                options={[
                  { value: '0', label: 'No Limit' },
                  { value: '10240', label: '10 GB' },
                  { value: '51200', label: '50 GB' },
                  { value: '102400', label: '100 GB' },
                  { value: 'custom', label: 'Custom' },
                ]}
              />
            </div>

            {showCustomLimit && (
              <div
                className="flex items-center gap-2 p-2.5 rounded-2xl"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={customLimitGb}
                  onChange={(e) => setCustomLimitGb(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomLimit();
                  }}
                  placeholder="Enter GB"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs font-mono outline-none"
                  style={{
                    backgroundColor: 'var(--m3-surface-container-highest)',
                    color: 'var(--m3-on-surface)',
                  }}
                />
                <span className="text-xs font-semibold opacity-75">GB</span>
                <button
                  type="button"
                  onClick={applyCustomLimit}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold m3-pressable cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }}
                >
                  Apply
                </button>
              </div>
            )}
          </div>

          <div
            className="border-t pt-4 space-y-2.5"
            style={{ borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)' }}
          >
            {/* Warning Alert Threshold */}
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold">Alert Threshold</div>
                <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  {currentLimitMb <= 0
                    ? 'Disabled while allowance is No Limit'
                    : currentThreshold <= 0
                      ? 'Warning notifications are turned off'
                      : `Notify when usage reaches ${currentThreshold}%`}
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold shrink-0"
                style={{
                  backgroundColor: 'var(--m3-secondary-container)',
                  color: 'var(--m3-on-secondary-container)',
                }}
              >
                {currentThreshold <= 0 ? 'Off' : `${currentThreshold}%`}
              </span>
            </div>

            <div className="overflow-x-auto no-scrollbar">
              <M3ConnectedGroup
                value={showCustomThreshold ? 'custom' : currentThreshold.toString()}
                onChange={(val) => {
                  if (val === 'custom') {
                    setShowCustomThreshold(true);
                    return;
                  }
                  setShowCustomThreshold(false);
                  onUpdateSettings({ ...settings, alert_threshold_percent: parseInt(val, 10) });
                }}
                options={[
                  { value: '0', label: 'Off' },
                  { value: '75', label: '75%' },
                  { value: '85', label: '85%' },
                  { value: '90', label: '90%' },
                  { value: 'custom', label: 'Custom' },
                ]}
              />
            </div>

            {showCustomThreshold && (
              <div
                className="flex items-center gap-2 p-2.5 rounded-2xl"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  value={customThresholdInput}
                  onChange={(e) => setCustomThresholdInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomThreshold();
                  }}
                  placeholder="1-100"
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs font-mono outline-none"
                  style={{
                    backgroundColor: 'var(--m3-surface-container-highest)',
                    color: 'var(--m3-on-surface)',
                  }}
                />
                <span className="text-xs font-semibold opacity-75">%</span>
                <button
                  type="button"
                  onClick={applyCustomThreshold}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold m3-pressable cursor-pointer"
                  style={{
                    backgroundColor: 'var(--m3-primary)',
                    color: 'var(--m3-on-primary)',
                  }}
                >
                  Apply
                </button>
              </div>
            )}
          </div>
        </M3Card>
      </section>

      {/* 3. Monitoring & Sampling */}
      <section className="space-y-2">
        <SectionLabel icon={<Gauge size={13} />} title="Monitoring & Sampling" />
        <M3Card tone="low" className="space-y-3">
          <div>
            <div className="text-xs font-bold">Sampling Cadence</div>
            <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              Balance live update responsiveness vs battery usage
            </div>
          </div>
          <div className="overflow-x-auto no-scrollbar">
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
          </div>
        </M3Card>
      </section>

      {/* 4. Appearance & Theme */}
      <section className="space-y-2">
        <SectionLabel icon={<Palette size={13} />} title="Appearance & Theme" />
        <M3Card tone="low" className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold">Theme Mode</div>
              <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                Follow Android system theme or choose manually
              </div>
            </div>
            {systemTheme?.accent_color && (
              <span
                className="w-4 h-4 rounded-full border border-[var(--m3-outline)] shrink-0"
                style={{ backgroundColor: systemTheme.accent_color }}
                title={`Monet Seed: ${systemTheme.accent_color}`}
              />
            )}
          </div>
          <M3ConnectedGroup
            value={settings.theme}
            onChange={(val) => onUpdateSettings({ ...settings, theme: val as ThemePreference })}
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
                ? 'Adapt Material 3 palette to your wallpaper'
                : 'Dynamic system color tinting (Android 12+)'
            }
            checked={settings.monet_enabled ?? true}
            onChange={(checked) => onUpdateSettings({ ...settings, monet_enabled: checked })}
          />
        </M3Card>
      </section>

      {/* 5. Updates & About */}
      <section className="space-y-2">
        <SectionLabel icon={<Info size={13} />} title="Updates & About" />
        <M3Card tone="low" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold">
                {updateInfo?.available
                  ? `Update Available: v${updateInfo.latest_version}`
                  : `NetTrack v${systemInfo?.app_version || '2.1.0'}`}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {updateInfo?.available
                  ? `${updateInfo.asset_name || 'APK'} ready from GitHub Releases`
                  : 'Check GitHub Releases for newer builds'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowChangelog(true)}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 m3-pressable cursor-pointer"
                style={{
                  backgroundColor: 'var(--m3-secondary-container)',
                  color: 'var(--m3-on-secondary-container)',
                }}
              >
                <Sparkles size={12} />
                <span>What&apos;s New</span>
              </button>
              <button
                type="button"
                onClick={onCheckForUpdates}
                disabled={isCheckingUpdate || isInstallingUpdate}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 m3-pressable cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                style={{
                  backgroundColor: 'var(--m3-surface-container-high)',
                  color: 'var(--m3-on-surface)',
                }}
              >
                <RefreshCw size={12} className={isCheckingUpdate ? 'animate-spin' : ''} />
                <span>{isCheckingUpdate ? 'Checking' : 'Check'}</span>
              </button>
            </div>
          </div>

          {updateInfo?.available && (
            <button
              type="button"
              onClick={onInstallUpdate}
              disabled={isInstallingUpdate}
              className="w-full py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-2 m3-pressable cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
              style={{
                backgroundColor: 'var(--m3-primary)',
                color: 'var(--m3-on-primary)',
              }}
            >
              <Download size={14} />
              <span>{isInstallingUpdate ? 'Downloading APK...' : 'Download & Install Update'}</span>
            </button>
          )}

          <div
            className="pt-2 border-t"
            style={{ borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)' }}
          >
            <M3Switch
              label="Auto-check Updates"
              description="Query GitHub Releases when NetTrack opens"
              checked={settings.auto_check_updates ?? true}
              onChange={(checked) =>
                onUpdateSettings({ ...settings, auto_check_updates: checked })
              }
            />
          </div>

          <div
            className="pt-2 border-t space-y-1.5 text-[11px]"
            style={{ borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)' }}
          >
            <div className="flex justify-between gap-3 py-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>Backend</span>
              <span className="font-semibold text-right truncate">
                {systemInfo?.engine_backend || 'Android TrafficStats'}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>Platform</span>
              <span className="font-semibold font-mono">
                {systemInfo?.platform.toUpperCase() || 'ANDROID'} • {systemInfo?.arch || 'aarch64'}
              </span>
            </div>
            <div className="flex justify-between gap-3 py-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>Database Schema</span>
              <span className="font-semibold font-mono">
                v{diagnostics?.schema_version ?? 1}
                {diagnostics?.is_temp_fallback ? ' (Temp)' : ''}
              </span>
            </div>
            {diagnostics?.data_dir && (
              <div className="flex justify-between items-start gap-3 py-1">
                <span className="shrink-0" style={{ color: 'var(--m3-on-surface-variant)' }}>
                  Storage Path
                </span>
                <span className="font-mono text-right break-all opacity-80">
                  {diagnostics.data_dir}
                </span>
              </div>
            )}
            <div className="flex justify-between items-start gap-3 py-1">
              <span className="shrink-0" style={{ color: 'var(--m3-on-surface-variant)' }}>
                Engine Status
              </span>
              {diagnostics?.last_error ? (
                <span
                  className="font-mono text-right break-all"
                  style={{ color: 'var(--m3-error)' }}
                >
                  {diagnostics.last_error}
                </span>
              ) : (
                <span className="font-bold" style={{ color: 'var(--m3-success)' }}>
                  Healthy
                </span>
              )}
            </div>
            <div className="flex justify-between items-center gap-3 py-1">
              <span style={{ color: 'var(--m3-on-surface-variant)' }}>Privacy</span>
              <span className="font-bold flex items-center gap-1" style={{ color: 'var(--m3-success)' }}>
                <ShieldCheck size={13} />
                Local (Updates via GitHub)
              </span>
            </div>
          </div>
        </M3Card>
      </section>

      <ChangelogModal
        isOpen={showChangelog}
        onClose={() => setShowChangelog(false)}
        currentVersion={systemInfo?.app_version || '2.1.0'}
        variant="android"
      />
    </div>
  );
};
