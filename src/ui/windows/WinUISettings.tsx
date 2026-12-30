import React, { useState, useEffect } from 'react';
import { Moon, Sun, Monitor, Palette, Download, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { WinUICard, WinUISegmented, WinUIToggleSwitch, WinUIButton } from './WinUIComponents';
import { ChangelogModal } from '../../components/common/ChangelogModal';
import { TauriClient } from '../../services/tauri';
import type {
  TelemetrySettings,
  SystemInfo,
  DiagnosticsInfo,
  SystemThemeInfo,
  AppUpdateInfo,
  ThemePreference,
} from '../../types/telemetry';

export interface WinUISettingsProps {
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
}

export const WinUISettings: React.FC<WinUISettingsProps> = ({
  settings,
  onUpdateSettings,
  systemInfo,
  systemTheme,
  updateInfo,
  isCheckingUpdate,
  isInstallingUpdate,
  onCheckForUpdates,
  onInstallUpdate,
}) => {
  const currentLimitMb = settings.monthly_data_limit_mb ?? 51200;
  const currentThreshold = settings.alert_threshold_percent ?? 85;
  const limitPresets = [0, 10240, 25600, 51200, 102400, 204800];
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

  const formatQuotaLabel = (mb: number) => {
    if (mb <= 0) return 'No Limit (unlimited)';
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB / month`;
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
    <div className="space-y-4 max-w-4xl">
      {/* 1. Telemetry Engine */}
      <WinUICard title="Telemetry Engine" subtitle="Background sampling frequency & tray behavior">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
                Sampling Cadence
              </div>
              <div className="text-[12px] text-[var(--win-text-secondary)]">
                How often the Rust engine snapshots socket counters
              </div>
            </div>
            <WinUISegmented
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

          <div className="pt-3 border-t border-[var(--win-stroke)] space-y-2">
            <WinUIToggleSwitch
              label="Minimize to System Tray"
              description="Keep monitoring in the Windows notification area when closing the window"
              checked={settings.minimize_to_tray}
              onChange={(checked) => onUpdateSettings({ ...settings, minimize_to_tray: checked })}
            />
            <WinUIToggleSwitch
              label="Launch at Windows Startup"
              description="Automatically start NetTrack in the background when signing in"
              checked={settings.start_at_boot}
              onChange={(checked) => onUpdateSettings({ ...settings, start_at_boot: checked })}
            />
          </div>
        </div>
      </WinUICard>

      {/* 2. Monthly Data Quota & Thresholds */}
      <WinUICard title="Monthly Data Quota" subtitle="Bandwidth cap and warning threshold">
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
                  Monthly Allowance
                </div>
                <div className="text-[12px] text-[var(--win-text-secondary)]">
                  Current limit: {formatQuotaLabel(currentLimitMb)}
                </div>
              </div>
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <WinUISegmented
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
            </div>

            {showCustomLimit && (
              <div className="flex items-center justify-end gap-2">
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={customLimitGb}
                  onChange={(e) => setCustomLimitGb(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyCustomLimit();
                  }}
                  placeholder="GB"
                  className="w-28 px-2.5 py-1.5 rounded-lg text-[12px] font-mono tabular-nums bg-[var(--win-subtle)] border border-[var(--win-stroke-strong)] text-[var(--win-text-primary)] focus:border-[var(--win-accent)] outline-none"
                />
                <span className="text-[12px] text-[var(--win-text-secondary)]">GB</span>
                <WinUIButton variant="accent" onClick={applyCustomLimit}>
                  Apply
                </WinUIButton>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[var(--win-stroke)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
                  Warning Threshold
                </div>
                <div className="text-[12px] text-[var(--win-text-secondary)]">
                  {currentLimitMb <= 0
                    ? 'Alerts disabled while Monthly Allowance is No Limit'
                    : currentThreshold <= 0
                      ? 'Quota warning alerts are turned off'
                      : `Highlight quota bar & notify when usage exceeds ${currentThreshold}%`}
                </div>
              </div>
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <WinUISegmented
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
            </div>

            {showCustomThreshold && (
              <div className="flex items-center justify-end gap-2">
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
                  className="w-24 px-2.5 py-1.5 rounded-lg text-[12px] font-mono tabular-nums bg-[var(--win-subtle)] border border-[var(--win-stroke-strong)] text-[var(--win-text-primary)] focus:border-[var(--win-accent)] outline-none"
                />
                <span className="text-[12px] text-[var(--win-text-secondary)]">%</span>
                <WinUIButton variant="accent" onClick={applyCustomThreshold}>
                  Apply
                </WinUIButton>
              </div>
            )}
          </div>
        </div>
      </WinUICard>

      {/* 3. Personalization & Monet */}
      <WinUICard title="Personalization &amp; System Colors" subtitle="Windows 11 Fluent 2 appearance &amp; accent blending">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium text-[var(--win-text-primary)]">App Theme</div>
              <div className="text-[12px] text-[var(--win-text-secondary)]">
                Follow Windows Dark/Light mode automatically or pick manually
              </div>
            </div>
            <WinUISegmented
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
          </div>

          <div className="pt-3 border-t border-[var(--win-stroke)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Palette size={16} className="shrink-0" style={{ color: 'var(--win-accent)' }} />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[var(--win-text-primary)] flex items-center gap-2">
                  <span>Monet / Windows Accent Blending</span>
                  {systemTheme?.accent_color && (
                    <span
                      className="inline-block w-3 h-3 rounded-full border border-[var(--win-stroke-strong)] shrink-0"
                      style={{ backgroundColor: systemTheme.accent_color }}
                      title={`Detected OS Accent: ${systemTheme.accent_color}`}
                    />
                  )}
                </div>
                <div className="text-[12px] text-[var(--win-text-secondary)]">
                  Blend surfaces and controls with your Windows accent color
                </div>
              </div>
            </div>
            <WinUIToggleSwitch
              label=""
              ariaLabel="Toggle Monet / Windows Accent Blending"
              checked={settings.monet_enabled ?? true}
              onChange={(checked) => onUpdateSettings({ ...settings, monet_enabled: checked })}
            />
          </div>
        </div>
      </WinUICard>

      {/* 4. App Updates */}
      <WinUICard title="App Updates" subtitle="Check GitHub Releases for newer NetTrack builds">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
              {updateInfo?.available
                ? `Update Available: v${updateInfo.latest_version}`
                : `Installed: v${systemInfo?.app_version || '2.2.0'}`}
            </div>
            <div className="text-[12px] text-[var(--win-text-secondary)]">
              {updateInfo?.available
                ? `${updateInfo.release_name}${updateInfo.asset_name ? ` • ${updateInfo.asset_name}` : ''}`
                : 'Check Nisarg0077/NatTrack-Rust releases on GitHub'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <WinUIButton
              variant="subtle"
              onClick={() => setShowChangelog(true)}
              icon={<Sparkles size={13} />}
            >
              What&apos;s New
            </WinUIButton>
            <WinUIButton
              variant="standard"
              onClick={onCheckForUpdates}
              disabled={isCheckingUpdate || isInstallingUpdate}
              icon={<RefreshCw size={13} className={isCheckingUpdate ? 'animate-spin' : ''} />}
            >
              {isCheckingUpdate ? 'Checking...' : 'Check Updates'}
            </WinUIButton>
            {updateInfo?.available && (
              <WinUIButton
                variant="accent"
                onClick={onInstallUpdate}
                disabled={isInstallingUpdate}
                icon={<Download size={13} />}
              >
                {isInstallingUpdate ? 'Downloading...' : 'Install Update'}
              </WinUIButton>
            )}
          </div>
        </div>
        <div className="pt-3 mt-3 border-t border-[var(--win-stroke)]">
          <WinUIToggleSwitch
            label="Check for Updates on Startup"
            description="Query GitHub Releases automatically when NetTrack opens (turn off for zero startup network requests)"
            checked={settings.auto_check_updates ?? true}
            onChange={(checked) =>
              onUpdateSettings({ ...settings, auto_check_updates: checked })
            }
          />
        </div>
      </WinUICard>

      {/* 5. Diagnostics */}
      <WinUICard title="System Diagnostics" subtitle="Native Rust engine & OS runtime">
        <div className="divide-y divide-[var(--win-stroke)] text-[12px] -my-1">
          <div className="py-2 flex justify-between">
            <span className="text-[var(--win-text-secondary)]">Driver Backend</span>
            <span className="font-medium">{systemInfo?.engine_backend || 'Win32 IP Helper'}</span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[var(--win-text-secondary)]">Platform / Architecture</span>
            <span className="font-medium">
              {systemInfo?.platform.toUpperCase() || 'WINDOWS'} • {systemInfo?.arch || 'x86_64'}
            </span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[var(--win-text-secondary)]">App Version</span>
            <span className="font-medium">v{systemInfo?.app_version || '2.2.0'}</span>
          </div>
          <div className="py-2 flex justify-between">
            <span className="text-[var(--win-text-secondary)]">Database Schema</span>
            <span className="font-mono font-medium">
              v{diagnostics?.schema_version ?? 1}
              {diagnostics?.is_temp_fallback ? ' (Temp fallback)' : ''}
            </span>
          </div>
          {diagnostics?.data_dir && (
            <div className="py-2 flex justify-between items-start gap-4">
              <span className="text-[var(--win-text-secondary)] shrink-0">Storage Path</span>
              <span className="font-mono text-right break-all opacity-80">
                {diagnostics.data_dir}
              </span>
            </div>
          )}
          <div className="py-2 flex justify-between items-start gap-4">
            <span className="text-[var(--win-text-secondary)] shrink-0">Engine Status</span>
            {diagnostics?.last_error ? (
              <span
                className="font-mono text-right break-all"
                style={{ color: 'var(--win-critical)' }}
              >
                {diagnostics.last_error}
              </span>
            ) : (
              <span className="font-semibold" style={{ color: 'var(--win-success)' }}>
                Healthy
              </span>
            )}
          </div>
          <div className="py-2 flex justify-between items-center">
            <span className="text-[var(--win-text-secondary)] flex items-center gap-1.5">
              <ShieldCheck size={14} style={{ color: 'var(--win-success)' }} />
              Privacy Guarantee
            </span>
            <span className="font-semibold" style={{ color: 'var(--win-success)' }}>
              Local Telemetry (Updates via GitHub)
            </span>
          </div>
        </div>
      </WinUICard>

      <ChangelogModal
        isOpen={showChangelog}
        onClose={() => setShowChangelog(false)}
        currentVersion={systemInfo?.app_version || '2.2.0'}
        variant="windows"
      />
    </div>
  );
};
