import React, { useEffect, useState } from 'react';
import { formatBytes } from '../../utils/formatters';
import { TauriClient } from '../../services/tauri';
import type { AppUsage } from '../../types/telemetry';

export interface MaterialAppDetailSheetProps {
  app: AppUsage | null;
  onClose: () => void;
}

export const MaterialAppDetailSheet: React.FC<MaterialAppDetailSheetProps> = ({ app, onClose }) => {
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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-[28px] p-5 pb-8 space-y-4 animate-in slide-in-from-bottom-4 duration-200"
        style={{
          backgroundColor: 'var(--m3-surface-container-low)',
          color: 'var(--m3-on-surface)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="flex justify-center">
          <div
            className="w-8 h-1 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--m3-on-surface-variant)' }}
          />
        </div>

        {/* Header */}
        <div className="min-w-0">
          <h2 className="text-lg font-bold truncate">{app.app_name}</h2>
          <p
            className="text-xs font-mono truncate"
            style={{ color: 'var(--m3-on-surface-variant)' }}
          >
            {app.package_name}
          </p>
          {app.foreground_time_ms && app.foreground_time_ms > 0 ? (
            <p className="text-[11px] font-semibold mt-1" style={{ color: 'var(--m3-primary)' }}>
              Foreground Time: {Math.floor(app.foreground_time_ms / 60000)}m{' '}
              {Math.floor((app.foreground_time_ms % 60000) / 1000)}s
            </p>
          ) : null}
        </div>

        {/* Metric Chips */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="text-[10px] opacity-70">Total</div>
            <div className="text-xs font-bold mt-1 tabular-nums">
              {formatBytes(app.total_bytes)}
            </div>
          </div>
          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="text-[10px] opacity-70">Download</div>
            <div className="text-xs font-bold mt-1 tabular-nums" style={{ color: 'var(--m3-primary)' }}>
              {formatBytes(app.rx_bytes)}
            </div>
          </div>
          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div className="text-[10px] opacity-70">Upload</div>
            <div className="text-xs font-bold mt-1 tabular-nums" style={{ color: 'var(--m3-success)' }}>
              {formatBytes(app.tx_bytes)}
            </div>
          </div>
        </div>

        {/* 7-Day Sparkline */}
        <div
          className="p-4 rounded-[20px]"
          style={{ backgroundColor: 'var(--m3-surface-container)' }}
        >
          <div className="flex justify-between text-xs mb-2">
            <span className="font-semibold">7-Day Usage</span>
            <span className="font-mono opacity-70">Peak: {formatBytes(maxDaily)}</span>
          </div>
          <div className="h-20 flex items-end justify-between gap-1.5 pt-2">
            {trend.map((bytes, idx) => {
              const heightPct = Math.max(10, (bytes / maxDaily) * 100);
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                >
                  <div
                    className="w-full rounded-full"
                    style={{ height: `${heightPct}%`, backgroundColor: 'var(--m3-primary)' }}
                  />
                  <span className="text-[9px] font-mono opacity-60">D{idx + 1}</span>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-full text-sm font-semibold m3-pressable cursor-pointer"
          style={{
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
          }}
        >
          Done
        </button>
      </div>
    </div>
  );
};
