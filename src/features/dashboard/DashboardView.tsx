import React from 'react';
import { ArrowDownCircle, ArrowUpCircle, PieChart, Activity } from 'lucide-react';
import { DailySummaryCard } from '../../components/original/DailySummaryCard';
import { UsageChart } from '../../components/original/UsageChart';
import { AppUsageTile } from '../../components/original/AppUsageTile';
import { formatBitsPerSec, formatBytes } from '../../utils/formatters';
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
}) => {
  const isToday = filter === 'today';
  const rxSpeed = formatBitsPerSec(data?.speed.current_rx_bps ?? 0);
  const txSpeed = formatBitsPerSec(data?.speed.current_tx_bps ?? 0);

  const totalBytes = data?.daily_summary.total_combined_bytes ?? 0;
  const rxBytes = data?.daily_summary.total_rx_bytes ?? 0;
  const txBytes = data?.daily_summary.total_tx_bytes ?? 0;
  const peakHour = data?.daily_summary.peak_hour ?? 0;
  const activeAppsCount = data?.top_apps.length ?? 0;
  const topApps = data?.top_apps.slice(0, 5) ?? [];
  const activeInterface = data?.active_interface || 'Cellular / Wi-Fi';

  // Desktop KPI card component (1:1 with _buildKpiCard)
  const renderKpiCard = (
    icon: React.ReactNode,
    iconColor: string,
    title: string,
    subtitle: string,
    isMono = true
  ) => (
    <div className="glass-card p-4 flex-1 flex flex-col justify-between">
      <div className="flex items-center gap-2.5 mb-2">
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${iconColor}22`, color: iconColor }}
        >
          {icon}
        </div>
        <span className="text-[11px] font-semibold text-text-secondary truncate">{subtitle}</span>
      </div>
      <div className={`text-xl font-bold text-text-primary tracking-tight truncate ${isMono ? 'mono-nums' : ''}`}>
        {title}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-28 md:pb-8">
      {/* ====================================================================
          DESKTOP WORKSTATION LAYOUT (Shown on md+ screens)
          ==================================================================== */}
      <div className="hidden md:block space-y-4">
        {/* Desktop Telemetry Ribbon (4 KPI Cards 1:1 with _buildDesktopTelemetryRibbon) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {renderKpiCard(
            <ArrowDownCircle size={16} />,
            '#007AFF',
            isToday ? `${rxSpeed.value} ${rxSpeed.unit}` : formatBytes(rxBytes),
            isToday ? 'Live Download Rate' : 'Total Downloaded'
          )}
          {renderKpiCard(
            <ArrowUpCircle size={16} />,
            '#5856D6',
            isToday ? `${txSpeed.value} ${txSpeed.unit}` : formatBytes(txBytes),
            isToday ? 'Live Upload Rate' : 'Total Uploaded'
          )}
          {renderKpiCard(
            <PieChart size={16} />,
            '#34C759',
            formatBytes(totalBytes),
            `↓ ${formatBytes(rxBytes)}  •  ↑ ${formatBytes(txBytes)}`
          )}
          {renderKpiCard(
            <Activity size={16} />,
            '#FF9500',
            activeInterface,
            `${activeAppsCount} Active Apps • Peak: ${peakHour}:00`,
            false
          )}
        </div>

        {/* 2-Pane Content Area: Left Waveform Chart (flex 6), Right Top Apps (flex 5) */}
        <div className="grid grid-cols-1 lg:grid-cols-11 gap-4">
          {/* Left Pane (flex 6) */}
          <div className="lg:col-span-6">
            <UsageChart
              dailyTrend={data?.daily_summary.hourly_distribution ?? []}
            />
          </div>

          {/* Right Pane (flex 5) */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="glass-card flex-1 flex flex-col p-4">
              <div className="flex items-center justify-between mb-3 px-2">
                <h3 className="text-sm font-bold tracking-tight text-text-primary">
                  Top Data Hungry Apps
                </h3>
                <button
                  onClick={onViewAllApps}
                  className="px-2.5 py-0.5 rounded-full bg-[#2C2C2E] hover:bg-[#3A3A3C] text-[11px] font-semibold text-[#8E8E93] hover:text-white transition-colors"
                >
                  Top {topApps.length} →
                </button>
              </div>

              <div className="divide-y divide-white/[0.05] overflow-y-auto max-h-[300px]">
                {topApps.length > 0 ? (
                  topApps.map((app, index) => (
                    <AppUsageTile
                      key={app.package_name}
                      app={app}
                      totalDeviceBytes={totalBytes}
                      onSelect={onSelectApp}
                      isFirst={index === 0}
                      isLast={index === topApps.length - 1}
                    />
                  ))
                ) : (
                  <div className="py-10 text-center text-xs text-text-secondary">
                    No network activity recorded for this timeframe.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ====================================================================
          MOBILE ADAPTIVE LAYOUT (Shown on mobile screens < md)
          1:1 with lines 274-295 of dashboard_screen.dart
          ==================================================================== */}
      <div className="block md:hidden space-y-4">
        {/* 1. DailySummaryCard (Network Activity, Active Apps, Total Usage, RX/TX, Peak Hour) */}
        <DailySummaryCard
          totalBytes={totalBytes}
          rxBytes={rxBytes}
          txBytes={txBytes}
          activeAppsCount={activeAppsCount}
          peakHour={peakHour}
        />

        {/* 2. UsageChart (Usage Trends Waveform Area Chart) */}
        <UsageChart
          dailyTrend={data?.daily_summary.hourly_distribution ?? []}
        />

        {/* 3. Top Data Hungry Apps Section */}
        <div>
          <div className="flex items-center justify-between mb-2 px-1">
            <h3 className="text-base font-bold tracking-tight text-text-primary">
              Top Data Hungry Apps
            </h3>
            <button
              onClick={onViewAllApps}
              className="px-2.5 py-0.5 rounded-full bg-[#2C2C2E] hover:bg-[#3A3A3C] text-xs font-semibold text-[#8E8E93] hover:text-white transition-colors"
            >
              All Apps ({activeAppsCount}) →
            </button>
          </div>

          <div className="glass-card divide-y divide-white/[0.05] overflow-hidden">
            {topApps.length > 0 ? (
              topApps.map((app, index) => (
                <AppUsageTile
                  key={app.package_name}
                  app={app}
                  totalDeviceBytes={totalBytes}
                  onSelect={onSelectApp}
                  isFirst={index === 0}
                  isLast={index === topApps.length - 1}
                />
              ))
            ) : (
              <div className="py-8 text-center text-xs text-text-secondary">
                No network activity recorded for this timeframe.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
