import React from 'react';
import { GlassCard } from '../../components/glass';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type { DashboardPayload } from '../../types/telemetry';

export interface AnalyticsViewProps {
  data: DashboardPayload | null;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ data }) => {
  const hourly = data?.daily_summary.hourly_distribution || new Array(24).fill(0);
  const maxHourBytes = Math.max(...hourly, 1);
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  const totalRx = data?.daily_summary.total_rx_bytes || 0;
  const totalTx = data?.daily_summary.total_tx_bytes || 0;
  const total = totalRx + totalTx;

  const rxPct = formatPercentage(totalRx, total);
  const txPct = formatPercentage(totalTx, total);

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-in fade-in duration-300">
      {/* 24-Hour Traffic Distribution Histogram */}
      <GlassCard
        title="24-Hour Bandwidth Distribution"
        subtitle={`Peak activity occurred at ${formatHour(peakHour)}`}
        action={
          <div className="text-xs font-semibold text-ios-blue">
            Peak: {formatBytes(data?.daily_summary.peak_hour_bytes || 0)}
          </div>
        }
      >
        <div className="h-44 flex items-end justify-between gap-1 pt-4 mt-2">
          {hourly.map((bytes, hour) => {
            const heightPct = Math.max(6, (bytes / maxHourBytes) * 100);
            const isPeak = hour === peakHour;
            return (
              <div key={hour} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                <div
                  className={`w-full rounded-t-sm transition-all duration-300 ${
                    isPeak
                      ? 'bg-gradient-to-t from-ios-blue to-accent-cyan shadow-glass-glow-blue'
                      : 'bg-white/15 dark:bg-white/10 hover:bg-white/30'
                  }`}
                  style={{ height: `${heightPct}%` }}
                  title={`${formatHour(hour)}: ${formatBytes(bytes)}`}
                />
                {hour % 4 === 0 && (
                  <span className="text-[9px] text-text-secondary select-none">{hour}h</span>
                )}
              </div>
            );
          })}
        </div>
      </GlassCard>

      {/* Traffic Composition Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard title="Traffic Direction Split" subtitle="Inbound vs Outbound volume">
          <div className="space-y-3 mt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-text-secondary">Download (Inbound)</span>
                <span className="font-semibold text-ios-blue">{formatBytes(totalRx)} ({rxPct})</span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/25 dark:bg-white/5 overflow-hidden">
                <div className="h-full bg-ios-blue rounded-full shadow-glass-glow-blue" style={{ width: rxPct }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-text-secondary">Upload (Outbound)</span>
                <span className="font-semibold text-ios-green">{formatBytes(totalTx)} ({txPct})</span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/25 dark:bg-white/5 overflow-hidden">
                <div className="h-full bg-ios-green rounded-full shadow-glass-glow-green" style={{ width: txPct }} />
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Efficiency & Network Health Card */}
        <GlassCard title="Network Engine Metrics" subtitle="Real-time telemetry efficiency">
          <div className="grid grid-cols-2 gap-3 mt-1">
            <div className="glass-panel p-3.5 rounded-squircle-sm">
              <span className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">Active Apps</span>
              <div className="text-xl font-extrabold text-text-primary mt-1">{data?.total_app_count || 0}</div>
            </div>
            <div className="glass-panel p-3.5 rounded-squircle-sm">
              <span className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">Adapters Online</span>
              <div className="text-xl font-extrabold text-text-primary mt-1">{data?.interfaces.filter((i) => i.is_up).length || 1}</div>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};
