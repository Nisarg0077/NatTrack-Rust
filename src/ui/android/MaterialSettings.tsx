import React from 'react';
import { Moon, Sun, ShieldCheck } from 'lucide-react';
import { M3Card, M3ConnectedGroup, M3Switch } from './MaterialComponents';
import type { TelemetrySettings, SystemInfo } from '../../types/telemetry';

export interface MaterialSettingsProps {
  settings: TelemetrySettings;
  onUpdateSettings: (settings: TelemetrySettings) => void;
  systemInfo: SystemInfo | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const MaterialSettings: React.FC<MaterialSettingsProps> = ({
  settings,
  onUpdateSettings,
  systemInfo,
  theme,
  onToggleTheme,
}) => {
  const currentLimitMb = settings.monthly_data_limit_mb ?? 51200;
  const currentThreshold = settings.alert_threshold_percent ?? 85;

  return (
    <div className="space-y-4">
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

      {/* 3. Appearance */}
      <M3Card tone="low" className="space-y-3">
        <h3 className="text-sm font-bold">Material 3 Theme</h3>
        <M3ConnectedGroup
          value={theme}
          onChange={() => onToggleTheme()}
          options={[
            { value: 'dark', label: 'Dark', icon: <Moon size={13} /> },
            { value: 'light', label: 'Light', icon: <Sun size={13} /> },
          ]}
        />
        <M3Switch
          label="Start Telemetry on Boot"
          description="Automatically track usage after device restart"
          checked={settings.start_at_boot}
          onChange={(checked) => onUpdateSettings({ ...settings, start_at_boot: checked })}
        />
      </M3Card>

      {/* 4. Diagnostics */}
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
