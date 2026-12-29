import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Layers,
  Activity,
  Download,
  Settings,
  RotateCw,
  Sun,
  Moon,
  Check,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatBitsPerSec } from '../../utils/formatters';
import type { NavTab, NotificationMessage } from '../../hooks/useTelemetry';
import type { DateRangeFilter, TelemetryMetadata } from '../../types/telemetry';

export interface MaterialExpressiveShellProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  title: string;
  currentDownloadBps?: number;
  metadata?: TelemetryMetadata | null;
  selectedRange: DateRangeFilter;
  onSelectRange: (range: DateRangeFilter) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  notification: NotificationMessage | null;
  onDismissNotification: () => void;
  children: React.ReactNode;
}

export const MaterialExpressiveShell: React.FC<MaterialExpressiveShellProps> = ({
  currentTab,
  onSelectTab,
  title,
  currentDownloadBps = 0,
  metadata,
  selectedRange,
  onSelectRange,
  onRefresh,
  isRefreshing,
  theme,
  onToggleTheme,
  notification,
  onDismissNotification,
  children,
}) => {
  const speed = formatBitsPerSec(currentDownloadBps);
  const [showFilters, setShowFilters] = useState(false);

  const navItems: { id: NavTab; label: string; icon: (active: boolean) => React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: (a) => <LayoutGrid size={20} strokeWidth={a ? 2.35 : 1.85} /> },
    { id: 'apps', label: 'Apps', icon: (a) => <Layers size={20} strokeWidth={a ? 2.35 : 1.85} /> },
    { id: 'analytics', label: 'Analytics', icon: (a) => <Activity size={20} strokeWidth={a ? 2.35 : 1.85} /> },
    { id: 'export', label: 'Export', icon: (a) => <Download size={20} strokeWidth={a ? 2.35 : 1.85} /> },
    { id: 'settings', label: 'Settings', icon: (a) => <Settings size={20} strokeWidth={a ? 2.35 : 1.85} /> },
  ];

  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === currentTab)
  );

  // Track directional slide for connected tab transitions + pill morph pulse
  const prevIndexRef = useRef<number>(activeIndex);
  const [transitionDir, setTransitionDir] = useState<'none' | 'right' | 'left'>('none');
  const [morphKey, setMorphKey] = useState(0);

  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev !== activeIndex) {
      setTransitionDir(activeIndex > prev ? 'right' : 'left');
      setMorphKey((k) => k + 1);
      prevIndexRef.current = activeIndex;
    }
  }, [activeIndex]);

  const tabEnterClass =
    transitionDir === 'right'
      ? 'm3-tab-enter-right'
      : transitionDir === 'left'
        ? 'm3-tab-enter-left'
        : 'm3-tab-enter';

  const dateChips: { value: DateRangeFilter; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
  ];

  return (
    <div className="m3-root relative flex flex-col h-screen w-screen overflow-hidden select-none">
      {/* 1. Transparent Floating Header — Individual Frosted Glass Pills */}
      <header
        className="fixed top-0 left-0 right-0 z-30 px-3 pb-2 pointer-events-none"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <div className="relative z-10 flex items-center justify-between gap-2.5">
          {/* Title Pill */}
          <div className="pointer-events-auto nt-glass rounded-full h-11 px-5 flex items-center min-w-0">
            <h1
              className="text-[18px] font-bold tracking-tight leading-none truncate"
              style={{ color: 'var(--m3-on-surface)' }}
            >
              {title}
            </h1>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {/* Live Speed Pill (fixed width so fluctuating digits never resize the title pill) */}
            <div
              className="nt-glass h-11 w-[108px] px-3 rounded-full flex items-center justify-center gap-2 text-[12px] font-mono font-semibold tabular-nums whitespace-nowrap shrink-0"
              style={{ color: 'var(--m3-on-surface)' }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: metadata?.is_partial
                    ? 'var(--m3-warning)'
                    : 'var(--m3-success)',
                }}
                title={
                  metadata?.is_partial
                    ? 'Latest sample was partial; preserving last known good data'
                    : 'Live telemetry healthy'
                }
              />
              <span className="truncate">
                {speed.value} {speed.unit}
              </span>
            </div>

            {/* Filter Toggle Icon Button (iOS-style circular frosted pill) */}
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-label="Toggle date filters"
              className={clsx(
                'relative w-11 h-11 rounded-full flex items-center justify-center m3-spring m3-pressable cursor-pointer',
                showFilters ? 'border border-transparent' : 'nt-glass'
              )}
              style={
                showFilters
                  ? {
                      backgroundColor: 'var(--m3-primary-container)',
                      color: 'var(--m3-on-primary-container)',
                      boxShadow: 'var(--nt-chip-shadow-active)',
                    }
                  : { color: 'var(--m3-on-surface)' }
              }
            >
              <SlidersHorizontal size={19} strokeWidth={showFilters ? 2.4 : 2} />
              {!showFilters && selectedRange !== 'today' && (
                <span
                  className="absolute top-2 right-2 w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--m3-primary)' }}
                  aria-hidden="true"
                />
              )}
            </button>

            {/* Theme Icon Pill */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="nt-glass w-11 h-11 rounded-full flex items-center justify-center m3-pressable cursor-pointer"
              style={{ color: 'var(--m3-on-surface)' }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun key="sun" size={19} className="m3-icon-swap" />
              ) : (
                <Moon key="moon" size={19} className="m3-icon-swap" />
              )}
            </button>
          </div>
        </div>

        {/* Floating Origin-Anchored FilterChip Popover (overlays content without shifting layout) */}
        <div
          className="m3-filter-popover"
          data-open={showFilters}
          aria-hidden={!showFilters}
        >
          <div className="flex items-center justify-start sm:justify-end gap-2 overflow-x-auto no-scrollbar px-3 -mx-3 pt-2 -mt-2 pb-4 -mb-4">
            {dateChips.map((chip, idx) => {
              const selected = selectedRange === chip.value;
              const reverseIdx = dateChips.length - 1 - idx;
              return (
                <button
                  key={chip.value}
                  type="button"
                  tabIndex={showFilters ? 0 : -1}
                  aria-pressed={selected}
                  onClick={() => onSelectRange(chip.value)}
                  className={clsx(
                    'm3-filter-chip-item m3-spring inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-semibold whitespace-nowrap cursor-pointer active:scale-95 rounded-full shrink-0',
                    selected ? 'nt-glass-chip-active' : 'nt-glass-chip'
                  )}
                  style={{
                    transitionDelay: showFilters ? `${reverseIdx * 28}ms` : '0ms',
                    ...(!selected ? { color: 'var(--m3-on-surface-variant)' } : {}),
                  }}
                >
                  {selected && <Check size={14} strokeWidth={2.5} className="m3-check-pop" />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 2. Scrollable Content Area (constant top padding so expanding filters never shifts content) */}
      <main
        className="flex-1 overflow-y-auto px-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top, 0px) + 74px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 164px)',
        }}
      >
        <div key={currentTab} className={clsx('max-w-2xl mx-auto space-y-4', tabEnterClass)}>
          {children}
        </div>
      </main>

      {/* 3. Compact M3 Expressive Floating Action Button (Refresh FAB — hidden on Settings/Export) */}
      {currentTab !== 'settings' && currentTab !== 'export' && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="fixed right-4 z-30 w-12 h-12 rounded-[16px] flex items-center justify-center shadow-lg m3-pressable cursor-pointer"
          style={{
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)',
            backgroundColor: 'var(--m3-primary-container)',
            color: 'var(--m3-on-primary-container)',
            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.28)',
          }}
          aria-label="Refresh Telemetry"
        >
          <RotateCw size={20} className={isRefreshing ? 'animate-spin' : undefined} />
        </button>
      )}

      {/* 4. M3 Snackbar Notification */}
      {notification && (
        <div
          className="fixed left-4 right-4 z-40 max-w-md mx-auto"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 164px)' }}
        >
          <div
            className="px-4 py-3 rounded-[20px] border shadow-2xl flex items-start justify-between gap-3 m3-snackbar-enter"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--m3-surface-container-highest) 84%, transparent)',
              borderColor:
                notification.type === 'error'
                  ? 'color-mix(in srgb, var(--m3-error) 55%, transparent)'
                  : notification.type === 'success'
                    ? 'color-mix(in srgb, var(--m3-success) 45%, transparent)'
                    : 'color-mix(in srgb, var(--m3-outline-variant) 65%, transparent)',
              backdropFilter: 'blur(16px) saturate(135%)',
              WebkitBackdropFilter: 'blur(16px) saturate(135%)',
              color: 'var(--m3-on-surface)',
              boxShadow: '0 10px 28px rgba(0, 0, 0, 0.32)',
            }}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                style={{
                  backgroundColor:
                    notification.type === 'error'
                      ? 'var(--m3-error)'
                      : notification.type === 'success'
                        ? 'var(--m3-success)'
                        : 'var(--m3-primary)',
                }}
              />
              <div className="min-w-0">
                <div className="text-[13px] font-bold leading-tight">{notification.title}</div>
                <div
                  className="text-[12px] leading-snug mt-0.5 break-words"
                  style={{ color: 'var(--m3-on-surface-variant)' }}
                >
                  {notification.message}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissNotification}
              className="p-1 rounded-full opacity-80 hover:opacity-100 shrink-0 cursor-pointer"
              aria-label="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 5. Material 3 Expressive Floating Pill Navigation Bar with Morphing Sliding Indicator */}
      <div
        className="fixed left-3 right-3 z-30 flex justify-center pointer-events-none"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
      >
        <nav
          className="pointer-events-auto m3-nav-dock relative w-full max-w-md rounded-full p-1.5"
          aria-label="Android Navigation"
        >
          {/* Sliding Morphing Pill Active Background */}
          <div className="relative grid grid-cols-5 items-center">
            <div
              className="m3-nav-indicator absolute inset-y-0 left-0 w-1/5 p-[2px] pointer-events-none"
              style={{
                transform: `translateX(${activeIndex * 100}%)`,
              }}
              aria-hidden="true"
            >
              <div
                key={morphKey}
                className={clsx(
                  'm3-nav-indicator-pill w-full h-full rounded-full',
                  morphKey > 0 && 'm3-nav-indicator-morph'
                )}
              />
            </div>

            {navItems.map((item) => {
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="m3-nav-item relative z-10 flex flex-col items-center justify-center py-2 px-1 rounded-full cursor-pointer select-none outline-none"
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                >
                  <div
                    className={clsx(
                      'm3-spring flex items-center justify-center',
                      active ? 'm3-nav-icon-active' : 'opacity-70'
                    )}
                    style={{
                      color: active
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface-variant)',
                    }}
                  >
                    {item.icon(active)}
                  </div>
                  <span
                    className={clsx(
                      'text-[10.5px] leading-tight tracking-tight mt-0.5 transition-all duration-200',
                      active ? 'font-bold opacity-100 -translate-y-[0.5px]' : 'font-medium opacity-70'
                    )}
                    style={{
                      color: active
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface-variant)',
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
};
