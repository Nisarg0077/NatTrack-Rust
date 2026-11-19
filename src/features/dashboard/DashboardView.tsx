import React from 'react';
import { ArrowDownCircle, ArrowUpCircle, Wifi, Smartphone, Radio } from 'lucide-react';
import { GlassCard } from '../../components/glass';
import { formatBitsPerSec, formatBytes, formatHour } from '../../utils/formatters';
import type { DashboardPayload, AppUsage } from '../../types/telemetry';

export interface DashboardViewProps {
  data: DashboardPayload | null;
  onSelectApp: (app: AppUsage) => void;
  onViewAllApps: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ data, onSelectApp, onViewAllApps }) => {
  const rxSpeed = formatBitsPerSec(data?.speed.current_rx_bps ?? 0);
  const txSpeed = formatBitsPerSec(data?.speed.current_tx_bps ?? 0);
  const rxPeak = formatBitsPerSec(data?.speed.peak_rx_bps ?? 0);
  const txPeak = formatBitsPerSec(data?.speed.peak_tx_bps ?? 0);

  // Calculate gauges (capped at 100%)
  const rxPercent = Math.min(100, Math.max(3, ((data?.speed.current_rx_bps ?? 0) / Math.max(1, data?.speed.peak_rx_bps ?? 1)) * 100));
  const txPercent = Math.min(100, Math.max(3, ((data?.speed.current_tx_bps ?? 0) / Math.max(1, data?.speed.peak_tx_bps ?? 1)) * 100));

  const totalBytes = data?.daily_summary.total_combined_bytes ?? 0;
  const rxBytes = data?.daily_summary.total_rx_bytes ?? 0;
  const txBytes = data?.daily_summary.total_tx_bytes ?? 0;
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-in fade-in duration-300">
      {/* 1. Real-Time Dual Speed Dials (Apple Liquid Glass) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Download Speed Card */}
        <GlassCard className="p-6 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-ios-blue/15 border border-ios-blue/30 flex items-center justify-center text-ios-blue">
                <ArrowDownCircle size={18} />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Download Rate
              </span>
            </div>
            <span className="text-xs text-text-secondary">
              Peak: <span className="font-semibold text-text-primary">{rxPeak.value} {rxPeak.unit}</span>
            </span>
          </div>

          <div className="my-5 flex items-baseline gap-2">
            <span className="text-4xl md:text-5xl font-black tracking-tight text-ios-blue">
              {rxSpeed.value}
            </span>
            <span className="text-base font-bold text-text-secondary">{rxSpeed.unit}</span>
          </div>

          {/* Liquid Glass Progress Bar */}
          <div className="w-full h-2 rounded-full bg-black/25 dark:bg-white/5 border border-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-ios-blue to-accent-cyan rounded-full transition-all duration-300 shadow-glass-glow-blue"
              style={{ width: `${rxPercent}%` }}
            />
          </div>
        </GlassCard>

        {/* Upload Speed Card */}
        <GlassCard className="p-6 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-ios-green/15 border border-ios-green/30 flex items-center justify-center text-ios-green">
                <ArrowUpCircle size={18} />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Upload Rate
              </span>
            </div>
            <span className="text-xs text-text-secondary">
              Peak: <span className="font-semibold text-text-primary">{txPeak.value} {txPeak.unit}</span>
            </span>
          </div>

          <div className="my-5 flex items-baseline gap-2">
            <span className="text-4xl md:text-5xl font-black tracking-tight text-ios-green">
              {txSpeed.value}
            </span>
            <span className="text-base font-bold text-text-secondary">{txSpeed.unit}</span>
          </div>

          {/* Liquid Glass Progress Bar */}
          <div className="w-full h-2 rounded-full bg-black/25 dark:bg-white/5 border border-white/5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-ios-green to-emerald-400 rounded-full transition-all duration-300 shadow-glass-glow-green"
              style={{ width: `${txPercent}%` }}
            />
          </div>
        </GlassCard>
      </div>

      {/* 2. Today's Total Consumption Summary Card */}
      <GlassCard
        title="Today's Bandwidth Consumption"
        subtitle="Hardware telemetry accumulated locally"
        action={
          <div className="px-3.5 py-1 rounded-capsule bg-ios-blue/15 border border-ios-blue/30 text-ios-blue font-bold text-xs tracking-tight shadow-sm">
            {formatBytes(totalBytes)}
          </div>
        }
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-2">
          <div className="glass-panel p-4 rounded-squircle-sm">
            <span className="text-[11px] text-text-secondary font-medium">Downloaded (RX)</span>
            <div className="text-lg font-bold text-text-primary mt-1">{formatBytes(rxBytes)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-sm">
            <span className="text-[11px] text-text-secondary font-medium">Uploaded (TX)</span>
            <div className="text-lg font-bold text-text-primary mt-1">{formatBytes(txBytes)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-sm">
            <span className="text-[11px] text-text-secondary font-medium">Peak Traffic Hour</span>
            <div className="text-lg font-bold text-text-primary mt-1">{formatHour(peakHour)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-sm">
            <span className="text-[11px] text-text-secondary font-medium">Primary Adapter</span>
            <div className="text-lg font-bold text-text-primary mt-1 truncate">
              {data?.active_interface || 'Detecting...'}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* 3. Hardware Adapters Section */}
      <GlassCard title="Active Network Hardware" subtitle="Hardware interface metrics">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
          {data?.interfaces.map((iface) => {
            const isWifi = iface.interface_type === 'wifi';
            const isCellular = iface.interface_type === 'cellular';
            return (
              <div
                key={iface.name}
                className="glass-panel p-4 rounded-squircle-md flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-squircle-sm bg-white/10 dark:bg-white/5 border border-white/15 flex items-center justify-center text-text-primary">
                    {isWifi ? <Wifi size={18} /> : isCellular ? <Smartphone size={18} /> : <Radio size={18} />}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-text-primary">{iface.display_name}</span>
                    <span className="text-[11px] text-text-secondary">
                      {iface.ipv4_address || iface.mac_address || 'Connected'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col items-end">
                  <span className="text-xs font-bold text-text-primary">{formatBytes(iface.total_bytes)}</span>
                  <span className="text-[10px] text-text-secondary">
                    ↓ {formatBytes(iface.rx_bytes)} ↑ {formatBytes(iface.tx_bytes)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* 4. Top Applications Preview */}
      <GlassCard
        title="Top Applications"
        subtitle="Bandwidth consumers"
        action={
          <button
            onClick={onViewAllApps}
            className="text-xs font-semibold text-ios-blue hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <span>→</span>
          </button>
        }
      >
        <div className="space-y-2 mt-1">
          {data?.top_apps.slice(0, 4).map((app) => (
            <div
              key={app.package_name}
              onClick={() => onSelectApp(app)}
              className="glass-panel p-3.5 rounded-squircle-sm flex items-center justify-between glass-interactive"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-squircle-sm bg-white/10 dark:bg-white/5 border border-white/15 flex items-center justify-center font-bold text-sm text-text-primary shrink-0">
                  {app.app_name.charAt(0).toUpperCase()}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-semibold text-text-primary truncate">{app.app_name}</span>
                  <span className="text-[11px] text-text-secondary truncate">{app.package_name}</span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="flex flex-col items-end">
                  <span className="text-xs font-bold text-text-primary">{formatBytes(app.total_bytes)}</span>
                  <span className="text-[10px] text-text-secondary">
                    ↓ {formatBytes(app.rx_bytes)} ↑ {formatBytes(app.tx_bytes)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};
