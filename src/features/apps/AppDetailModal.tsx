import React, { useEffect, useState } from 'react';
import { GlassModal } from '../../components/glass';
import { formatBytes } from '../../utils/formatters';
import { TauriClient } from '../../services/tauri';
import type { AppUsage } from '../../types/telemetry';

export interface AppDetailModalProps {
  app: AppUsage | null;
  onClose: () => void;
}

export const AppDetailModal: React.FC<AppDetailModalProps> = ({ app, onClose }) => {
  const [trend, setTrend] = useState<number[]>([]);

  useEffect(() => {
    if (app) {
      TauriClient.getAppTrend(app.package_name).then(setTrend);
    } else {
      setTrend([]);
    }
  }, [app]);

  if (!app) return null;

  const maxDaily = Math.max(...trend, 1);

  return (
    <GlassModal
      isOpen={!!app}
      onClose={onClose}
      title={app.app_name}
      description={app.package_name}
      secondaryAction={{
        label: 'Done',
        onClick: onClose,
      }}
    >
      <div className="space-y-4">
        {/* Metric Cards Grid */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="glass-panel p-3 rounded-squircle-sm">
            <span className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">Total</span>
            <div className="text-sm font-bold text-text-primary mt-1">{formatBytes(app.total_bytes)}</div>
          </div>
          <div className="glass-panel p-3 rounded-squircle-sm">
            <span className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">Download</span>
            <div className="text-sm font-bold text-ios-blue mt-1">{formatBytes(app.rx_bytes)}</div>
          </div>
          <div className="glass-panel p-3 rounded-squircle-sm">
            <span className="text-[10px] text-text-secondary uppercase tracking-wider font-semibold">Upload</span>
            <div className="text-sm font-bold text-ios-green mt-1">{formatBytes(app.tx_bytes)}</div>
          </div>
        </div>

        {/* 7-Day Usage Sparkline Chart */}
        <div className="glass-panel p-4 rounded-squircle-md">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-semibold text-text-primary">7-Day Usage History</span>
            <span className="text-[10px] text-text-secondary">Peak: {formatBytes(maxDaily)}</span>
          </div>

          <div className="h-20 flex items-end justify-between gap-1.5 pt-2">
            {trend.map((bytes, idx) => {
              const heightPct = Math.max(8, (bytes / maxDaily) * 100);
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-t-sm bg-gradient-to-t from-ios-blue/40 to-ios-blue transition-all duration-300"
                    style={{ height: `${heightPct}%` }}
                    title={`Day ${idx + 1}: ${formatBytes(bytes)}`}
                  />
                  <span className="text-[9px] text-text-secondary">D{idx + 1}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Connection Details */}
        <div className="glass-panel p-3.5 rounded-squircle-sm flex items-center justify-between text-xs">
          <span className="text-text-secondary">Concurrent Sockets</span>
          <span className="font-semibold text-text-primary">{app.connection_count || 1} active</span>
        </div>
      </div>
    </GlassModal>
  );
};
