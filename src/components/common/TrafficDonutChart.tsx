import React from 'react';
import { formatBytes } from '../../utils/formatters';

export interface TrafficDonutChartProps {
  rxBytes: number;
  txBytes: number;
  rxColor: string;
  txColor: string;
  trackColor: string;
  sizeClass?: string;
  radius?: number;
}

export const TrafficDonutChart: React.FC<TrafficDonutChartProps> = ({
  rxBytes,
  txBytes,
  rxColor,
  txColor,
  trackColor,
  sizeClass = 'w-24 h-24',
  radius = 42,
}) => {
  const total = rxBytes + txBytes;
  const rxPct = total > 0 ? (rxBytes / total) * 100 : 0;
  const txPct = total > 0 ? (txBytes / total) * 100 : 0;
  const viewSize = radius * 2 + 24;
  const center = viewSize / 2;
  const circumference = 2 * Math.PI * radius;
  const rxDash = total > 0 ? (rxPct / 100) * circumference : circumference * 0.5;
  const txDash = total > 0 ? (txPct / 100) * circumference : 0;

  return (
    <div className={`relative ${sizeClass} shrink-0`}>
      <svg viewBox={`0 0 ${viewSize} ${viewSize}`} className="w-full h-full -rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth="12"
        />
        {total > 0 && (
          <>
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={rxColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${rxDash} ${circumference}`}
            />
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke={txColor}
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
  );
};
