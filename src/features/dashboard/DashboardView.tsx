import React from 'react';
import { ArrowDown, ArrowUp, Wifi, Smartphone, Radio } from 'lucide-react';
import { GlassSegmented } from '../../components/glass/GlassSegmented';
import { formatBitsPerSec, formatBytes, formatHour } from '../../utils/formatters';
import type { DashboardPayload, AppUsage, DateRangeFilter } from '../../types/telemetry';

export interface DashboardViewProps {
  data: DashboardPayload | null;
  onSelectApp: (app: AppUsage) => void;
  onViewAllApps: () => void;
  filter?: DateRangeFilter;
  onFilterChange?: (filter: DateRangeFilter) => void;
  rxHistory?: number[];
  txHistory?: number[];
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  onSelectApp,
  onViewAllApps,
  filter = 'today',
  onFilterChange,
  rxHistory = [],
  txHistory = [],
}) => {
  const rxSpeed = formatBitsPerSec(data?.speed.current_rx_bps ?? 0);
  const txSpeed = formatBitsPerSec(data?.speed.current_tx_bps ?? 0);
  const rxPeak = formatBitsPerSec(data?.speed.peak_rx_bps ?? 0);
  const txPeak = formatBitsPerSec(data?.speed.peak_tx_bps ?? 0);

  const totalBytes = data?.daily_summary.total_combined_bytes ?? 0;
  const rxBytes = data?.daily_summary.total_rx_bytes ?? 0;
  const txBytes = data?.daily_summary.total_tx_bytes ?? 0;
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  // Mini SVG Sparkline generator
  const renderSparkline = (history: number[], color: string) => {
    if (history.length < 2) {
      return (
        <div className="h-8 flex items-center justify-center text-[10px] text-text-tertiary">
          Buffering telemetry...
        </div>
      );
    }
    const max = Math.max(...history, 100);
    const width = 140;
    const height = 32;
    const points = history
      .map((val, idx) => {
        const x = (idx / (history.length - 1)) * width;
        const y = height - (val / max) * (height - 4) - 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return (
      <svg width={width} height={height} className="overflow-visible">
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    );
  };

  return (
    <div className="space-y-4 pb-28 md:pb-8">
      {/* 1. Real-Time Telemetry Gauges (Industrial Standard Activity Monitor) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Download Rate Card */}
        <div className="glass-panel p-5 rounded-squircle-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ios-blue opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-ios-blue"></span>
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                Download Rate
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-text-secondary">
              Peak <strong className="text-text-primary font-semibold">{rxPeak.value} {rxPeak.unit}</strong>
            </span>
          </div>

          <div className="my-4 flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-text-primary font-mono tabular-nums">
                {rxSpeed.value}
              </span>
              <span className="text-sm font-semibold text-ios-blue">{rxSpeed.unit}</span>
            </div>

            {/* Sparkline curve */}
            <div className="hidden sm:block">
              {renderSparkline(rxHistory, '#007AFF')}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-text-tertiary pt-2 border-t border-white/[0.04] dark:border-white/[0.04]">
            <span className="flex items-center gap-1 text-ios-blue">
              <ArrowDown size={12} />
              Inbound Stream
            </span>
            <span className="font-mono tabular-nums">{formatBytes(rxBytes)} today</span>
          </div>
        </div>

        {/* Upload Rate Card */}
        <div className="glass-panel p-5 rounded-squircle-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ios-green opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-ios-green"></span>
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                Upload Rate
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-text-secondary">
              Peak <strong className="text-text-primary font-semibold">{txPeak.value} {txPeak.unit}</strong>
            </span>
          </div>

          <div className="my-4 flex items-baseline justify-between">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-text-primary font-mono tabular-nums">
                {txSpeed.value}
              </span>
              <span className="text-sm font-semibold text-ios-green">{txSpeed.unit}</span>
            </div>

            {/* Sparkline curve */}
            <div className="hidden sm:block">
              {renderSparkline(txHistory, '#34C759')}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-text-tertiary pt-2 border-t border-white/[0.04] dark:border-white/[0.04]">
            <span className="flex items-center gap-1 text-ios-green">
              <ArrowUp size={12} />
              Outbound Stream
            </span>
            <span className="font-mono tabular-nums">{formatBytes(txBytes)} today</span>
          </div>
        </div>
      </div>

      {/* 2. Apple Segmented Range Controller (Tactile & Minimalist) */}
      {filter && onFilterChange && (
        <div className="flex items-center justify-between py-1 px-1">
          <span className="text-xs font-semibold text-text-secondary tracking-tight">Time Interval</span>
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

      {/* 3. Bandwidth Summary Metrics Matrix */}
      <div className="glass-panel p-5 rounded-squircle-md">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-text-primary">Bandwidth Aggregation</h3>
            <p className="text-xs text-text-secondary mt-0.5">Hardware counter deltas computed locally</p>
          </div>
          <div className="px-3 py-1 rounded-capsule bg-white/5 border border-white/10 text-xs font-mono font-bold text-text-primary">
            {formatBytes(totalBytes)} Total
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3.5 rounded-squircle-sm bg-black/15 dark:bg-black/25 border border-white/[0.04]">
            <span className="text-[11px] font-medium text-text-secondary">Downloaded (RX)</span>
            <div className="text-base font-bold font-mono tabular-nums text-text-primary mt-1">
              {formatBytes(rxBytes)}
            </div>
          </div>
          <div className="p-3.5 rounded-squircle-sm bg-black/15 dark:bg-black/25 border border-white/[0.04]">
            <span className="text-[11px] font-medium text-text-secondary">Uploaded (TX)</span>
            <div className="text-base font-bold font-mono tabular-nums text-text-primary mt-1">
              {formatBytes(txBytes)}
            </div>
          </div>
          <div className="p-3.5 rounded-squircle-sm bg-black/15 dark:bg-black/25 border border-white/[0.04]">
            <span className="text-[11px] font-medium text-text-secondary">Peak Traffic Hour</span>
            <div className="text-base font-bold font-mono tabular-nums text-text-primary mt-1">
              {formatHour(peakHour)}
            </div>
          </div>
          <div className="p-3.5 rounded-squircle-sm bg-black/15 dark:bg-black/25 border border-white/[0.04]">
            <span className="text-[11px] font-medium text-text-secondary">Active Interface</span>
            <div className="text-base font-bold text-text-primary mt-1 truncate font-mono">
              {data?.active_interface || 'Detecting...'}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Active Network Hardware Adapters */}
      <div className="glass-panel p-5 rounded-squircle-md">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold tracking-tight text-text-primary">Physical Interfaces</h3>
          <span className="text-xs text-text-tertiary">Real-time IO</span>
        </div>

        <div className="space-y-2">
          {data?.interfaces && data.interfaces.length > 0 ? (
            data.interfaces.map((iface) => {
              const isWifi = iface.interface_type === 'wifi' || iface.name.toLowerCase().includes('wlan');
              const isCellular = iface.interface_type === 'cellular' || iface.name.toLowerCase().includes('rmnet');
              const Icon = isWifi ? Wifi : isCellular ? Smartphone : Radio;

              return (
                <div
                  key={iface.name}
                  className="flex items-center justify-between p-3 rounded-squircle-sm bg-black/10 dark:bg-black/20 border border-white/[0.04] hover:border-white/10 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-squircle-xs bg-white/5 border border-white/10 flex items-center justify-center text-text-secondary">
                      <Icon size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-text-primary font-mono">{iface.display_name || iface.name}</span>
                        {iface.is_up && (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded-capsule text-[9px] font-semibold bg-ios-green/10 text-ios-green border border-ios-green/20">
                            Online
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-text-tertiary uppercase tracking-wider">{iface.interface_type}</span>
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs font-bold text-text-primary">
                      {formatBytes(iface.total_bytes)}
                    </div>
                    <div className="text-[10px] text-text-secondary">
                      ↓ {formatBytes(iface.rx_bytes)}  ↑ {formatBytes(iface.tx_bytes)}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-4 text-center text-xs text-text-secondary">
              Querying hardware interfaces...
            </div>
          )}
        </div>
      </div>

      {/* 5. Top Applications Bandwidth Consumers */}
      <div className="glass-panel p-5 rounded-squircle-md">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-text-primary">Top Network Consumers</h3>
            <p className="text-xs text-text-secondary">Per-process metrics</p>
          </div>
          <button
            onClick={onViewAllApps}
            className="text-xs font-semibold text-ios-blue hover:underline"
          >
            All Apps →
          </button>
        </div>

        <div className="space-y-1.5">
          {data?.top_apps && data.top_apps.length > 0 ? (
            data.top_apps.slice(0, 5).map((app) => {
              const appPercent = totalBytes > 0 ? Math.min(100, (app.total_bytes / totalBytes) * 100) : 0;

              return (
                <div
                  key={app.package_name}
                  onClick={() => onSelectApp(app)}
                  className="p-3 rounded-squircle-sm bg-black/10 dark:bg-black/20 border border-white/[0.04] hover:border-white/15 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-squircle-xs bg-white/5 border border-white/10 flex items-center justify-center font-bold text-xs text-text-primary">
                        {app.app_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-text-primary leading-tight">{app.app_name}</div>
                        <div className="text-[10px] text-text-tertiary font-mono truncate max-w-[180px] sm:max-w-xs">
                          {app.package_name}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs font-bold text-text-primary">{formatBytes(app.total_bytes)}</div>
                      <div className="text-[10px] text-text-secondary">
                        ↓ {formatBytes(app.rx_bytes)} ↑ {formatBytes(app.tx_bytes)}
                      </div>
                    </div>
                  </div>

                  {/* Relative proportion bar */}
                  <div className="w-full h-1 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full bg-ios-blue/70 rounded-full"
                      style={{ width: `${Math.max(2, appPercent)}%` }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-4 text-center text-xs text-text-secondary">
              No application activity recorded
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
