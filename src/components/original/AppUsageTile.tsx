import React from 'react';
import { formatBytes } from '../../utils/formatters';
import type { AppUsage } from '../../types/telemetry';

export interface AppUsageTileProps {
  app: AppUsage;
  totalDeviceBytes: number;
  onSelect: (app: AppUsage) => void;
  isFirst?: boolean;
  isLast?: boolean;
}

export const AppUsageTile: React.FC<AppUsageTileProps> = ({
  app,
  totalDeviceBytes,
  onSelect,
  isFirst = false,
  isLast = false,
}) => {
  const appTotal = app.rx_bytes + app.tx_bytes;
  const percentage = totalDeviceBytes > 0 ? Math.min(100, (appTotal / totalDeviceBytes) * 100) : 0;

  return (
    <div
      onClick={() => onSelect(app)}
      className={`p-3.5 sm:p-4 hover:bg-white/[0.04] dark:hover:bg-white/[0.04] cursor-pointer transition-colors border-b border-white/[0.05] last:border-b-0 ${
        isFirst ? 'rounded-t-[20px]' : ''
      } ${isLast ? 'rounded-b-[20px]' : ''}`}
    >
      <div className="flex items-center justify-between">
        {/* Left: 50x50 App Icon + Name + Percentage */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-[14px] bg-[#2C2C2E] border border-white/10 flex items-center justify-center font-bold text-sm text-text-primary shadow-sm shrink-0">
            {app.icon_base64 ? (
              <img
                src={`data:image/png;base64,${app.icon_base64}`}
                alt={app.app_name}
                className="w-full h-full object-cover rounded-[14px]"
              />
            ) : (
              app.app_name.charAt(0).toUpperCase()
            )}
          </div>

          <div className="min-w-0">
            <h4 className="text-sm font-semibold tracking-tight text-text-primary truncate">
              {app.app_name}
            </h4>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs font-medium mono-nums text-text-secondary">
                {formatBytes(appTotal)}
              </span>
              <span className="text-[11px] font-semibold text-text-tertiary">
                ({percentage.toFixed(1)}%)
              </span>
            </div>
          </div>
        </div>

        {/* Right: RX/TX Split */}
        <div className="text-right font-mono mono-nums shrink-0">
          <div className="text-xs font-medium text-text-secondary">
            ↓ {formatBytes(app.rx_bytes)}
          </div>
          <div className="text-[11px] text-text-tertiary mt-0.5">
            ↑ {formatBytes(app.tx_bytes)}
          </div>
        </div>
      </div>

      {/* Progress Bar Indicator */}
      <div className="w-full h-1 rounded-full bg-white/5 overflow-hidden mt-2.5">
        <div
          className="h-full bg-ios-blue rounded-full transition-all duration-300"
          style={{ width: `${Math.max(2, percentage)}%` }}
        />
      </div>
    </div>
  );
};
