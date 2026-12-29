import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { TelemetryMetadata } from '../../types/telemetry';

export interface TelemetryStatusBadgeProps {
  metadata?: TelemetryMetadata | null;
  variant?: 'windows' | 'android';
  compact?: boolean;
}

export const TelemetryStatusBadge: React.FC<TelemetryStatusBadgeProps> = ({
  metadata,
  variant = 'windows',
  compact = false,
}) => {
  if (!metadata) return null;

  const isPartial = metadata.is_partial;
  const isEtw = metadata.source === 'win32-etw' && !metadata.is_estimated;
  const isAndroidMeasured = metadata.source === 'android-trafficstats' && !metadata.is_estimated;
  const isEstimated = metadata.is_estimated;

  const label = isPartial
    ? 'Partial'
    : isEtw
      ? 'ETW Exact'
      : isAndroidMeasured
        ? 'Measured'
        : isEstimated
          ? 'Estimated'
          : 'Live';

  const title = isPartial
    ? 'One or more network probes failed during the latest sample; preserving last known good data.'
    : isEtw
      ? 'Exact per-process byte counters via elevated Windows ETW.'
      : isAndroidMeasured
        ? 'Directly measured via Android TrafficStats / NetworkStatsManager.'
        : 'Per-app Windows usage estimated from active socket counts. Run as Administrator for exact ETW counters.';

  const colorVar = isPartial
    ? variant === 'android'
      ? 'var(--m3-warning)'
      : 'var(--win-warning)'
    : isEtw || isAndroidMeasured
      ? variant === 'android'
        ? 'var(--m3-success)'
        : 'var(--win-success)'
      : variant === 'android'
        ? 'var(--m3-primary)'
        : 'var(--win-accent)';

  const Icon = isPartial ? AlertTriangle : isEtw || isAndroidMeasured ? CheckCircle2 : Info;

  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[9.5px]' : 'px-2.5 py-0.5 text-[10.5px]'
      }`}
      style={{
        color: colorVar,
        backgroundColor: `color-mix(in srgb, ${colorVar} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${colorVar} 30%, transparent)`,
      }}
    >
      <Icon size={compact ? 10 : 11} />
      <span>{label}</span>
    </span>
  );
};
