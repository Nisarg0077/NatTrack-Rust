import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Clock,
  Layers,
  AlertTriangle,
  ShieldAlert,
  Calendar,
  ShieldCheck,
} from 'lucide-react';
import { M3Card, M3LinearProgress } from './MaterialComponents';
import { AnimatedCounter } from '../../components/common/AnimatedCounter';
import { UsageAreaChart } from '../../components/common/UsageAreaChart';
import { MiniSparkline } from '../../components/common/MiniSparkline';
import {
  ChartWindowFilter,
  sliceHourlyWindow,
  type ChartWindow,
} from '../../components/common/ChartWindowFilter';
import { AppIcon } from '../../components/common/AppIcon';
import { TauriClient } from '../../services/tauri';
import { formatBytes } from '../../utils/formatters';
import type {
  DashboardPayload,
  DailyTelemetry,
  AppUsage,
  DateRangeFilter,
  AndroidPermissionsStatus,
} from '../../types/telemetry';

export interface MaterialDashboardProps {
  data: DashboardPayload | null;
  filteredSummary?: DailyTelemetry | null;
  apps?: AppUsage[];
  filter?: DateRangeFilter;
  rxHistory?: number[];
  txHistory?: number[];
  onSelectApp: (app: AppUsage) => void;
  onViewAllApps: () => void;
  monthlyLimitMb?: number | null;
  alertThresholdPercent?: number | null;
  androidPermissions?: AndroidPermissionsStatus | null;
}

const FILTER_LABELS: Record<DateRangeFilter, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
};

export const MaterialDashboard: React.FC<MaterialDashboardProps> = ({
  data,
  filteredSummary,
  apps,
  filter = 'today',
  rxHistory = [],
  txHistory = [],
  onSelectApp,
  onViewAllApps,
  monthlyLimitMb = 51200,
  alertThresholdPercent = 85,
  androidPermissions,
}) => {
  const [chartWindow, setChartWindow] = useState<ChartWindow>('24h');

  if (!data) {
    return (
      <div className="space-y-4 animate-pulse">
        <M3Card tone="primary" className="rounded-[28px] h-[210px] opacity-60" />
        <M3Card tone="low" className="h-[88px] opacity-50" />
        <M3Card tone="low" className="h-[200px] opacity-50" />
      </div>
    );
  }

  const isToday = filter === 'today';
  const activeSummary = !isToday && filteredSummary ? filteredSummary : data?.daily_summary;
  const activeAppsList = !isToday && apps ? apps : data?.top_apps ?? [];

  const totalBytes = activeSummary?.total_combined_bytes ?? 0;
  const rxBytes = activeSummary?.total_rx_bytes ?? 0;
  const txBytes = activeSummary?.total_tx_bytes ?? 0;
  const peakHour = activeSummary?.peak_hour ?? 0;
  const activeAppsCount = activeAppsList.length;
  const topApps = activeAppsList.slice(0, 5);

  const monthlyUsedBytes = data?.monthly_total_bytes ?? totalBytes;
  const rawLimitMb = monthlyLimitMb ?? 51200;
  const hasQuotaLimit = rawLimitMb > 0;
  const monthlyLimitBytes = hasQuotaLimit ? rawLimitMb * 1024 * 1024 : 0;
  const quotaPercent = hasQuotaLimit ? Math.min(100, (monthlyUsedBytes / monthlyLimitBytes) * 100) : 0;
  const rawThreshold = alertThresholdPercent ?? 85;
  const isOverQuota = hasQuotaLimit && quotaPercent >= 100;
  const isNearQuota = hasQuotaLimit && rawThreshold > 0 && quotaPercent >= rawThreshold;

  const now = new Date();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, lastDayOfMonth - now.getDate());

  const formatPeakRange = (hour: number) => {
    if (hour < 0 || hour >= 24) return 'N/A';
    const start = hour.toString().padStart(2, '0');
    const end = ((hour + 1) % 24).toString().padStart(2, '0');
    return `${start}:00–${end}:00`;
  };
  const chartSlice = sliceHourlyWindow(activeSummary?.hourly_distribution ?? [], chartWindow);

  return (
    <div className="space-y-4">
      {/* 0. Usage Access Permission Prompt (Required on Android 10+ to track other apps) */}
      {androidPermissions && !androidPermissions.usageStats && (
        <M3Card tone="tertiary" className="space-y-2.5">
          <div className="flex items-start gap-3">
            <ShieldCheck size={20} className="shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">Grant Usage Access</div>
              <p className="text-xs opacity-85 mt-0.5">
                Android requires Usage Access permission to track bandwidth used by other apps.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => TauriClient.requestAndroidUsageAccess()}
            className="w-full py-2.5 rounded-full text-xs font-bold m3-pressable cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-surface-container-lowest)',
              color: 'var(--m3-on-surface)',
            }}
          >
            Open Usage Access Settings
          </button>
        </M3Card>
      )}

      {/* 1. Expressive Hero Total Usage Card (primaryContainer) */}
      <M3Card tone="primary" className="rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider opacity-80 truncate">
            Total Network Usage • {FILTER_LABELS[filter]}
          </span>
          <span
            className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 shrink-0"
            style={{
              backgroundColor: 'var(--m3-surface-container-low)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <Layers size={12} style={{ color: 'var(--m3-primary)' }} />
            <AnimatedCounter value={activeAppsCount} /> Apps
          </span>
        </div>

        <div className="text-4xl font-extrabold tracking-tight tabular-nums">
          <AnimatedCounter value={totalBytes} formatter={(n) => formatBytes(Math.round(n))} />
        </div>

        {/* 3 Expressive Tonal Sub-Tiles */}
        <div className="grid grid-cols-3 gap-2">
          <div
            className="px-2 py-2.5 rounded-[18px] flex flex-col items-center text-center min-w-0"
            style={{
              backgroundColor: 'var(--m3-surface-container-low)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <ArrowDownCircle size={17} style={{ color: 'var(--m3-primary)' }} />
            <span className="text-xs font-bold mt-1.5 tabular-nums truncate w-full">
              <AnimatedCounter value={rxBytes} formatter={(n) => formatBytes(Math.round(n))} />
            </span>
            <span className="text-[10px] opacity-70">Download</span>
            {isToday ? (
              <MiniSparkline data={rxHistory} color="var(--m3-primary)" height={16} className="mt-1" />
            ) : (
              <div className="h-4 mt-1 flex items-center text-[9px] font-mono opacity-55">
                {FILTER_LABELS[filter]}
              </div>
            )}
          </div>

          <div
            className="px-2 py-2.5 rounded-[18px] flex flex-col items-center text-center min-w-0"
            style={{
              backgroundColor: 'var(--m3-surface-container-low)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <ArrowUpCircle size={17} style={{ color: 'var(--m3-tertiary)' }} />
            <span className="text-xs font-bold mt-1.5 tabular-nums truncate w-full">
              <AnimatedCounter value={txBytes} formatter={(n) => formatBytes(Math.round(n))} />
            </span>
            <span className="text-[10px] opacity-70">Upload</span>
            {isToday ? (
              <MiniSparkline data={txHistory} color="var(--m3-tertiary)" height={16} className="mt-1" />
            ) : (
              <div className="h-4 mt-1 flex items-center text-[9px] font-mono opacity-55">
                {FILTER_LABELS[filter]}
              </div>
            )}
          </div>

          <div
            className="px-2 py-2.5 rounded-[18px] flex flex-col items-center text-center min-w-0"
            style={{
              backgroundColor: 'var(--m3-surface-container-low)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <Clock size={17} style={{ color: 'var(--m3-success)' }} />
            <span className="text-[10.5px] font-bold mt-1.5 tabular-nums truncate w-full">
              {formatPeakRange(peakHour)}
            </span>
            <span className="text-[10px] opacity-70">Peak</span>
          </div>
        </div>
      </M3Card>

      {/* 2. Monthly Data Quota Card */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {isOverQuota ? (
              <ShieldAlert size={18} style={{ color: 'var(--m3-error)' }} />
            ) : isNearQuota ? (
              <AlertTriangle size={18} style={{ color: 'var(--m3-warning)' }} />
            ) : (
              <Calendar size={18} style={{ color: 'var(--m3-primary)' }} />
            )}
            <div>
              <div className="text-sm font-bold">Monthly Data Quota</div>
              <div className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                {!hasQuotaLimit
                  ? 'No monthly limit set'
                  : isOverQuota
                    ? 'Limit exceeded'
                    : isNearQuota
                      ? `Approaching ${rawThreshold}% threshold`
                      : `${quotaPercent.toFixed(1)}% of ${formatBytes(monthlyLimitBytes)} • ${daysRemaining}d left`}
              </div>
            </div>
          </div>
          <span className="text-xs font-mono font-bold tabular-nums">
            {formatBytes(monthlyUsedBytes)}
          </span>
        </div>

        {hasQuotaLimit && (
          <M3LinearProgress
            value={quotaPercent}
            tone={isOverQuota ? 'error' : isNearQuota ? 'warning' : 'primary'}
          />
        )}
      </M3Card>

      {/* 3. Usage Trends Chart */}
      <M3Card tone="low" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Usage Trends</h3>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              {chartSlice.label} • {formatBytes(chartSlice.total)} • {FILTER_LABELS[filter]}
            </p>
          </div>
        </div>
        <ChartWindowFilter
          value={chartWindow}
          onChange={setChartWindow}
          variant="android"
        />
        <UsageAreaChart
          dataPoints={chartSlice.points}
          accentColor="var(--m3-primary)"
          gradientId="m3AreaGrad"
          height={150}
        />
      </M3Card>

      {/* 4. Top Data Hungry Apps */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Top Applications</h3>
          <button
            type="button"
            onClick={onViewAllApps}
            className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer m3-pressable"
            style={{
              backgroundColor: 'var(--m3-secondary-container)',
              color: 'var(--m3-on-secondary-container)',
            }}
          >
            All ({activeAppsCount})
          </button>
        </div>

        <div className="space-y-2">
          {topApps.length > 0 ? (
            topApps.map((app) => {
              const appTotal = app.rx_bytes + app.tx_bytes;
              const pct = totalBytes > 0 ? Math.min(100, (appTotal / totalBytes) * 100) : 0;
              return (
                <button
                  key={app.package_name}
                  type="button"
                  onClick={() => onSelectApp(app)}
                  className="w-full text-left p-3 rounded-[18px] m3-pressable flex items-center justify-between gap-3 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-surface-container)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon
                      packageName={app.package_name}
                      appName={app.app_name}
                      initialIcon={app.icon_base64}
                      className="w-10 h-10 rounded-[14px] text-sm bg-[var(--m3-primary-container)] text-[var(--m3-on-primary-container)]"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{app.app_name}</div>
                      <div
                        className="text-[11px] tabular-nums"
                        style={{ color: 'var(--m3-on-surface-variant)' }}
                      >
                        {pct.toFixed(1)}% of traffic
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-xs font-bold">{formatBytes(appTotal)}</div>
                    <div className="text-[10px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
                      ↓ {formatBytes(app.rx_bytes)}
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div
              className="py-8 px-4 text-center text-xs"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              {isToday
                ? 'No network activity recorded yet today.'
                : `No traffic recorded for ${FILTER_LABELS[filter]} yet — keep NetTrack running to build history.`}
            </div>
          )}
        </div>
      </M3Card>
    </div>
  );
};
