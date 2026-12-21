import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle, Activity, Clock, Flame, Layers } from 'lucide-react';
import { WinUICard, WinUIProgressBar } from './WinUIComponents';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type { AppUsage, DashboardPayload, DateRangeFilter } from '../../types/telemetry';

export interface WinUIAnalyticsProps {
  data: DashboardPayload | null;
  apps?: AppUsage[];
  filter?: DateRangeFilter;
}

const FILTER_LABELS: Record<DateRangeFilter, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
};

export const WinUIAnalytics: React.FC<WinUIAnalyticsProps> = ({
  data,
  apps,
  filter = 'today',
}) => {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const hourly = data?.daily_summary.hourly_distribution || new Array(24).fill(0);
  const maxHourBytes = Math.max(...hourly, 1);
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  const isToday = filter === 'today';
  const filteredApps = apps ?? data?.top_apps ?? [];
  const totalRx = isToday
    ? data?.daily_summary.total_rx_bytes || 0
    : filteredApps.reduce((acc, a) => acc + a.rx_bytes, 0);
  const totalTx = isToday
    ? data?.daily_summary.total_tx_bytes || 0
    : filteredApps.reduce((acc, a) => acc + a.tx_bytes, 0);
  const total = totalRx + totalTx;

  const rxNum = total > 0 ? (totalRx / total) * 100 : 0;
  const txNum = total > 0 ? (totalTx / total) * 100 : 0;

  const activeHoursCount = hourly.filter((b) => b > 0).length;
  const hourlyAvg = activeHoursCount > 0 ? (data?.daily_summary.total_combined_bytes || 0) / activeHoursCount : 0;
  const topApps = filteredApps.slice(0, 6);
  const appsTotal = topApps.reduce((acc, app) => acc + app.total_bytes, 0) || total || 1;
  const periodLabel = FILTER_LABELS[filter] || 'Today';

  const activeHourIndex = hoveredHour !== null ? hoveredHour : peakHour;
  const activeHourBytes = hourly[activeHourIndex] || 0;

  // SVG Donut math
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const rxDash = total > 0 ? (rxNum / 100) * circumference : circumference * 0.5;
  const txDash = total > 0 ? (txNum / 100) * circumference : 0;

  return (
    <div className="space-y-4">
      {/* 0. Key Analytics Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Volume',
            value: formatBytes(total),
            icon: <Activity size={14} style={{ color: 'var(--win-accent)' }} />,
          },
          {
            label: 'Peak Hour',
            value: `${formatHour(peakHour)} • ${formatBytes(hourly[peakHour] || 0)}`,
            icon: <Flame size={14} style={{ color: 'var(--win-warning)' }} />,
          },
          {
            label: 'Hourly Average',
            value: formatBytes(hourlyAvg),
            icon: <Layers size={14} style={{ color: 'var(--win-success)' }} />,
          },
          {
            label: 'Active Hours',
            value: `${activeHoursCount} / 24h`,
            icon: <Clock size={14} style={{ color: 'var(--win-accent)' }} />,
          },
        ].map((item) => (
          <WinUICard key={item.label} className="py-3 px-4">
            <div className="flex items-center justify-between text-[11px] text-[var(--win-text-secondary)]">
              <span>{item.label}</span>
              {item.icon}
            </div>
            <div className="text-[15px] font-semibold tabular-nums mt-1 text-[var(--win-text-primary)] truncate">
              {item.value}
            </div>
          </WinUICard>
        ))}
      </div>

      {/* 1. 24-Hour Bandwidth Distribution */}
      <WinUICard
        title="24-Hour Bandwidth Distribution"
        subtitle="Hover any hourly bar to inspect volume and daily share"
        action={
          <div className="px-3 py-1 rounded-lg bg-[var(--win-layer)] border border-[var(--win-stroke)] text-[12px] font-mono tabular-nums">
            <span className="text-[var(--win-text-secondary)]">
              {formatHour(activeHourIndex)}:{' '}
            </span>
            <strong style={{ color: 'var(--win-accent)' }}>{formatBytes(activeHourBytes)}</strong>
            {total > 0 && (
              <span className="text-[var(--win-text-tertiary)] ml-1.5">
                ({formatPercentage(activeHourBytes, total)})
              </span>
            )}
          </div>
        }
      >
        <div className="relative h-52 pt-6">
          {/* Reference Grid Lines */}
          <div className="absolute inset-x-0 top-6 bottom-5 flex flex-col justify-between pointer-events-none">
            <div className="border-t border-dashed border-[var(--win-stroke)] flex justify-end">
              <span className="text-[9px] font-mono text-[var(--win-text-tertiary)] -mt-3">
                {formatBytes(maxHourBytes)}
              </span>
            </div>
            <div className="border-t border-dashed border-[var(--win-stroke)] flex justify-end">
              <span className="text-[9px] font-mono text-[var(--win-text-tertiary)] -mt-3">
                {formatBytes(maxHourBytes / 2)}
              </span>
            </div>
            <div className="border-t border-[var(--win-stroke-strong)]" />
          </div>

          <div className="relative h-full flex items-end justify-between gap-1.5 pb-5">
            {hourly.map((bytes, hour) => {
              const heightPct = bytes > 0 ? Math.max(4, (bytes / maxHourBytes) * 100) : 2;
              const isPeak = hour === peakHour && bytes > 0;
              const isHovered = hour === hoveredHour;

              return (
                <div
                  key={hour}
                  onMouseEnter={() => setHoveredHour(hour)}
                  onMouseLeave={() => setHoveredHour(null)}
                  className="flex-1 flex flex-col items-center h-full justify-end cursor-pointer relative group"
                >
                  <div
                    className="w-full rounded-t-[4px] transition-all duration-150"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: isHovered
                        ? 'var(--win-accent-hover)'
                        : isPeak
                          ? 'var(--win-accent)'
                          : bytes > 0
                            ? 'var(--win-subtle-hover)'
                            : 'var(--win-subtle)',
                      opacity: isHovered || isPeak ? 1 : bytes > 0 ? 0.85 : 0.45,
                    }}
                  />
                  {hour % 3 === 0 && (
                    <span className="absolute -bottom-5 text-[10px] font-mono text-[var(--win-text-tertiary)]">
                      {hour}h
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </WinUICard>

      {/* 2. Direction Split Donut + Top App Share */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <WinUICard title="Traffic Direction Split" subtitle={`Inbound vs outbound (${periodLabel})`}>
          <div className="flex flex-col sm:flex-row items-center gap-5 mt-1">
            <div className="relative w-28 h-28 shrink-0">
              <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r={radius}
                  fill="none"
                  stroke="var(--win-subtle)"
                  strokeWidth="12"
                />
                {total > 0 && (
                  <>
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="var(--win-accent)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${rxDash} ${circumference}`}
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke="var(--win-success)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={`${txDash} ${circumference}`}
                      strokeDashoffset={-rxDash}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-[var(--win-text-tertiary)]">Total</span>
                <span className="text-[12px] font-mono font-bold tabular-nums">
                  {formatBytes(total)}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3.5">
              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="flex items-center gap-1.5 text-[var(--win-text-secondary)]">
                    <ArrowDownCircle size={14} style={{ color: 'var(--win-accent)' }} />
                    Download
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatBytes(totalRx)} ({formatPercentage(totalRx, total)})
                  </span>
                </div>
                <WinUIProgressBar value={rxNum} tone="accent" />
              </div>

              <div>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="flex items-center gap-1.5 text-[var(--win-text-secondary)]">
                    <ArrowUpCircle size={14} style={{ color: 'var(--win-success)' }} />
                    Upload
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatBytes(totalTx)} ({formatPercentage(totalTx, total)})
                  </span>
                </div>
                <WinUIProgressBar value={txNum} tone="success" />
              </div>
            </div>
          </div>
        </WinUICard>

        <WinUICard title="Top App Usage Share" subtitle={`Bandwidth share by app (${periodLabel})`}>
          {topApps.length === 0 ? (
            <div className="py-8 text-center text-[12px] text-[var(--win-text-tertiary)]">
              No per-app traffic recorded yet
            </div>
          ) : (
            <div className="space-y-2.5 mt-1">
              {topApps.map((app) => {
                const pct = Math.min(100, (app.total_bytes / appsTotal) * 100);
                return (
                  <div key={app.package_name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="font-medium truncate">{app.app_name}</span>
                      <span className="font-mono text-[11px] text-[var(--win-text-secondary)] shrink-0 tabular-nums">
                        {formatBytes(app.total_bytes)} • {pct.toFixed(1)}%
                      </span>
                    </div>
                    <WinUIProgressBar value={pct} tone="accent" />
                  </div>
                );
              })}
            </div>
          )}
        </WinUICard>
      </div>

      {/* 3. Hardware Network Adapters */}
      <WinUICard title="Hardware Network Adapters" subtitle="Detected Win32 IP Helper interfaces">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(data?.interfaces || []).slice(0, 4).map((iface) => (
            <div
              key={iface.name}
              className="p-3 rounded-xl bg-[var(--win-layer)] border border-[var(--win-stroke)] flex items-center justify-between gap-3 text-[12px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Wifi
                  size={14}
                  style={{
                    color: iface.is_up ? 'var(--win-success)' : 'var(--win-text-tertiary)',
                  }}
                />
                <div className="min-w-0">
                  <div className="font-medium text-[var(--win-text-primary)] truncate">
                    {iface.display_name || iface.name}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--win-text-tertiary)] truncate">
                    {iface.ipv4_address || 'No IPv4'} • {iface.mac_address || 'Virtual'}
                  </div>
                </div>
              </div>
              <span className="font-mono font-semibold shrink-0 tabular-nums">
                {formatBytes(iface.total_bytes)}
              </span>
            </div>
          ))}
        </div>
      </WinUICard>
    </div>
  );
};
