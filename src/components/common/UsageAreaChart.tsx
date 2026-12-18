import React from 'react';
import { formatBytes } from '../../utils/formatters';

export interface UsageAreaChartProps {
  dataPoints: number[];
  accentColor?: string;
  gradientId?: string;
  height?: number;
}

/**
 * Lightweight, GPU-friendly SVG Bezier Area Chart
 * Shared across WinUI 3 and Material 3 Expressive views with zero heavy canvas overhead.
 */
export const UsageAreaChart: React.FC<UsageAreaChartProps> = ({
  dataPoints: rawPoints,
  accentColor = '#0078D4',
  gradientId = 'usageAreaGrad',
  height = 148,
}) => {
  const dataPoints = rawPoints.length > 0 ? rawPoints : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...dataPoints, 1024 * 1024);

  const width = 360;
  const paddingX = 10;
  const paddingY = 16;
  const graphWidth = width - paddingX * 2;
  const graphHeight = height - paddingY * 2;

  const points = dataPoints.map((val, idx) => {
    const x = paddingX + (idx / Math.max(1, dataPoints.length - 1)) * graphWidth;
    const y = height - paddingY - (val / maxVal) * graphHeight;
    return { x, y, val };
  });

  let linePath = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cp1x = p0.x + (p1.x - p0.x) / 2;
    const cp1y = p0.y;
    const cp2x = p0.x + (p1.x - p0.x) / 2;
    const cp2y = p1.y;
    linePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;

  return (
    <div className="relative w-full" style={{ height }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Reference Grid */}
        <line
          x1={paddingX}
          y1={paddingY}
          x2={width - paddingX}
          y2={paddingY}
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeDasharray="3 3"
        />
        <line
          x1={paddingX}
          y1={height / 2}
          x2={width - paddingX}
          y2={height / 2}
          stroke="currentColor"
          strokeOpacity="0.08"
          strokeDasharray="3 3"
        />
        <line
          x1={paddingX}
          y1={height - paddingY}
          x2={width - paddingX}
          y2={height - paddingY}
          stroke="currentColor"
          strokeOpacity="0.12"
        />

        <path d={areaPath} fill={`url(#${gradientId})`} />

        <path
          d={linePath}
          fill="none"
          stroke={accentColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((pt, i) => (
          <circle
            key={i}
            cx={pt.x}
            cy={pt.y}
            r="3"
            fill="var(--surface-card, #1e1e1e)"
            stroke={accentColor}
            strokeWidth="2"
          />
        ))}
      </svg>

      <div
        className="absolute top-1 right-2 px-2 py-0.5 rounded text-[10px] font-mono opacity-80"
        style={{ backgroundColor: 'var(--surface-subtle, rgba(128,128,128,0.15))' }}
      >
        Peak: <strong>{formatBytes(maxVal)}</strong>
      </div>
    </div>
  );
};
