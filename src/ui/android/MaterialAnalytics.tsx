import React, { useState } from 'react';
import { Wifi, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { M3Card, M3LinearProgress } from './MaterialComponents';
import { formatBytes, formatHour, formatPercentage } from '../../utils/formatters';
import type { DashboardPayload } from '../../types/telemetry';

export interface MaterialAnalyticsProps {
  data: DashboardPayload | null;
}

export const MaterialAnalytics: React.FC<MaterialAnalyticsProps> = ({ data }) => {
  const [selectedHour, setSelectedHour] = useState<number | null>(null);

  const hourly = data?.daily_summary.hourly_distribution || new Array(24).fill(0);
  const maxHourBytes = Math.max(...hourly, 1);
  const peakHour = data?.daily_summary.peak_hour ?? 0;

  const totalRx = data?.daily_summary.total_rx_bytes || 0;
  const totalTx = data?.daily_summary.total_tx_bytes || 0;
  const total = totalRx + totalTx;

  const rxNum = total > 0 ? (totalRx / total) * 100 : 0;
  const txNum = total > 0 ? (totalTx / total) * 100 : 0;

  const activeHour = selectedHour !== null ? selectedHour : peakHour;
  const activeBytes = hourly[activeHour] || 0;

  return (
    <div className="space-y-4">
      {/* 1. 24-Hour Expressive Pill Bar Chart */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">24-Hour Distribution</h3>
            <p className="text-[11px]" style={{ color: 'var(--m3-on-surface-variant)' }}>
              Tap any bar to inspect hourly volume
            </p>
          </div>
          <div
            className="px-3 py-1 rounded-full text-xs font-mono font-bold"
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
            const heightPct = Math.max(8, (bytes / maxHourBytes) * 100);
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
                      : 'var(--m3-surface-container-highest)',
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
      </M3Card>

      {/* 2. Direction Split */}
      <M3Card tone="low" className="space-y-4">
        <h3 className="text-sm font-bold">Traffic Direction Split</h3>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="flex items-center gap-1.5">
              <ArrowDownCircle size={14} style={{ color: 'var(--m3-primary)' }} />
              Download
            </span>
            <span className="font-mono font-bold tabular-nums">
              {formatBytes(totalRx)} ({formatPercentage(totalRx, total)})
            </span>
          </div>
          <M3LinearProgress value={rxNum} tone="primary" />
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="flex items-center gap-1.5">
              <ArrowUpCircle size={14} style={{ color: 'var(--m3-success)' }} />
              Upload
            </span>
            <span className="font-mono font-bold tabular-nums">
              {formatBytes(totalTx)} ({formatPercentage(totalTx, total)})
            </span>
          </div>
          <M3LinearProgress value={txNum} tone="success" />
        </div>
      </M3Card>

      {/* 3. Network Adapters */}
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
