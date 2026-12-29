import React, { useEffect, useState } from 'react';
import { X, ArrowDownCircle, ArrowUpCircle, PieChart, Activity } from 'lucide-react';
import { WinUIButton } from './WinUIComponents';
import { AppIcon } from '../../components/common/AppIcon';
import { AppTrendChart } from '../../components/common/AppTrendChart';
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
  const activeSockets = app.connection_count ?? 0;
  const totalBytes = Math.max(app.total_bytes, app.rx_bytes + app.tx_bytes);
  const rxPct = totalBytes > 0 ? Math.round((app.rx_bytes / totalBytes) * 100) : 0;
  const txPct = totalBytes > 0 ? 100 - rxPct : 0;

  return (
    <div
      className="winui-overlay-enter fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.34)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={app.app_name}
        className="winui-dialog-enter w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl border border-[var(--win-stroke-strong)] overflow-hidden"
        style={{
          backgroundColor: 'var(--win-glass-dialog)',
          backdropFilter: 'var(--win-glass-pill-filter)',
          WebkitBackdropFilter: 'var(--win-glass-pill-filter)',
          boxShadow: 'var(--win-shadow-dialog)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ContentDialog Header */}
        <div className="px-6 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-[var(--win-stroke)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <AppIcon
              packageName={app.package_name}
              appName={app.app_name}
              initialIcon={app.icon_base64}
              className="w-10 h-10 rounded-[10px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] text-[14px] shrink-0"
              fallbackColor="var(--win-accent)"
            />
            <div className="min-w-0">
              <h2 className="text-[17px] font-semibold leading-tight text-[var(--win-text-primary)] truncate">
                {app.app_name}
              </h2>
              <p className="text-[11.5px] font-mono text-[var(--win-text-secondary)] truncate mt-0.5">
                {app.package_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] flex items-center justify-center hover:bg-[var(--win-subtle-hover)] text-[var(--win-text-secondary)] transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* ContentDialog Body */}
        <div className="px-6 py-4 space-y-3.5 overflow-y-auto flex-1 min-h-0">
          {/* KPI Tiles */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-[10px] bg-[var(--win-subtle)] border border-[var(--win-stroke)]">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--win-text-secondary)]">
                <PieChart size={12} className="opacity-80" />
                <span>Total</span>
              </div>
              <div className="text-[14px] font-semibold mt-1.5 tabular-nums text-[var(--win-text-primary)]">
                {formatBytes(totalBytes)}
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-[var(--win-subtle)] border border-[var(--win-stroke)]">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--win-text-secondary)]">
                <ArrowDownCircle size={12} style={{ color: 'var(--win-accent)' }} />
                <span>Download</span>
              </div>
              <div
                className="text-[14px] font-semibold mt-1.5 tabular-nums"
                style={{ color: 'var(--win-accent)' }}
              >
                {formatBytes(app.rx_bytes)}
              </div>
            </div>

            <div className="p-3 rounded-[10px] bg-[var(--win-subtle)] border border-[var(--win-stroke)]">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--win-text-secondary)]">
                <ArrowUpCircle size={12} style={{ color: 'var(--win-success)' }} />
                <span>Upload</span>
              </div>
              <div
                className="text-[14px] font-semibold mt-1.5 tabular-nums"
                style={{ color: 'var(--win-success)' }}
              >
                {formatBytes(app.tx_bytes)}
              </div>
            </div>
          </div>

          {/* Download / Upload Share Bar */}
          {totalBytes > 0 && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-[var(--win-text-secondary)] tabular-nums">
                <span>↓ Download {rxPct}%</span>
                <span>↑ Upload {txPct}%</span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--win-subtle)]">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${rxPct}%`, backgroundColor: 'var(--win-accent)' }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${txPct}%`, backgroundColor: 'var(--win-success)' }}
                />
              </div>
            </div>
          )}

          {/* 7-Day Usage History */}
          <div className="p-4 rounded-[10px] bg-[var(--win-subtle)] border border-[var(--win-stroke)]">
            <AppTrendChart trend={trend} variant="windows" />
          </div>

          {/* Concurrent Sockets Row */}
          <div className="px-3.5 py-2.5 rounded-[10px] bg-[var(--win-subtle)] border border-[var(--win-stroke)] flex items-center justify-between text-[12px]">
            <span className="text-[var(--win-text-secondary)] flex items-center gap-2">
              <Activity size={13} style={{ color: 'var(--win-accent)' }} />
              Concurrent Sockets
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] text-[var(--win-text-primary)] tabular-nums">
              {activeSockets} active
            </span>
          </div>
        </div>

        {/* ContentDialog Footer */}
        <div className="px-6 py-3.5 bg-[var(--win-subtle)] border-t border-[var(--win-stroke)] flex justify-end shrink-0">
          <WinUIButton variant="accent" onClick={onClose} className="min-w-[92px]">
            Close
          </WinUIButton>
        </div>
      </div>
    </div>
  );
};
