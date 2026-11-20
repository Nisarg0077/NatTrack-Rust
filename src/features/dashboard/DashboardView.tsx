import React from 'react';
import { ArrowDownCircle, ArrowUpCircle, Wifi, Smartphone, Radio } from 'lucide-react';
import { GlassCard } from '../../components/glass';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { formatBitsPerSec, formatBytes, formatHour } from '../../utils/formatters';
import type { DashboardPayload, AppUsage, DateRangeFilter } from '../../types/telemetry';

export interface DashboardViewProps {
  data: DashboardPayload | null;
  onSelectApp: (app: AppUsage) => void;
  onViewAllApps: () => void;
  filter?: DateRangeFilter;
  onFilterChange?: (filter: DateRangeFilter) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  onSelectApp,
  onViewAllApps,
  filter,
  onFilterChange,
}) => {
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
              <div className="w-9 h-9 rounded-full bg-ios-blue/20 border border-ios-blue/40 flex items-center justify-center text-ios-blue shadow-glass-glow-blue">
                <ArrowDownCircle size={20} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Download Rate
              </span>
            </div>
            <div className="px-3 py-1 rounded-capsule bg-white/5 border border-white/10 text-xs text-text-secondary">
              Peak: <span className="font-bold text-text-primary ml-1">{rxPeak.value} {rxPeak.unit}</span>
            </div>
          </div>

          <div className="my-6 flex items-baseline gap-2">
            <span
              className="text-4xl md:text-5xl font-black tracking-tight text-ios-blue"
              style={{ textShadow: '0 0 28px rgba(0, 122, 255, 0.45)' }}
            >
              {rxSpeed.value}
            </span>
            <span className="text-base font-bold text-text-secondary">{rxSpeed.unit}</span>
          </div>

          {/* Liquid Glass Progress Bar with Neon Glow */}
          <div className="w-full h-3 rounded-full bg-black/40 dark:bg-black/30 border border-white/10 p-0.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-ios-blue via-accent-cyan to-white rounded-full transition-all duration-300 shadow-glass-glow-blue"
              style={{ width: `${rxPercent}%` }}
            />
          </div>
        </GlassCard>

        {/* Upload Speed Card */}
        <GlassCard className="p-6 relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-ios-green/20 border border-ios-green/40 flex items-center justify-center text-ios-green shadow-glass-glow-green">
                <ArrowUpCircle size={20} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                Upload Rate
              </span>
            </div>
            <div className="px-3 py-1 rounded-capsule bg-white/5 border border-white/10 text-xs text-text-secondary">
              Peak: <span className="font-bold text-text-primary ml-1">{txPeak.value} {txPeak.unit}</span>
            </div>
          </div>

          <div className="my-6 flex items-baseline gap-2">
            <span
              className="text-4xl md:text-5xl font-black tracking-tight text-ios-green"
              style={{ textShadow: '0 0 28px rgba(52, 199, 89, 0.45)' }}
            >
              {txSpeed.value}
            </span>
            <span className="text-base font-bold text-text-secondary">{txSpeed.unit}</span>
          </div>

          {/* Liquid Glass Progress Bar with Neon Glow */}
          <div className="w-full h-3 rounded-full bg-black/40 dark:bg-black/30 border border-white/10 p-0.5 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-ios-green via-emerald-300 to-white rounded-full transition-all duration-300 shadow-glass-glow-green"
              style={{ width: `${txPercent}%` }}
            />
          </div>
        </GlassCard>
      </div>

      {/* Date Filter Segmented Capsule (matching ref_elements.png) */}
      {filter && onFilterChange && (
        <div className="flex items-center justify-center py-0.5">
          <GlassSegmented
            options={[
              { value: 'today', label: 'Today' },
              { value: 'yesterday', label: 'Yesterday' },
              { value: '7d', label: '7 Days' },
              { value: '30d', label: '30 Days' },
            ]}
            value={filter}
            onChange={onFilterChange}
            size="sm"
          />
        </div>
      )}

      {/* 2. Today's Total Consumption Summary Card */}
      <GlassCard
        title="Today's Bandwidth Consumption"
        subtitle="Hardware telemetry accumulated locally"
        action={
          <div className="px-4 py-1.5 rounded-capsule bg-ios-blue/20 border border-ios-blue/40 text-ios-blue font-bold text-xs tracking-tight shadow-glass-glow-blue">
            {formatBytes(totalBytes)}
          </div>
        }
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-2">
          <div className="glass-panel p-4 rounded-squircle-md border border-white/10">
            <span className="text-[11px] text-text-secondary font-medium">Downloaded (RX)</span>
            <div className="text-xl font-bold text-text-primary mt-1">{formatBytes(rxBytes)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-md border border-white/10">
            <span className="text-[11px] text-text-secondary font-medium">Uploaded (TX)</span>
            <div className="text-xl font-bold text-text-primary mt-1">{formatBytes(txBytes)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-md border border-white/10">
            <span className="text-[11px] text-text-secondary font-medium">Peak Traffic Hour</span>
            <div className="text-xl font-bold text-text-primary mt-1">{formatHour(peakHour)}</div>
          </div>
          <div className="glass-panel p-4 rounded-squircle-md border border-white/10">
            <span className="text-[11px] text-text-secondary font-medium">Primary Adapter</span>
            <div className="text-xl font-bold text-text-primary mt-1 truncate">
              {data?.active_interface || 'Detecting...'}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* 3. Hardware Adapters Section */}
      <GlassCard title="Active Network Hardware" subtitle="Hardware interface metrics">
        <div className="space-y-3 mt-1">
          {data?.interfaces && data.interfaces.length > 0 ? (
            data.interfaces.map((iface) => {
              const isWifi = iface.interface_type === 'wifi' || iface.name.toLowerCase().includes('wlan');
              const isCellular = iface.interface_type === 'cellular' || iface.name.toLowerCase().includes('rmnet');
              const Icon = isWifi ? Wifi : isCellular ? Smartphone : Radio;

              return (
                <div
                  key={iface.name}
                  className="flex items-center justify-between p-4 rounded-squircle-md glass-panel border border-white/10 hover:border-white/20 transition-all"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-squircle-sm bg-white/10 border border-white/15 flex items-center justify-center text-ios-blue shadow-inner">
                      <Icon size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-text-primary">{iface.display_name || iface.name}</span>
                        {iface.is_up && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-capsule text-[10px] font-semibold bg-ios-green/15 text-ios-green border border-ios-green/30">
                            Active
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-text-secondary uppercase tracking-wider">{iface.interface_type}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-bold text-text-primary">
                      {formatBytes(iface.total_bytes)}
                    </div>
                    <div className="text-[11px] text-text-secondary mt-0.5">
                      ↓ {formatBytes(iface.rx_bytes)} ↑ {formatBytes(iface.tx_bytes)}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-xs text-text-secondary">
              Querying hardware interfaces...
            </div>
          )}
        </div>
      </GlassCard>

      {/* 4. Top Applications Preview */}
      <GlassCard
        title="Top Applications"
        subtitle="Bandwidth consumers"
        action={
          <button
            onClick={onViewAllApps}
            className="text-xs font-semibold text-ios-blue hover:underline"
          >
            View All →
          </button>
        }
      >
        <div className="space-y-2 mt-1">
          {data?.top_apps && data.top_apps.length > 0 ? (
            data.top_apps.slice(0, 5).map((app) => (
              <div
                key={app.package_name}
                onClick={() => onSelectApp(app)}
                className="flex items-center justify-between p-3.5 rounded-squircle-sm glass-panel border border-white/10 hover:border-white/25 cursor-pointer transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-squircle-sm bg-white/10 border border-white/15 flex items-center justify-center font-bold text-sm text-text-primary">
                    {app.app_name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-text-primary leading-tight">{app.app_name}</div>
                    <div className="text-[11px] text-text-secondary font-mono truncate max-w-[200px] sm:max-w-xs">
                      {app.package_name}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-sm font-bold text-text-primary">{formatBytes(app.total_bytes)}</div>
                  <div className="text-[11px] text-text-secondary mt-0.5">
                    ↓ {formatBytes(app.rx_bytes)} ↑ {formatBytes(app.tx_bytes)}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-6 text-center text-xs text-text-secondary">
              No application telemetry recorded yet
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
