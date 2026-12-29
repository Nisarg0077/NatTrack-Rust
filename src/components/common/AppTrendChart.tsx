import React, { useState, useEffect } from 'react';
import { formatBytes } from '../../utils/formatters';

export interface AppTrendStats {
  total7d: number;
  avgDaily: number;
  peakBytes: number;
  peakIndex: number;
  peakLabel: string;
  hasData: boolean;
}

export function getTrendDayLabel(index: number, total: number): string {
  if (index === total - 1) return 'Today';
  const d = new Date();
  d.setDate(d.getDate() - (total - 1 - index));
  return d.toLocaleDateString(undefined, { weekday: 'short' });
}

export function computeAppTrendStats(trend: number[]): AppTrendStats {
  if (trend.length === 0) {
    return {
      total7d: 0,
      avgDaily: 0,
      peakBytes: 0,
      peakIndex: 0,
      peakLabel: 'Today',
      hasData: false,
    };
  }
  const total7d = trend.reduce((sum, v) => sum + v, 0);
  let peakBytes = 0;
  let peakIndex = trend.length - 1;
  trend.forEach((v, idx) => {
    if (v >= peakBytes) {
      peakBytes = v;
      peakIndex = idx;
    }
  });
  return {
    total7d,
    avgDaily: total7d / trend.length,
    peakBytes,
    peakIndex,
    peakLabel: getTrendDayLabel(peakIndex, trend.length),
    hasData: total7d > 0,
  };
}

export interface AppTrendChartProps {
  trend: number[];
  variant: 'windows' | 'android';
}

export const AppTrendChart: React.FC<AppTrendChartProps> = ({ trend, variant }) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
  }, [trend]);

  const stats = computeAppTrendStats(trend);
  const scaleMax = stats.peakBytes > 0 ? stats.peakBytes : 1;
  const activeIdx = selectedIdx !== null && selectedIdx < trend.length ? selectedIdx : null;

  const accentVar = variant === 'android' ? 'var(--m3-primary)' : 'var(--win-accent)';
  const secondaryText =
    variant === 'android' ? 'var(--m3-on-surface-variant)' : 'var(--win-text-secondary)';
  const primaryText = variant === 'android' ? 'var(--m3-on-surface)' : 'var(--win-text-primary)';
  const trackBg =
    variant === 'android' ? 'var(--m3-surface-container-highest)' : 'var(--win-subtle)';
  const barRadius = variant === 'android' ? 'rounded-full' : 'rounded-t-[4px]';

  return (
    <div className="space-y-3">
      {/* Header row with live hover/tap readout */}
      <div className="flex justify-between items-center text-[12px]">
        <span className="font-semibold" style={{ color: primaryText }}>
          7-Day Usage History
        </span>
        <span className="text-[11px] font-mono tabular-nums" style={{ color: secondaryText }}>
          {activeIdx !== null
            ? `${getTrendDayLabel(activeIdx, trend.length)}: ${formatBytes(trend[activeIdx])}`
            : `Peak: ${stats.peakLabel} • ${formatBytes(stats.peakBytes)}`}
        </span>
      </div>

      {/* Bar Chart */}
      {stats.hasData ? (
        <div className="h-24 flex items-end justify-between gap-2">
          {trend.map((bytes, idx) => {
            const isToday = idx === trend.length - 1;
            const isSelected = activeIdx === idx;
            const heightPct = bytes > 0 ? Math.max(7, (bytes / scaleMax) * 100) : 0;
            const label = getTrendDayLabel(idx, trend.length);
            return (
              <button
                key={idx}
                type="button"
                onMouseEnter={() => setSelectedIdx(idx)}
                onMouseLeave={() => setSelectedIdx(null)}
                onFocus={() => setSelectedIdx(idx)}
                onBlur={() => setSelectedIdx(null)}
                onClick={() => setSelectedIdx(isSelected ? null : idx)}
                aria-label={`${label}: ${formatBytes(bytes)}`}
                aria-pressed={isSelected}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-current"
                title={`${label}: ${formatBytes(bytes)}`}
              >
                <div
                  className={`w-full flex-1 flex items-end overflow-hidden ${
                    variant === 'android' ? 'rounded-full' : 'rounded-[5px]'
                  }`}
                  style={{ backgroundColor: trackBg }}
                >
                  {heightPct > 0 && (
                    <div
                      className={`w-full ${barRadius} transition-all duration-200`}
                      style={{
                        height: `${heightPct}%`,
                        background:
                          isToday || isSelected
                            ? accentVar
                            : `linear-gradient(180deg, ${accentVar} 0%, color-mix(in srgb, ${accentVar} 45%, transparent) 100%)`,
                        opacity: activeIdx !== null && !isSelected ? 0.55 : isToday ? 1 : 0.88,
                      }}
                    />
                  )}
                </div>
                <span
                  className="text-[10px] font-medium tabular-nums"
                  style={{
                    color: isToday || isSelected ? primaryText : secondaryText,
                    opacity: isToday || isSelected ? 1 : 0.72,
                  }}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div
          className="h-20 flex items-center justify-center text-[12px]"
          style={{ color: secondaryText, opacity: 0.75 }}
        >
          No historical usage recorded in the last 7 days
        </div>
      )}

      {/* 7-Day Compact Stats Strip */}
      <div
        className="grid grid-cols-3 gap-2 pt-2.5 text-center border-t"
        style={{
          borderColor:
            variant === 'android'
              ? 'color-mix(in srgb, var(--m3-outline-variant) 35%, transparent)'
              : 'var(--win-stroke)',
        }}
      >
        <div>
          <div className="text-[10px]" style={{ color: secondaryText }}>
            7-Day Total
          </div>
          <div className="text-[11.5px] font-semibold tabular-nums mt-0.5" style={{ color: primaryText }}>
            {formatBytes(stats.total7d)}
          </div>
        </div>
        <div>
          <div className="text-[10px]" style={{ color: secondaryText }}>
            Daily Avg
          </div>
          <div className="text-[11.5px] font-semibold tabular-nums mt-0.5" style={{ color: primaryText }}>
            {formatBytes(stats.avgDaily)}
          </div>
        </div>
        <div>
          <div className="text-[10px]" style={{ color: secondaryText }}>
            Peak Day
          </div>
          <div className="text-[11.5px] font-semibold tabular-nums mt-0.5" style={{ color: accentVar }}>
            {stats.hasData ? stats.peakLabel : '—'}
          </div>
        </div>
      </div>
    </div>
  );
};
