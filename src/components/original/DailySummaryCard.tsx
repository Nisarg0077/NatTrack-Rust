import React from 'react';
import { PieChart, ArrowDownCircle, ArrowUpCircle, Clock, Layers } from 'lucide-react';
import { formatBytes } from '../../utils/formatters';

export interface DailySummaryCardProps {
  totalBytes: number;
  rxBytes: number;
  txBytes: number;
  activeAppsCount: number;
  peakHour: number;
}

export const DailySummaryCard: React.FC<DailySummaryCardProps> = ({
  totalBytes,
  rxBytes,
  txBytes,
  activeAppsCount,
  peakHour,
}) => {
  const rxRatio = totalBytes > 0 ? Math.min(1, Math.max(0, rxBytes / totalBytes)) : 0;

  const formatPeakRange = (hour: number) => {
    if (hour < 0 || hour >= 24) return 'N/A';
    const start = hour.toString().padStart(2, '0');
    const end = ((hour + 1) % 24).toString().padStart(2, '0');
    return `${start}:00 - ${end}:00`;
  };

  return (
    <div className="glass-card p-5 sm:p-6 select-none">
      {/* 1. Header Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-ios-blue/15 border border-ios-blue/30 flex items-center justify-center text-ios-blue">
            <PieChart size={16} />
          </div>
          <h2 className="text-base font-bold tracking-tight text-text-primary">Network Activity</h2>
        </div>

        <div className="px-2.5 py-1 rounded-full bg-[#2C2C2E] text-[#8E8E93] flex items-center gap-1.5 text-xs font-semibold">
          <Layers size={13} className="text-ios-blue" />
          <span>{activeAppsCount} Active Apps</span>
        </div>
      </div>

      {/* 2. Total Usage Section */}
      <div className="mt-5">
        <span className="text-[10.5px] font-bold tracking-[1.2px] text-text-secondary uppercase">
          TOTAL USAGE
        </span>
        <div className="text-3xl font-extrabold mono-nums tracking-tight text-text-primary mt-0.5">
          {formatBytes(totalBytes)}
        </div>

        {/* Linear progress indicator for RX ratio */}
        <div className="w-full h-1.5 rounded-full bg-[#2C2C2E] overflow-hidden mt-3">
          <div
            className="h-full bg-ios-blue rounded-full transition-all duration-500 ease-out"
            style={{ width: `${(rxRatio * 100).toFixed(1)}%` }}
          />
        </div>
      </div>

      {/* 3. Stat Pills (Downloaded, Uploaded, Peak Hour) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-5">
        {/* Downloaded */}
        <div className="p-3 rounded-2xl bg-[#22222A]/65 dark:bg-[#22222A]/65 border border-white/10 flex flex-col items-center text-center">
          <div className="p-1 rounded-full bg-ios-green/15 text-ios-green">
            <ArrowDownCircle size={16} />
          </div>
          <span className="text-xs sm:text-sm font-bold mono-nums text-text-primary mt-1.5 truncate w-full">
            {formatBytes(rxBytes)}
          </span>
          <span className="text-[10.5px] font-medium text-text-secondary mt-0.5">Downloaded</span>
        </div>

        {/* Uploaded */}
        <div className="p-3 rounded-2xl bg-[#22222A]/65 dark:bg-[#22222A]/65 border border-white/10 flex flex-col items-center text-center">
          <div className="p-1 rounded-full bg-ios-orange/15 text-ios-orange">
            <ArrowUpCircle size={16} />
          </div>
          <span className="text-xs sm:text-sm font-bold mono-nums text-text-primary mt-1.5 truncate w-full">
            {formatBytes(txBytes)}
          </span>
          <span className="text-[10.5px] font-medium text-text-secondary mt-0.5">Uploaded</span>
        </div>

        {/* Peak Hour */}
        <div className="p-3 rounded-2xl bg-[#22222A]/65 dark:bg-[#22222A]/65 border border-white/10 flex flex-col items-center text-center">
          <div className="p-1 rounded-full bg-ios-purple/15 text-ios-purple">
            <Clock size={16} />
          </div>
          <span className="text-[11px] sm:text-xs font-bold mono-nums text-text-primary mt-1.5 truncate w-full">
            {formatPeakRange(peakHour)}
          </span>
          <span className="text-[10.5px] font-medium text-text-secondary mt-0.5">Peak Hour</span>
        </div>
      </div>
    </div>
  );
};
