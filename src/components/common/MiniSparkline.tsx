import React, { useId } from 'react';

export interface MiniSparklineProps {
  data: number[];
  color: string;
  height?: number;
  className?: string;
}

export const MiniSparkline: React.FC<MiniSparklineProps> = ({
  data,
  color,
  height = 28,
  className = '',
}) => {
  const gradId = useId().replace(/:/g, '');
  const rawPoints =
    data.length >= 2
      ? data
      : data.length === 1
        ? [data[0], data[0]]
        : [0, 0];
  const points = rawPoints.map((val) => (Number.isFinite(val) ? Math.max(0, val) : 0));
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 28;
  const width = 120;
  const pad = Math.min(2, safeHeight / 4);
  const max = points.reduce((m, v) => (v > m ? v : m), 1);

  const coords = points.map((val, idx) => {
    const x = (idx / Math.max(1, points.length - 1)) * width;
    const y = safeHeight - pad - (val / max) * (safeHeight - pad * 2);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${safeHeight} L 0 ${safeHeight} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${safeHeight}`}
      preserveAspectRatio="none"
      className={`w-full block ${className}`.trim()}
      style={{ height: safeHeight }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
