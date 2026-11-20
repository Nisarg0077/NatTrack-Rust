import React, { useState } from 'react';
import { Activity } from 'lucide-react';
import { formatBytes } from '../../utils/formatters';

export interface UsageChartProps {
  dailyTrend: number[];
  weeklyTrend?: number[];
  monthlyTrend?: number[];
}

export const UsageChart: React.FC<UsageChartProps> = ({
  dailyTrend = [],
  weeklyTrend = [],
  monthlyTrend = [],
}) => {
  const [filter, setFilter] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  const currentTrend = filter === 'daily'
    ? dailyTrend
    : filter === 'weekly'
      ? (weeklyTrend.length > 0 ? weeklyTrend : dailyTrend.slice(-7))
      : (monthlyTrend.length > 0 ? monthlyTrend : dailyTrend);

  const dataPoints = currentTrend.length > 0 ? currentTrend : [0, 0, 0, 0, 0, 0, 0];
  const maxVal = Math.max(...dataPoints, 1024 * 1024);

  // Generate smooth SVG bezier path
  const width = 340;
  const height = 140;
  const paddingX = 12;
  const paddingY = 16;
  const graphWidth = width - paddingX * 2;
  const graphHeight = height - paddingY * 2;

  const points = dataPoints.map((val, idx) => {
    const x = paddingX + (idx / Math.max(1, dataPoints.length - 1)) * graphWidth;
    const y = height - paddingY - (val / maxVal) * graphHeight;
    return { x, y };
  });

  // Bezier curve calculation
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
    <div className="glass-card p-5 select-none flex flex-col justify-between">
      {/* 1. Header Row */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-ios-blue/15 text-ios-blue flex items-center justify-center">
            <Activity size={15} />
          </div>
          <h3 className="text-base font-bold tracking-tight text-text-primary">Usage Trends</h3>
        </div>

        {/* Filter Pills (Daily, Weekly, Monthly) */}
        <div className="flex items-center p-0.5 rounded-full bg-[#2C2C2E]">
          {(['daily', 'weekly', 'monthly'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-all ${
                filter === tab
                  ? 'bg-ios-blue text-white shadow-sm'
                  : 'text-[#8E8E93] hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Waveform Canvas Chart */}
      <div className="relative w-full h-[150px] flex items-center justify-center">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#007AFF" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#007AFF" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle Grid Lines */}
          <line x1={paddingX} y1={paddingY} x2={width - paddingX} y2={paddingY} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <line x1={paddingX} y1={height / 2} x2={width - paddingX} y2={height / 2} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
          <line x1={paddingX} y1={height - paddingY} x2={width - paddingX} y2={height - paddingY} stroke="rgba(255,255,255,0.06)" />

          {/* Area Fill */}
          <path d={areaPath} fill="url(#areaGradient)" />

          {/* Primary Stroke Line */}
          <path
            d={linePath}
            fill="none"
            stroke="#007AFF"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Dots */}
          {points.map((pt, i) => (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r="3"
              fill="#FFFFFF"
              stroke="#007AFF"
              strokeWidth="2"
            />
          ))}
        </svg>

        {/* Peak Label Badge */}
        <div className="absolute top-2 right-4 px-2 py-0.5 rounded-md bg-black/40 border border-white/10 text-[10px] font-mono text-text-secondary">
          Max: <span className="font-bold text-text-primary">{formatBytes(maxVal)}</span>
        </div>
      </div>
    </div>
  );
};
