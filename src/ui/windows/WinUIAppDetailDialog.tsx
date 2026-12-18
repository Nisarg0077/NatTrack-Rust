import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { WinUIButton } from './WinUIComponents';
import { formatBytes } from '../../utils/formatters';
import { TauriClient } from '../../services/tauri';
import type { AppUsage } from '../../types/telemetry';

export interface WinUIAppDetailDialogProps {
  app: AppUsage | null;
  onClose: () => void;
}

export const WinUIAppDetailDialog: React.FC<WinUIAppDetailDialogProps> = ({ app, onClose }) => {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl winui-acrylic border border-[var(--win-stroke-strong)] overflow-hidden"
        style={{ boxShadow: 'var(--win-shadow-dialog)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ContentDialog Header */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-semibold text-[var(--win-text-primary)] truncate">
              {app.app_name}
            </h2>
            <p className="text-[12px] font-mono text-[var(--win-text-secondary)] truncate mt-0.5">
              {app.package_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-[4px] hover:bg-[var(--win-subtle)] text-[var(--win-text-secondary)] cursor-pointer"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* ContentDialog Body */}
        <div className="px-6 py-2 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-[6px] bg-[var(--win-layer)] border border-[var(--win-stroke)] text-center">
              <div className="text-[11px] text-[var(--win-text-secondary)]">Total</div>
              <div className="text-[13px] font-semibold mt-1 tabular-nums">
                {formatBytes(app.total_bytes)}
              </div>
            </div>
            <div className="p-3 rounded-[6px] bg-[var(--win-layer)] border border-[var(--win-stroke)] text-center">
              <div className="text-[11px] text-[var(--win-text-secondary)]">Download</div>
              <div
                className="text-[13px] font-semibold mt-1 tabular-nums"
                style={{ color: 'var(--win-accent)' }}
              >
                {formatBytes(app.rx_bytes)}
              </div>
            </div>
            <div className="p-3 rounded-[6px] bg-[var(--win-layer)] border border-[var(--win-stroke)] text-center">
              <div className="text-[11px] text-[var(--win-text-secondary)]">Upload</div>
              <div
                className="text-[13px] font-semibold mt-1 tabular-nums"
                style={{ color: 'var(--win-success)' }}
              >
                {formatBytes(app.tx_bytes)}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-[6px] bg-[var(--win-layer)] border border-[var(--win-stroke)]">
            <div className="flex justify-between items-center mb-2 text-[12px]">
              <span className="font-medium">7-Day Usage History</span>
              <span className="text-[11px] font-mono text-[var(--win-text-secondary)]">
                Peak: {formatBytes(maxDaily)}
              </span>
            </div>
            <div className="h-20 flex items-end justify-between gap-1.5 pt-2">
              {trend.map((bytes, idx) => {
                const heightPct = Math.max(8, (bytes / maxDaily) * 100);
                return (
                  <div
                    key={idx}
                    className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                  >
                    <div
                      className="w-full rounded-t-[3px]"
                      style={{ height: `${heightPct}%`, backgroundColor: 'var(--win-accent)' }}
                      title={`Day ${idx + 1}: ${formatBytes(bytes)}`}
                    />
                    <span className="text-[10px] font-mono text-[var(--win-text-tertiary)]">
                      D{idx + 1}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-3 rounded-[6px] bg-[var(--win-layer)] border border-[var(--win-stroke)] flex items-center justify-between text-[12px]">
            <span className="text-[var(--win-text-secondary)]">Concurrent Sockets</span>
            <span className="font-semibold">{app.connection_count || 1} active</span>
          </div>
        </div>

        {/* ContentDialog Footer */}
        <div className="px-6 py-4 mt-2 bg-[var(--win-bg-mica-alt)] border-t border-[var(--win-stroke)] flex justify-end">
          <WinUIButton variant="accent" onClick={onClose} className="min-w-[88px]">
            Close
          </WinUIButton>
        </div>
      </div>
    </div>
  );
};
