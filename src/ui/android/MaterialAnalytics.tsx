import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle, Activity, Flame, Layers, Clock } from 'lucide-react';
import { M3Card, M3LinearProgress } from './MaterialComponents';
import { TrafficDonutChart } from '../../components/common/TrafficDonutChart';
import { AppIcon } from '../../components/common/AppIcon';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type {
  AppUsage,
  DailyTelemetry,
  DashboardPayload,
  DateRangeFilter,
} from '../../types/telemetry';

export interface MaterialAnalyticsProps {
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

export const MaterialAnalytics: React.FC<MaterialAnalyticsProps> = ({
  data,
  filteredSummary,
  apps,
  filter = 'today',
  onSelectApp,
}) => {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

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
  const topApps = filteredApps.slice(0, 5);
  const appsTotal = filteredApps.reduce((acc, app) => acc + app.total_bytes, 0) || total || 1;
  const periodLabel = FILTER_LABELS[filter] || 'Today';

  const activeHour = selectedHour !== null ? selectedHour : peakHour;
  const activeBytes = hourly[activeHour] || 0;

  const segmentTotals = DAY_SEGMENTS.map((seg) => ({
    ...seg,
    bytes: hourly.slice(seg.start, seg.end).reduce((sum, b) => sum + b, 0),
  }));
  const maxSegmentBytes = Math.max(...segmentTotals.map((s) => s.bytes), 1);

  return (
    <div className="space-y-4">
      {/* 0. Compact KPI Summary Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {[
          {
            label: 'Total Volume',
            value: formatBytes(total),
            sub: periodLabel,
            icon: <Activity size={14} style={{ color: 'var(--m3-primary)' }} />,
          },
          {
            label: 'Peak Hour',
            value: `${formatHour(peakHour)}`,
            sub: formatBytes(hourly[peakHour] || 0),
            icon: <Flame size={14} style={{ color: 'var(--m3-warning)' }} />,
          },
          {
            label: 'Hourly Avg',
            value: formatBytes(hourlyAvg),
            sub: activeHoursCount > 0 ? 'Per active hour' : 'No traffic',
            icon: <Layers size={14} style={{ color: 'var(--m3-success)' }} />,
          },
          {
            label: 'Active Hours',
            value: `${activeHoursCount} / 24h`,
            sub: `${Math.round((activeHoursCount / 24) * 100)}% of day`,
            icon: <Clock size={14} style={{ color: 'var(--m3-primary)' }} />,
          },
        ].map((item) => (
          <M3Card key={item.label} tone="low" className="p-3.5 flex flex-col justify-between gap-1">
            <div
              className="flex items-center justify-between text-[11px]"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              <span>{item.label}</span>
              {item.icon}
            </div>
            <div className="text-sm font-bold font-mono tabular-nums truncate">
              {item.value}
            </div>
            <div className="text-[10px] font-mono opacity-75 truncate">{item.sub}</div>
          </M3Card>
        ))}
      </div>

      {/* 1. 24-Hour Expressive Pill Bar Chart */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">24-Hour Distribution</h3>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              Tap any bar • {periodLabel}
            </p>
          </div>
          <div
            className="px-3 py-1 rounded-full text-[11px] font-mono font-bold shrink-0"
            style={{
              backgroundColor: 'var(--m3-primary-container)',
              color: 'var(--m3-on-primary-container)',
            }}
          >
            {formatHour(activeHour)} • {formatBytes(activeBytes)}
          </div>
        </div>

        <div className="h-44 flex items-end justify-between gap-1 pt-4">
          {hourly.map((bytes, hour) => {
            const heightPct = bytes > 0 ? Math.max(10, (bytes / maxHourBytes) * 100) : 5;
            const isSelected = hour === activeHour;
            return (
              <button
                key={hour}
                type="button"
                onClick={() => setSelectedHour(hour)}
                className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full cursor-pointer"
                aria-label={`${formatHour(hour)}: ${formatBytes(bytes)}`}
              >
                <div className="flex-1 w-full flex items-end">
                  <div
                    className="w-full rounded-full transition-all duration-200"
                    style={{
                      height: `${heightPct}%`,
                      background: isSelected
                        ? 'var(--m3-primary)'
                        : bytes > 0
                          ? 'linear-gradient(180deg, color-mix(in srgb, var(--m3-primary) 72%, transparent) 0%, color-mix(in srgb, var(--m3-primary) 30%, transparent) 100%)'
                          : 'var(--m3-surface-container)',
                    }}
                  />
                </div>
                <span
                  className="h-4 leading-4 text-[9px] font-mono shrink-0"
                  style={{
                    color: isSelected ? 'var(--m3-primary)' : 'var(--m3-on-surface-variant)',
                  }}
                >
                  {hour % 4 === 0 ? `${hour}h` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {total > 0 && (
          <div
            className="text-[11px] text-right font-mono"
            style={{ color: 'var(--m3-on-surface-variant)' }}
          >
            Share of total: <strong>{formatPercentage(activeBytes, total)}</strong>
          </div>
        )}

        {/* Time-of-Day Breakdown */}
        <div
          className="grid grid-cols-2 gap-2 pt-3 border-t"
          style={{ borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)' }}
        >
          {segmentTotals.map((seg) => {
            const pct = total > 0 ? (seg.bytes / total) * 100 : 0;
            const isTop = seg.bytes > 0 && seg.bytes === maxSegmentBytes;
            return (
              <div
                key={seg.label}
                className="p-2.5 rounded-[14px] space-y-1.5"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={isTop ? 'font-bold' : 'font-medium opacity-80'}>
                    {seg.label}
                  </span>
                  <span
                    className="text-[9.5px] font-mono"
                    style={{ color: 'var(--m3-on-surface-variant)' }}
                  >
                    {seg.range}
                  </span>
                </div>
                <div className="text-[11.5px] font-bold font-mono tabular-nums">
                  {formatBytes(seg.bytes)}{' '}
                  <span className="text-[10px] font-normal opacity-70">({pct.toFixed(0)}%)</span>
                </div>
                <M3LinearProgress value={pct} tone={isTop ? 'primary' : 'success'} />
              </div>
            );
          })}
        </div>
      </M3Card>

      {/* 2. Direction Split Donut Ring */}
      <M3Card tone="low" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Traffic Direction Split</h3>
          <span className="text-[11px] font-mono opacity-75">{periodLabel}</span>
        </div>

        <div className="flex items-center gap-4">
          <TrafficDonutChart
            rxBytes={totalRx}
            txBytes={totalTx}
            rxColor="var(--m3-primary)"
            txColor="var(--m3-success)"
            trackColor="var(--m3-surface-container-highest)"
            sizeClass="w-24 h-24"
            radius={42}
          />

          <div className="flex-1 min-w-0 space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs gap-2">
                <span className="flex items-center gap-1.5">
                  <ArrowDownCircle size={13} style={{ color: 'var(--m3-primary)' }} />
                  Download
                </span>
                <span className="font-mono font-bold tabular-nums text-[11px]">
                  {formatBytes(totalRx)} ({formatPercentage(totalRx, total)})
                </span>
              </div>
              <M3LinearProgress value={rxNum} tone="primary" />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs gap-2">
                <span className="flex items-center gap-1.5">
                  <ArrowUpCircle size={13} style={{ color: 'var(--m3-success)' }} />
                  Upload
                </span>
                <span className="font-mono font-bold tabular-nums text-[11px]">
                  {formatBytes(totalTx)} ({formatPercentage(totalTx, total)})
                </span>
              </div>
              <M3LinearProgress value={txNum} tone="success" />
            </div>
          </div>
        </div>
      </M3Card>

      {/* 3. Top App Usage Share */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Top App Share</h3>
          <span className="text-[11px] font-mono opacity-75">{periodLabel}</span>
        </div>
        {topApps.length === 0 ? (
          <div
            className="py-4 text-center text-xs"
            style={{ color: 'var(--m3-on-surface-variant)' }}
          >
            No per-app traffic recorded yet
          </div>
        ) : (
          <div className="space-y-2">
            {topApps.map((app) => {
              const pct = Math.min(100, (app.total_bytes / appsTotal) * 100);
              return (
                <button
                  key={app.package_name}
                  type="button"
                  onClick={() => onSelectApp?.(app)}
                  className="w-full text-left p-2.5 rounded-[16px] m3-pressable space-y-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-surface-container)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <AppIcon
                        packageName={app.package_name}
                        appName={app.app_name}
                        initialIcon={app.icon_base64}
                        className="w-7 h-7 rounded-[9px] bg-[var(--m3-surface-container-high)] text-[11px] shrink-0"
                        fallbackColor="var(--m3-primary)"
                      />
                      <span className="font-semibold truncate">{app.app_name}</span>
                    </div>
                    <span
                      className="font-mono text-[11px] shrink-0 tabular-nums"
                      style={{ color: 'var(--m3-on-surface-variant)' }}
                    >
                      {formatBytes(app.total_bytes)} • {pct.toFixed(1)}%
                    </span>
                  </div>
                  <M3LinearProgress value={pct} tone="primary" />
                </button>
              );
            })}
          </div>
        )}
      </M3Card>

      {/* 4. Network Adapters */}
      <M3Card tone="low" className="space-y-2.5">
        <h3 className="text-sm font-bold">Network Interfaces</h3>
        {(data?.interfaces || []).slice(0, 3).map((iface) => (
          <div
            key={iface.name}
            className="p-3 rounded-[16px] flex items-center justify-between gap-3 text-xs"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Wifi
                size={15}
                style={{
                  color: iface.is_up ? 'var(--m3-success)' : 'var(--m3-on-surface-variant)',
                }}
              />
              <div className="min-w-0">
                <div className="font-semibold truncate">{iface.display_name || iface.name}</div>
                <div
                  className="text-[10px] font-mono truncate"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                >
                  {iface.ipv4_address || 'Active Link'}
                </div>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <span className="font-mono font-bold">{formatBytes(iface.total_bytes)}</span>
              <span
                className="px-2 py-0.5 rounded-full text-[9px] font-bold"
                style={{
                  backgroundColor: iface.is_up
                    ? 'color-mix(in srgb, var(--m3-success) 18%, transparent)'
                    : 'var(--m3-surface-container-highest)',
                  color: iface.is_up ? 'var(--m3-success)' : 'var(--m3-on-surface-variant)',
                }}
              >
                {iface.is_up ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        ))}
      </M3Card>
    </div>
  );
};
