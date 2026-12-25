import React from 'react';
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
  onSelectApp,
  onViewAllApps,
  monthlyLimitMb = 51200,
  alertThresholdPercent = 85,
  androidPermissions,
}) => {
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

  const formatPeakRange = (hour: number) => {
    if (hour < 0 || hour >= 24) return 'N/A';
    const start = hour.toString().padStart(2, '0');
    const end = ((hour + 1) % 24).toString().padStart(2, '0');
    return `${start}:00–${end}:00`;
  };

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
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
            Total Network Usage • {FILTER_LABELS[filter]}
          </span>
          <span
            className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5"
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
            className="p-3 rounded-[18px] flex flex-col items-center text-center"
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
          </div>

          <div
            className="p-3 rounded-[18px] flex flex-col items-center text-center"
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
          </div>

          <div
            className="p-3 rounded-[18px] flex flex-col items-center text-center"
            style={{
              backgroundColor: 'var(--m3-surface-container-low)',
              color: 'var(--m3-on-surface)',
            }}
          >
            <Clock size={17} style={{ color: 'var(--m3-success)' }} />
            <span className="text-[11px] font-bold mt-1.5 tabular-nums truncate w-full">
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
                      : `${quotaPercent.toFixed(1)}% of ${formatBytes(monthlyLimitBytes)}`}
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
      <M3Card tone="low" className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Usage Trends</h3>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              24-hour distribution curve • {FILTER_LABELS[filter]}
            </p>
          </div>
        </div>
        <UsageAreaChart
          dataPoints={activeSummary?.hourly_distribution ?? []}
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
              className="py-8 text-center text-xs"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              No network activity recorded for this timeframe.
            </div>
          )}
        </div>
      </M3Card>
    </div>
  );
};
