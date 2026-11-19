import React from 'react';
import { Moon, Sun, ShieldCheck } from 'lucide-react';
import { GlassCard, GlassToggle, GlassSegmented } from '../../components/glass';
import type { TelemetrySettings, SystemInfo } from '../../types/telemetry';

export interface SettingsViewProps {
  settings: TelemetrySettings;
  onUpdateSettings: (settings: TelemetrySettings) => void;
  systemInfo: SystemInfo | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  systemInfo,
  theme,
  onToggleTheme,
}) => {
  const samplingOptions = [
    { value: '30', label: 'Fast (30s)' },
    { value: '60', label: 'Balanced (1m)' },
    { value: '300', label: 'Eco (5m)' },
  ];

  const handleIntervalChange = (val: string) => {
    onUpdateSettings({
      ...settings,
      polling_interval_secs: parseInt(val, 10),
    });
  };

  const themeOptions = [
    { value: 'dark', label: 'Dark Obsidian', icon: <Moon size={14} /> },
    { value: 'light', label: 'Slate Porcelain', icon: <Sun size={14} /> },
  ];

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-in fade-in duration-300">
      {/* 1. Telemetry Sampling Engine */}
      <GlassCard title="Telemetry Engine" subtitle="Adjust background sampling frequency">
        <div className="space-y-4 mt-2">
          <div>
            <span className="text-xs font-semibold text-text-secondary block mb-2">Sampling Cadence</span>
            <GlassSegmented
              options={samplingOptions}
              value={settings.polling_interval_secs.toString()}
              onChange={handleIntervalChange}
            />
          </div>

          <div className="pt-2">
            <GlassToggle
              label="Minimize to System Tray"
              description="Keep monitoring in the Windows tray with live tooltip stats"
              checked={settings.minimize_to_tray}
              onChange={(checked) => onUpdateSettings({ ...settings, minimize_to_tray: checked })}
            />
          </div>
        </div>
      </GlassCard>

      {/* 2. Appearance & Theme */}
      <GlassCard title="Appearance & Visual Style" subtitle="Apple Liquid Glass design tokens">
        <div className="mt-2">
          <span className="text-xs font-semibold text-text-secondary block mb-2">Interface Theme</span>
          <GlassSegmented
            options={themeOptions}
            value={theme}
            onChange={() => onToggleTheme()}
          />
        </div>
      </GlassCard>

      {/* 3. System & Runtime Environment */}
      <GlassCard title="System Diagnostics" subtitle="Native engine and OS hardware runtime">
        <div className="space-y-3 mt-1 text-xs">
          <div className="flex items-center justify-between py-1.5 border-b border-separator">
            <span className="text-text-secondary">Driver Backend</span>
            <span className="font-semibold text-text-primary text-right">
              {systemInfo?.engine_backend || 'Win32 IP Helper'}
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-separator">
            <span className="text-text-secondary">Platform / Architecture</span>
            <span className="font-semibold text-text-primary">
              {systemInfo?.platform.toUpperCase()} • {systemInfo?.arch}
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-separator">
            <span className="text-text-secondary">Engine Version</span>
            <span className="font-semibold text-text-primary">
              v{systemInfo?.app_version || '2.0.0'} (Pure Rust)
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span className="text-text-secondary flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-ios-green" />
              <span>Privacy & Offline Guarantee</span>
            </span>
            <span className="font-bold text-ios-green">100% Local (0 Cloud)</span>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};
