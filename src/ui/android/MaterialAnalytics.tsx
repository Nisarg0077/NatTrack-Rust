import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle, Activity, Flame, Layers, Clock } from 'lucide-react';
import { M3Card, M3LinearProgress } from './MaterialComponents';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type { AppUsage, DashboardPayload, DateRangeFilter } from '../../types/telemetry';

export interface MaterialAnalyticsProps {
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

export const MaterialAnalytics: React.FC<MaterialAnalyticsProps> = ({
  data,
  apps,
  filter = 'today',
}) => {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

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
  const topApps = filteredApps.slice(0, 5);
  const appsTotal = topApps.reduce((acc, app) => acc + app.total_bytes, 0) || total || 1;
  const periodLabel = FILTER_LABELS[filter] || 'Today';

  const activeHour = selectedHour !== null ? selectedHour : peakHour;
  const activeBytes = hourly[activeHour] || 0;

  // SVG Donut math
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const rxDash = total > 0 ? (rxNum / 100) * circumference : circumference * 0.5;
  const txDash = total > 0 ? (txNum / 100) * circumference : 0;

  return (
    <div className="space-y-4">
      {/* 0. Compact KPI Summary Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {[
          {
            label: 'Total Volume',
            value: formatBytes(total),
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
            icon: <Layers size={14} style={{ color: 'var(--m3-success)' }} />,
          },
          {
            label: 'Active Hours',
            value: `${activeHoursCount} / 24h`,
            icon: <Clock size={14} style={{ color: 'var(--m3-primary)' }} />,
          },
        ].map((item) => (
          <M3Card key={item.label} tone="low" className="p-3.5 space-y-1">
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
            {item.sub && (
              <div className="text-[10px] font-mono opacity-75 truncate">{item.sub}</div>
            )}
          </M3Card>
        ))}
      </div>

      {/* 1. 24-Hour Expressive Pill Bar Chart */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">24-Hour Distribution</h3>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              Tap any bar for volume &amp; daily share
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
                className="flex-1 flex flex-col items-center gap-1 h-full justify-end cursor-pointer"
              >
                <div
                  className="w-full rounded-full transition-all duration-200"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: isSelected
                      ? 'var(--m3-primary)'
                      : bytes > 0
                        ? 'var(--m3-surface-container-highest)'
                        : 'var(--m3-surface-container)',
                  }}
                />
                {hour % 4 === 0 && (
                  <span
                    className="text-[9px] font-mono"
                    style={{
                      color: isSelected ? 'var(--m3-primary)' : 'var(--m3-on-surface-variant)',
                    }}
                  >
                    {hour}h
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {total > 0 && (
          <div
            className="text-[11px] text-right font-mono"
            style={{ color: 'var(--m3-on-surface-variant)' }}
          >
            Share of daily total: <strong>{formatPercentage(activeBytes, total)}</strong>
          </div>
        )}
      </M3Card>

      {/* 2. Direction Split Donut Ring */}
      <M3Card tone="low" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Traffic Direction Split</h3>
          <span className="text-[11px] font-mono opacity-75">{periodLabel}</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative w-24 h-24 shrink-0">
            <svg viewBox="0 0 108 108" className="w-full h-full -rotate-90">
              <circle
                cx="54"
                cy="54"
                r={radius}
                fill="none"
                stroke="var(--m3-surface-container-highest)"
                strokeWidth="12"
              />
              {total > 0 && (
                <>
                  <circle
                    cx="54"
                    cy="54"
                    r={radius}
                    fill="none"
                    stroke="var(--m3-primary)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${rxDash} ${circumference}`}
                  />
                  <circle
                    cx="54"
                    cy="54"
                    r={radius}
                    fill="none"
                    stroke="var(--m3-success)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={`${txDash} ${circumference}`}
                    strokeDashoffset={-rxDash}
                  />
                </>
              )}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[9px] opacity-70">Total</span>
              <span className="text-[11px] font-bold font-mono tabular-nums">
                {formatBytes(total)}
              </span>
            </div>
          </div>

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
          <div className="space-y-2.5">
            {topApps.map((app) => {
              const pct = Math.min(100, (app.total_bytes / appsTotal) * 100);
              return (
                <div key={app.package_name} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{app.app_name}</span>
                    <span
                      className="font-mono text-[11px] shrink-0 tabular-nums"
                      style={{ color: 'var(--m3-on-surface-variant)' }}
                    >
                      {formatBytes(app.total_bytes)} • {pct.toFixed(1)}%
                    </span>
                  </div>
                  <M3LinearProgress value={pct} tone="primary" />
                </div>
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
            <span className="font-mono font-bold shrink-0">{formatBytes(iface.total_bytes)}</span>
          </div>
        ))}
      </M3Card>
    </div>
  );
};
