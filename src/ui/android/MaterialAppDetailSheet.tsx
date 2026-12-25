import React, { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, PieChart, Clock } from 'lucide-react';
import { AppIcon } from '../../components/common/AppIcon';
import { AppTrendChart } from '../../components/common/AppTrendChart';
import { formatBytes } from '../../utils/formatters';
import { TauriClient } from '../../services/tauri';
import type { AppUsage } from '../../types/telemetry';

export interface MaterialAppDetailSheetProps {
  app: AppUsage | null;
  onClose: () => void;
}

function formatForegroundTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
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
  const totalBytes = Math.max(app.total_bytes, app.rx_bytes + app.tx_bytes);
  const rxPct = totalBytes > 0 ? Math.round((app.rx_bytes / totalBytes) * 100) : 0;
  const txPct = totalBytes > 0 ? 100 - rxPct : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{
        backgroundColor: 'rgba(0, 0, 0, 0.44)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
      }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-[28px] p-5 pb-8 space-y-4 animate-in slide-in-from-bottom-4 duration-200 border-t"
        style={{
          backgroundColor: 'var(--m3-surface-container-low)',
          color: 'var(--m3-on-surface)',
          borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 40%, transparent)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle */}
        <div className="flex justify-center">
          <div
            className="w-9 h-1 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--m3-on-surface-variant)' }}
          />
        </div>

        {/* Header with App Icon */}
        <div className="flex items-center gap-3.5 min-w-0">
          <AppIcon
            packageName={app.package_name}
            appName={app.app_name}
            initialIcon={app.icon_base64}
            className="w-12 h-12 rounded-[14px] text-base shrink-0 bg-[var(--m3-surface-container-high)]"
            fallbackColor="var(--m3-primary)"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-tight truncate">{app.app_name}</h2>
            <p
              className="text-xs font-mono truncate mt-0.5"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              {app.package_name}
            </p>
            {app.foreground_time_ms && app.foreground_time_ms > 0 ? (
              <div
                className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--m3-secondary-container)',
                  color: 'var(--m3-on-secondary-container)',
                }}
              >
                <Clock size={11} />
                <span>Screen time: {formatForegroundTime(app.foreground_time_ms)}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Metric Chips */}
        <div className="grid grid-cols-3 gap-2">
          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div
              className="flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              <PieChart size={11} />
              <span>Total</span>
            </div>
            <div className="text-[13px] font-bold mt-1 tabular-nums">
              {formatBytes(totalBytes)}
            </div>
          </div>

          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div
              className="flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              <ArrowDownCircle size={11} style={{ color: 'var(--m3-primary)' }} />
              <span>Download</span>
            </div>
            <div
              className="text-[13px] font-bold mt-1 tabular-nums"
              style={{ color: 'var(--m3-primary)' }}
            >
              {formatBytes(app.rx_bytes)}
            </div>
          </div>

          <div
            className="p-3 rounded-[18px]"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <div
              className="flex items-center gap-1 text-[10px]"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              <ArrowUpCircle size={11} style={{ color: 'var(--m3-success)' }} />
              <span>Upload</span>
            </div>
            <div
              className="text-[13px] font-bold mt-1 tabular-nums"
              style={{ color: 'var(--m3-success)' }}
            >
              {formatBytes(app.tx_bytes)}
            </div>
          </div>
        </div>

        {/* Download / Upload Share Bar */}
        {totalBytes > 0 && (
          <div className="space-y-1.5 px-1">
            <div
              className="flex justify-between text-[11px] font-medium tabular-nums"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            >
              <span>↓ Download {rxPct}%</span>
              <span>↑ Upload {txPct}%</span>
            </div>
            <div
              className="h-2.5 w-full rounded-full overflow-hidden flex"
              style={{ backgroundColor: 'var(--m3-surface-container-highest)' }}
            >
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${rxPct}%`, backgroundColor: 'var(--m3-primary)' }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${txPct}%`, backgroundColor: 'var(--m3-success)' }}
              />
            </div>
          </div>
        )}

        {/* Shared Interactive 7-Day Trend Chart */}
        <div
          className="p-4 rounded-[20px]"
          style={{ backgroundColor: 'var(--m3-surface-container)' }}
        >
          <AppTrendChart trend={trend} variant="android" />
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
