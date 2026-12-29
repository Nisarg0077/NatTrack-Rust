import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  PieChart,
  Activity,
  AlertTriangle,
  ShieldAlert,
  Calendar,
} from 'lucide-react';
import { WinUICard, WinUIButton, WinUIProgressBar } from './WinUIComponents';
import { AnimatedCounter } from '../../components/common/AnimatedCounter';
import { UsageAreaChart } from '../../components/common/UsageAreaChart';
import { MiniSparkline } from '../../components/common/MiniSparkline';
import {
  ChartWindowFilter,
  sliceHourlyWindow,
  type ChartWindow,
} from '../../components/common/ChartWindowFilter';
import { AppIcon } from '../../components/common/AppIcon';
import { formatBitsPerSec, formatBytes } from '../../utils/formatters';
import type {
  DashboardPayload,
  DailyTelemetry,
  AppUsage,
  DateRangeFilter,
} from '../../types/telemetry';

export interface WinUIDashboardProps {
  data: DashboardPayload | null;
  filteredSummary?: DailyTelemetry | null;
  apps?: AppUsage[];
  filter: DateRangeFilter;
  rxHistory?: number[];
  txHistory?: number[];
  onSelectApp: (app: AppUsage) => void;
  onViewAllApps: () => void;
  monthlyLimitMb?: number | null;
  alertThresholdPercent?: number | null;
}

const FILTER_LABELS: Record<DateRangeFilter, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
};

export const WinUIDashboard: React.FC<WinUIDashboardProps> = ({
  data,
  filteredSummary,
  apps,
  filter,
  rxHistory = [],
  txHistory = [],
  onSelectApp,
  onViewAllApps,
  monthlyLimitMb = 51200,
  alertThresholdPercent = 85,
}) => {
  const [chartWindow, setChartWindow] = useState<ChartWindow>('24h');

  if (!data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <WinUICard key={i} className="h-[88px] opacity-60" />
          ))}
        </div>
        <WinUICard className="h-[74px] opacity-50" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <WinUICard className="lg:col-span-7 h-[280px] opacity-50" />
          <WinUICard className="lg:col-span-5 h-[280px] opacity-50" />
        </div>
      </div>
    );
  }

  const isToday = filter === 'today';
  const rxSpeed = formatBitsPerSec(data?.speed.current_rx_bps ?? 0);
  const txSpeed = formatBitsPerSec(data?.speed.current_tx_bps ?? 0);

  const activeSummary = !isToday && filteredSummary ? filteredSummary : data?.daily_summary;
  const activeAppsList = !isToday && apps ? apps : data?.top_apps ?? [];

  const totalBytes = activeSummary?.total_combined_bytes ?? 0;
  const rxBytes = activeSummary?.total_rx_bytes ?? 0;
  const txBytes = activeSummary?.total_tx_bytes ?? 0;
  const peakHour = activeSummary?.peak_hour ?? 0;
  const activeAppsCount = activeAppsList.length;
  const topApps = activeAppsList.slice(0, 5);
  const activeInterface = data?.active_interface || 'Ethernet / Wi-Fi';
  const chartSlice = sliceHourlyWindow(activeSummary?.hourly_distribution ?? [], chartWindow);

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

  const kpiCards = [
    {
      label: isToday ? 'Live Download Rate' : 'Total Downloaded',
      value: isToday ? `${rxSpeed.value} ${rxSpeed.unit}` : formatBytes(rxBytes),
      numeric: isToday ? data?.speed.current_rx_bps ?? 0 : rxBytes,
      icon: <ArrowDownCircle size={16} style={{ color: 'var(--win-accent)' }} />,
      sparkline: isToday ? rxHistory : undefined,
      sparkColor: 'var(--win-accent)',
    },
    {
      label: isToday ? 'Live Upload Rate' : 'Total Uploaded',
      value: isToday ? `${txSpeed.value} ${txSpeed.unit}` : formatBytes(txBytes),
      numeric: isToday ? data?.speed.current_tx_bps ?? 0 : txBytes,
      icon: <ArrowUpCircle size={16} style={{ color: 'var(--win-success)' }} />,
      sparkline: isToday ? txHistory : undefined,
      sparkColor: 'var(--win-success)',
    },
    {
      label: `↓ ${formatBytes(rxBytes)}  •  ↑ ${formatBytes(txBytes)}`,
      value: formatBytes(totalBytes),
      numeric: totalBytes,
      icon: <PieChart size={16} style={{ color: 'var(--win-accent)' }} />,
      sparkline: undefined,
      sparkColor: 'var(--win-accent)',
    },
    {
      label: `${activeAppsCount} Active Apps • Peak ${peakHour.toString().padStart(2, '0')}:00`,
      value: activeInterface,
      numeric: null,
      icon: <Activity size={16} style={{ color: 'var(--win-warning)' }} />,
      sparkline: undefined,
      sparkColor: 'var(--win-warning)',
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. Top KPI Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((kpi, idx) => (
          <WinUICard key={idx} interactive className="flex flex-col justify-between gap-1.5">
            <div className="flex items-center gap-2">
              {kpi.icon}
              <span className="text-[12px] text-[var(--win-text-secondary)] truncate">
                {kpi.label}
              </span>
            </div>
            <div className="text-[20px] font-semibold tracking-tight text-[var(--win-text-primary)] truncate tabular-nums">
              {kpi.numeric !== null ? (
                <AnimatedCounter value={kpi.numeric} formatter={() => kpi.value} />
              ) : (
                kpi.value
              )}
            </div>
            {kpi.sparkline && (
              <MiniSparkline data={kpi.sparkline} color={kpi.sparkColor} height={24} className="mt-0.5" />
            )}
          </WinUICard>
        ))}
      </div>

      {/* 2. Monthly Data Quota Card */}
      <WinUICard>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {isOverQuota ? (
              <ShieldAlert size={16} style={{ color: 'var(--win-critical)' }} />
            ) : isNearQuota ? (
              <AlertTriangle size={16} style={{ color: 'var(--win-warning)' }} />
            ) : (
              <Calendar size={16} style={{ color: 'var(--win-accent)' }} />
            )}
            <div>
              <span className="text-[13px] font-semibold text-[var(--win-text-primary)]">
                Monthly Data Quota
              </span>
              <span className="text-[12px] text-[var(--win-text-secondary)] ml-2">
                {!hasQuotaLimit
                  ? 'Unlimited tracking (no cap set)'
                  : isOverQuota
                    ? 'Quota exceeded'
                    : isNearQuota
                      ? `Approaching ${rawThreshold}% warning threshold`
                      : `${daysRemaining} days remaining in cycle`}
              </span>
            </div>
          </div>

          <div className="text-[12px] font-mono text-[var(--win-text-secondary)] tabular-nums">
            <strong className="text-[var(--win-text-primary)]">{formatBytes(monthlyUsedBytes)}</strong>
            {hasQuotaLimit ? ` / ${formatBytes(monthlyLimitBytes)} (${quotaPercent.toFixed(1)}%)` : ' • No Limit'}
          </div>
        </div>

        {hasQuotaLimit && (
          <WinUIProgressBar
            value={quotaPercent}
            tone={isOverQuota ? 'critical' : isNearQuota ? 'warning' : 'accent'}
          />
        )}
      </WinUICard>

      {/* 3. Main 2-Pane Split: Usage Trends + Top Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <WinUICard
          className="lg:col-span-7 space-y-3"
          title="Bandwidth Trends"
          subtitle={`${chartSlice.label} • ${formatBytes(chartSlice.total)} • ${FILTER_LABELS[filter]}`}
          action={
            <ChartWindowFilter
              value={chartWindow}
              onChange={setChartWindow}
              variant="windows"
            />
          }
        >
          <UsageAreaChart
            dataPoints={chartSlice.points}
            accentColor="var(--win-accent)"
            gradientId="winuiAreaGrad"
            height={210}
          />
        </WinUICard>

        <WinUICard
          className="lg:col-span-5 flex flex-col"
          title="Top Applications"
          subtitle="Highest bandwidth consumers"
          action={
            <WinUIButton variant="subtle" onClick={onViewAllApps} className="text-[12px] py-1 px-2.5">
              View All →
            </WinUIButton>
          }
        >
          <div className="divide-y divide-[var(--win-stroke)] -mx-4 px-4 overflow-y-auto max-h-[240px]">
            {topApps.length > 0 ? (
              topApps.map((app) => {
                const appTotal = app.rx_bytes + app.tx_bytes;
                const pct = totalBytes > 0 ? Math.min(100, (appTotal / totalBytes) * 100) : 0;
                return (
                  <button
                    key={app.package_name}
                    type="button"
                    onClick={() => onSelectApp(app)}
                    className="w-[calc(100%+1rem)] text-left py-2.5 px-2 -mx-2 rounded-[8px] hover:bg-[var(--win-subtle)] transition-colors cursor-pointer block"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <AppIcon
                          packageName={app.package_name}
                          appName={app.app_name}
                          initialIcon={app.icon_base64}
                          className="w-8 h-8 rounded-[8px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] text-[12px]"
                          fallbackColor="var(--win-accent)"
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--win-text-primary)] truncate">
                            {app.app_name}
                          </div>
                          <div className="text-[11px] text-[var(--win-text-tertiary)] truncate">
                            {pct.toFixed(1)}% of total
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-[12px] font-semibold text-[var(--win-text-primary)]">
                          {formatBytes(appTotal)}
                        </div>
                        <div className="text-[11px] text-[var(--win-text-tertiary)]">
                          ↓ {formatBytes(app.rx_bytes)} • ↑ {formatBytes(app.tx_bytes)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="py-10 px-4 text-center text-[12px] text-[var(--win-text-secondary)]">
                {isToday
                  ? 'No network activity recorded yet today.'
                  : `No traffic recorded for ${FILTER_LABELS[filter]} yet — keep NetTrack running to build history.`}
              </div>
            )}
          </div>
        </WinUICard>
      </div>
    </div>
  );
};
