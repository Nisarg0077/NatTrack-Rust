import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle, Activity, Clock, Flame, Layers } from 'lucide-react';
import { WinUICard, WinUIProgressBar } from './WinUIComponents';
import { TrafficDonutChart } from '../../components/common/TrafficDonutChart';
import { AppIcon } from '../../components/common/AppIcon';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type {
  AppUsage,
  DailyTelemetry,
  DashboardPayload,
  DateRangeFilter,
} from '../../types/telemetry';

export interface WinUIAnalyticsProps {
  data: DashboardPayload | null;
  filteredSummary?: DailyTelemetry | null;
  apps?: AppUsage[];
  filter?: DateRangeFilter;
  onSelectApp?: (app: AppUsage) => void;
}

const FILTER_LABELS: Record<DateRangeFilter, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
};

const DAY_SEGMENTS = [
  { label: 'Night', range: '00–06', start: 0, end: 6 },
  { label: 'Morning', range: '06–12', start: 6, end: 12 },
  { label: 'Afternoon', range: '12–18', start: 12, end: 18 },
  { label: 'Evening', range: '18–24', start: 18, end: 24 },
];

export const WinUIAnalytics: React.FC<WinUIAnalyticsProps> = ({
  data,
  filteredSummary,
  apps,
  filter = 'today',
  onSelectApp,
}) => {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const isToday = filter === 'today';
  const activeSummary = !isToday && filteredSummary ? filteredSummary : data?.daily_summary;
  const hourly = activeSummary?.hourly_distribution || new Array(24).fill(0);
  const maxHourBytes = Math.max(...hourly, 1);
  const peakHour = activeSummary?.peak_hour ?? 0;

  const filteredApps = apps ?? data?.top_apps ?? [];
  const totalRx = activeSummary?.total_rx_bytes ?? 0;
  const totalTx = activeSummary?.total_tx_bytes ?? 0;
  const total = activeSummary?.total_combined_bytes ?? totalRx + totalTx;

  const rxNum = total > 0 ? (totalRx / total) * 100 : 0;
  const txNum = total > 0 ? (totalTx / total) * 100 : 0;

  const activeHoursCount = hourly.filter((b) => b > 0).length;
  const hourlyAvg = activeHoursCount > 0 ? total / activeHoursCount : 0;
  const topApps = filteredApps.slice(0, 6);
  const appsTotal = filteredApps.reduce((acc, app) => acc + app.total_bytes, 0) || total || 1;
  const periodLabel = FILTER_LABELS[filter] || 'Today';

  const activeHourIndex = hoveredHour !== null ? hoveredHour : peakHour;
  const activeHourBytes = hourly[activeHourIndex] || 0;

  const segmentTotals = DAY_SEGMENTS.map((seg) => ({
    ...seg,
    bytes: hourly.slice(seg.start, seg.end).reduce((sum, b) => sum + b, 0),
  }));
  const maxSegmentBytes = Math.max(...segmentTotals.map((s) => s.bytes), 1);

  return (
    <div className="space-y-4">
      {/* 0. Key Analytics Summary Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: `Total Volume (${periodLabel})`,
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
            <div className="flex items-center justify-between text-[11px] text-[var(--win-text-secondary)] gap-2">
              <span className="truncate">{item.label}</span>
              <span className="shrink-0">{item.icon}</span>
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
        subtitle={`Hover any bar to inspect hourly volume and share • ${periodLabel}`}
        action={
          <div className="px-3 py-1 rounded-[8px] bg-[var(--win-layer)] border border-[var(--win-stroke)] text-[12px] font-mono tabular-nums">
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
        <div className="relative h-56 pt-6">
          {/* Reference Grid Lines */}
          <div className="absolute inset-x-0 top-6 bottom-6 flex flex-col justify-between pointer-events-none">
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

          <div className="relative h-full flex items-end justify-between gap-1.5 pb-6">
            {hourly.map((bytes, hour) => {
              const heightPct = bytes > 0 ? Math.max(4, (bytes / maxHourBytes) * 100) : 2;
              const isPeak = hour === peakHour && bytes > 0;
              const isHovered = hour === hoveredHour;

              return (
                <button
                  key={hour}
                  type="button"
                  onClick={() => setHoveredHour(hour === hoveredHour ? null : hour)}
                  onMouseEnter={() => setHoveredHour(hour)}
                  onMouseLeave={() => setHoveredHour(null)}
                  onFocus={() => setHoveredHour(hour)}
                  onBlur={() => setHoveredHour(null)}
                  aria-label={`${formatHour(hour)}: ${formatBytes(bytes)}${total > 0 ? ` (${formatPercentage(bytes, total)})` : ''}`}
                  className="flex-1 flex flex-col items-center h-full justify-end cursor-pointer relative group rounded-[4px] outline-none"
                >
                  <div
                    className="w-full rounded-t-[4px] transition-all duration-150"
                    style={{
                      height: `${heightPct}%`,
                      background: isHovered
                        ? 'var(--win-accent-hover)'
                        : isPeak
                          ? 'var(--win-accent)'
                          : bytes > 0
                            ? 'linear-gradient(180deg, color-mix(in srgb, var(--win-accent) 70%, transparent) 0%, color-mix(in srgb, var(--win-accent) 28%, transparent) 100%)'
                            : 'var(--win-subtle)',
                      opacity: isHovered || isPeak ? 1 : bytes > 0 ? 0.9 : 0.4,
                    }}
                  />
                  {hour % 3 === 0 && (
                    <span className="absolute -bottom-5 text-[10px] font-mono text-[var(--win-text-tertiary)]">
                      {hour}h
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time-of-Day Breakdown Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3.5 mt-3 border-t border-[var(--win-stroke)]">
          {segmentTotals.map((seg) => {
            const pct = total > 0 ? (seg.bytes / total) * 100 : 0;
            const isTop = seg.bytes > 0 && seg.bytes === maxSegmentBytes;
            return (
              <div
                key={seg.label}
                className="p-2.5 rounded-[12px] bg-[var(--win-subtle)] border border-[var(--win-stroke)] space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={isTop ? 'font-semibold text-[var(--win-text-primary)]' : 'text-[var(--win-text-secondary)]'}>
                    {seg.label}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--win-text-tertiary)]">
                    {seg.range}
                  </span>
                </div>
                <div className="text-[12px] font-semibold font-mono tabular-nums">
                  {formatBytes(seg.bytes)}{' '}
                  <span className="text-[10px] font-normal text-[var(--win-text-tertiary)]">
                    ({pct.toFixed(0)}%)
                  </span>
                </div>
                <WinUIProgressBar value={pct} tone={isTop ? 'accent' : 'success'} />
              </div>
            );
          })}
        </div>
      </WinUICard>

      {/* 2. Direction Split Donut + Top App Share */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <WinUICard title="Traffic Direction Split" subtitle={`Inbound vs outbound (${periodLabel})`}>
          <div className="flex flex-col sm:flex-row items-center gap-5 mt-1">
            <TrafficDonutChart
              rxBytes={totalRx}
              txBytes={totalTx}
              rxColor="var(--win-accent)"
              txColor="var(--win-success)"
              trackColor="var(--win-subtle)"
              sizeClass="w-28 h-28"
              radius={44}
            />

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

        <WinUICard title="Top App Usage Share" subtitle={`Click an app to inspect details • ${periodLabel}`}>
          {topApps.length === 0 ? (
            <div className="py-8 text-center text-[12px] text-[var(--win-text-tertiary)]">
              No per-app traffic recorded yet
            </div>
          ) : (
            <div className="space-y-2 mt-1">
              {topApps.map((app) => {
                const pct = Math.min(100, (app.total_bytes / appsTotal) * 100);
                return (
                  <button
                    key={app.package_name}
                    type="button"
                    onClick={() => onSelectApp?.(app)}
                    className="w-[calc(100%+1rem)] text-left p-2 -mx-2 rounded-[8px] hover:bg-[var(--win-subtle)] transition-colors space-y-1.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <AppIcon
                          packageName={app.package_name}
                          appName={app.app_name}
                          initialIcon={app.icon_base64}
                          className="w-6 h-6 rounded-[8px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] text-[10px] shrink-0"
                          fallbackColor="var(--win-accent)"
                        />
                        <span className="font-medium truncate">{app.app_name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--win-text-secondary)] shrink-0 tabular-nums">
                        {formatBytes(app.total_bytes)} • {pct.toFixed(1)}%
                      </span>
                    </div>
                    <WinUIProgressBar value={pct} tone="accent" />
                  </button>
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
              className="p-3 rounded-[12px] bg-[var(--win-layer)] border border-[var(--win-stroke)] flex items-center justify-between gap-3 text-[12px]"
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
              <div className="flex flex-col items-end gap-1 shrink-0">
                <span className="font-mono font-semibold tabular-nums">
                  {formatBytes(iface.total_bytes)}
                </span>
                <span
                  className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold"
                  style={{
                    backgroundColor: iface.is_up
                      ? 'color-mix(in srgb, var(--win-success) 16%, transparent)'
                      : 'var(--win-subtle)',
                    color: iface.is_up ? 'var(--win-success)' : 'var(--win-text-tertiary)',
                  }}
                >
                  {iface.is_up ? 'Online' : 'Offline'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </WinUICard>
    </div>
  );
};
