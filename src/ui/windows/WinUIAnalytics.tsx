import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { WinUICard, WinUIProgressBar } from './WinUIComponents';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type { DashboardPayload } from '../../types/telemetry';

export interface WinUIAnalyticsProps {
  data: DashboardPayload | null;
}

export const WinUIAnalytics: React.FC<WinUIAnalyticsProps> = ({ data }) => {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  const hourly = data?.daily_summary.hourly_distribution || new Array(24).fill(0);
  const maxHourBytes = Math.max(...hourly, 1);
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  const totalRx = data?.daily_summary.total_rx_bytes || 0;
  const totalTx = data?.daily_summary.total_tx_bytes || 0;
  const total = totalRx + totalTx;

  const rxNum = total > 0 ? (totalRx / total) * 100 : 0;
  const txNum = total > 0 ? (totalTx / total) * 100 : 0;

  const activeHourIndex = hoveredHour !== null ? hoveredHour : peakHour;
  const activeHourBytes = hourly[activeHourIndex] || 0;

  return (
    <div className="space-y-4">
      {/* 1. 24-Hour Bandwidth Distribution */}
      <WinUICard
        title="24-Hour Bandwidth Distribution"
        subtitle="Hover any hourly bar to inspect exact traffic volume"
        action={
          <div className="px-3 py-1 rounded-[4px] bg-[var(--win-layer)] border border-[var(--win-stroke)] text-[12px] font-mono tabular-nums">
            <span className="text-[var(--win-text-secondary)]">
              {formatHour(activeHourIndex)}:{' '}
            </span>
            <strong style={{ color: 'var(--win-accent)' }}>{formatBytes(activeHourBytes)}</strong>
          </div>
        }
      >
        <div className="h-48 flex items-end justify-between gap-1.5 pt-4">
          {hourly.map((bytes, hour) => {
            const heightPct = Math.max(4, (bytes / maxHourBytes) * 100);
            const isPeak = hour === peakHour;
            const isHovered = hour === hoveredHour;

            return (
              <div
                key={hour}
                onMouseEnter={() => setHoveredHour(hour)}
                onMouseLeave={() => setHoveredHour(null)}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer"
              >
                <div
                  className="w-full rounded-t-[3px] transition-all duration-150"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: isHovered
                      ? 'var(--win-accent-hover)'
                      : isPeak
                        ? 'var(--win-accent)'
                        : 'var(--win-subtle-hover)',
                  }}
                />
                {hour % 3 === 0 && (
                  <span className="text-[10px] font-mono text-[var(--win-text-tertiary)]">
                    {hour}h
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </WinUICard>

      {/* 2. Direction Split & Hardware Adapters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <WinUICard title="Traffic Direction Split" subtitle="Inbound download vs outbound upload">
          <div className="space-y-4 mt-1">
            <div>
              <div className="flex justify-between text-[12px] mb-1.5">
                <span className="flex items-center gap-1.5 text-[var(--win-text-secondary)]">
                  <ArrowDownCircle size={14} style={{ color: 'var(--win-accent)' }} />
                  Download (Inbound)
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
                  Upload (Outbound)
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {formatBytes(totalTx)} ({formatPercentage(totalTx, total)})
                </span>
              </div>
              <WinUIProgressBar value={txNum} tone="success" />
            </div>
          </div>
        </WinUICard>

        <WinUICard title="Hardware Network Adapters" subtitle="Detected Win32 IP Helper interfaces">
          <div className="space-y-2">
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
    </div>
  );
};
