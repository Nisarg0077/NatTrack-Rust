import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  const [expanded, setExpanded] = useState(false);
  const [entered, setEntered] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [closing, setClosing] = useState(false);

  const dragStartYRef = useRef(0);
  const dragStartTimeRef = useRef(0);
  const activePointerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (app) {
      setExpanded(false);
      setDragY(0);
      setIsDragging(false);
      setClosing(false);
      setEntered(false);
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      TauriClient.getAppTrend(app.package_name).then(setTrend);
      return () => {
        cancelAnimationFrame(raf);
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current);
        }
      };
    } else {
      setTrend([]);
      setEntered(false);
    }
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, [app]);

  const triggerClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setIsDragging(false);
    setDragY(0);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 280);
  }, [closing, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (closing) return;
    activePointerRef.current = e.pointerId;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerRef.current !== e.pointerId) return;
    const rawDelta = e.clientY - dragStartYRef.current;
    // Slight rubber-band resistance when pulling above expanded top
    const delta =
      rawDelta < 0
        ? expanded
          ? rawDelta * 0.22
          : Math.max(-180, rawDelta * 0.72)
        : rawDelta;
    setDragY(delta);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerRef.current !== e.pointerId) return;
    activePointerRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const rawDelta = e.clientY - dragStartYRef.current;
    const elapsed = Math.max(1, performance.now() - dragStartTimeRef.current);
    const velocity = rawDelta / elapsed; // px per ms

    setIsDragging(false);

    // Quick downward swipe or long pull closes directly
    if (rawDelta > 165 || (!expanded && (rawDelta > 90 || velocity > 0.55))) {
      triggerClose();
      return;
    }

    // Pull down while expanded collapses back to compact peek height
    if (expanded && (rawDelta > 65 || velocity > 0.45)) {
      setExpanded(false);
      setDragY(0);
      return;
    }

    // Pull up expands to tall full-height sheet
    if (!expanded && (rawDelta < -55 || velocity < -0.45)) {
      setExpanded(true);
      setDragY(0);
      return;
    }

    // Tap on the drag handle toggles expand/collapse
    if (Math.abs(rawDelta) < 8 && elapsed < 250) {
      setExpanded((v) => !v);
    }

    setDragY(0);
  };

  if (!app) return null;
  const totalBytes = Math.max(app.total_bytes, app.rx_bytes + app.tx_bytes);
  const rxPct = totalBytes > 0 ? Math.round((app.rx_bytes / totalBytes) * 100) : 0;
  const txPct = totalBytes > 0 ? 100 - rxPct : 0;
  const backdropFade =
    !entered || closing
      ? 0
      : dragY > 0
        ? Math.max(0.08, 0.44 * (1 - dragY / 360))
        : 0.44;
  const sheetTransform =
    !entered || closing ? 'translateY(100%)' : `translateY(${dragY}px)`;
  const sheetTransition = isDragging
    ? 'none'
    : closing
      ? 'transform 280ms cubic-bezier(0.32, 0.72, 0, 1), max-height 320ms cubic-bezier(0.22, 1, 0.36, 1), min-height 320ms cubic-bezier(0.22, 1, 0.36, 1)'
      : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), max-height 340ms cubic-bezier(0.22, 1, 0.36, 1), min-height 340ms cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{
        backgroundColor: `rgba(0, 0, 0, ${backdropFade})`,
        backdropFilter: !entered || closing ? 'blur(0px)' : 'blur(4px)',
        WebkitBackdropFilter: !entered || closing ? 'blur(0px)' : 'blur(4px)',
        transition: isDragging
          ? 'none'
          : 'background-color 280ms ease-out, backdrop-filter 280ms ease-out, -webkit-backdrop-filter 280ms ease-out',
      }}
      onClick={triggerClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={app.app_name}
        className="w-full max-w-lg rounded-t-[28px] px-5 pt-2 flex flex-col border-t"
        style={{
          backgroundColor: 'var(--m3-surface-container-low)',
          color: 'var(--m3-on-surface)',
          borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 40%, transparent)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)',
          maxHeight: expanded ? '92vh' : '74vh',
          minHeight: expanded ? '88vh' : '0px',
          transform: sheetTransform,
          transition: sheetTransition,
          willChange: 'transform',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Interactive Drag Handle (slide up to expand, slide down to collapse/close) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="flex flex-col items-center justify-center py-3 -mx-5 px-5 shrink-0 touch-none cursor-grab active:cursor-grabbing select-none"
          aria-label={expanded ? 'Slide down to collapse or close' : 'Slide up to expand or down to close'}
        >
          <div
            className="h-1 rounded-full transition-all duration-200"
            style={{
              width: isDragging ? '48px' : '36px',
              backgroundColor: 'var(--m3-on-surface-variant)',
              opacity: isDragging ? 0.72 : 0.42,
            }}
          />
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-4">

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

        </div>

        <button
          type="button"
          onClick={triggerClose}
          className="w-full py-3 mt-4 shrink-0 rounded-full text-sm font-semibold m3-pressable cursor-pointer"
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
