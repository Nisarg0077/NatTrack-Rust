import React from 'react';
import { Moon, Sun, ShieldCheck } from 'lucide-react';
import { WinUICard, WinUISegmented, WinUIToggleSwitch } from './WinUIComponents';
import type { TelemetrySettings, SystemInfo } from '../../types/telemetry';

export interface WinUISettingsProps {
  settings: TelemetrySettings;
  onUpdateSettings: (settings: TelemetrySettings) => void;
  systemInfo: SystemInfo | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const WinUISettings: React.FC<WinUISettingsProps> = ({
  settings,
  onUpdateSettings,
  systemInfo,
  theme,
  onToggleTheme,
}) => {
  const currentLimitMb = settings.monthly_data_limit_mb ?? 51200;
  const currentThreshold = settings.alert_threshold_percent ?? 85;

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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
                Monthly Allowance
              </div>
              <div className="text-[12px] text-[var(--win-text-secondary)]">
                Current limit: {Math.round(currentLimitMb / 1024)} GB / month
              </div>
            </div>
            <WinUISegmented
              value={currentLimitMb.toString()}
              onChange={(val) =>
                onUpdateSettings({ ...settings, monthly_data_limit_mb: parseInt(val, 10) })
              }
              options={[
                { value: '10240', label: '10 GB' },
                { value: '25600', label: '25 GB' },
                { value: '51200', label: '50 GB' },
                { value: '102400', label: '100 GB' },
                { value: '204800', label: '200 GB' },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--win-stroke)]">
            <div>
              <div className="text-[13px] font-medium text-[var(--win-text-primary)]">
                Warning Threshold
              </div>
              <div className="text-[12px] text-[var(--win-text-secondary)]">
                Highlight quota bar when usage exceeds {currentThreshold}%
              </div>
            </div>
            <WinUISegmented
              value={currentThreshold.toString()}
              onChange={(val) =>
                onUpdateSettings({ ...settings, alert_threshold_percent: parseInt(val, 10) })
              }
              options={[
                { value: '70', label: '70%' },
                { value: '75', label: '75%' },
                { value: '80', label: '80%' },
                { value: '85', label: '85%' },
                { value: '90', label: '90%' },
              ]}
            />
          </div>
        </div>
      </WinUICard>

      {/* 3. Personalization */}
      <WinUICard title="Personalization" subtitle="Windows 11 Fluent 2 appearance">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-medium text-[var(--win-text-primary)]">App Theme</div>
            <div className="text-[12px] text-[var(--win-text-secondary)]">
              Switch between Windows Dark and Light Mica palettes
            </div>
          </div>
          <WinUISegmented
            value={theme}
            onChange={() => onToggleTheme()}
            options={[
              { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
              { value: 'light', label: 'Light', icon: <Sun size={13} /> },
            ]}
          />
        </div>
      </WinUICard>

      {/* 4. Diagnostics */}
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
            <span className="text-[var(--win-text-secondary)]">Engine Version</span>
            <span className="font-medium">v{systemInfo?.app_version || '2.0.0'} (Pure Rust)</span>
          </div>
          <div className="py-2 flex justify-between items-center">
            <span className="text-[var(--win-text-secondary)] flex items-center gap-1.5">
              <ShieldCheck size={14} style={{ color: 'var(--win-success)' }} />
              Privacy Guarantee
            </span>
            <span className="font-semibold" style={{ color: 'var(--win-success)' }}>
              100% Local (Zero Cloud)
            </span>
          </div>
        </div>
      </WinUICard>
    </div>
  );
};
