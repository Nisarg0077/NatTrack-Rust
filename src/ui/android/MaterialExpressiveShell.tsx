import React from 'react';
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
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatBitsPerSec } from '../../utils/formatters';
import type { NavTab, NotificationMessage } from '../../hooks/useTelemetry';
import type { DateRangeFilter } from '../../types/telemetry';

export interface MaterialExpressiveShellProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  title: string;
  currentDownloadBps?: number;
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

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={19} /> },
    { id: 'apps', label: 'Apps', icon: <Layers size={19} /> },
    { id: 'analytics', label: 'Analytics', icon: <Activity size={19} /> },
    { id: 'export', label: 'Export', icon: <Download size={19} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={19} /> },
  ];

  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === currentTab)
  );

  const dateChips: { value: DateRangeFilter; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
  ];

  return (
    <div className="m3-root flex flex-col h-screen w-screen overflow-hidden select-none">
      {/* 1. Material 3 Expressive TopAppBar */}
      <header
        className="shrink-0 pt-8 pb-2 px-4"
        style={{ backgroundColor: 'var(--m3-surface)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1
              className="text-[24px] font-bold tracking-tight leading-8 truncate"
              style={{ color: 'var(--m3-on-surface)' }}
            >
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Speed Pill */}
            <div
              className="px-3 py-1.5 rounded-full flex items-center gap-1.5 text-[11px] font-mono font-semibold tabular-nums"
              style={{
                backgroundColor: 'var(--m3-secondary-container)',
                color: 'var(--m3-on-secondary-container)',
              }}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--m3-success)' }}
              />
              <span>
                {speed.value} {speed.unit}
              </span>
            </div>

            {/* Theme Icon Button */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-10 h-10 rounded-full flex items-center justify-center m3-pressable cursor-pointer"
              style={{
                backgroundColor: 'var(--m3-surface-container-high)',
                color: 'var(--m3-on-surface)',
              }}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>

        {/* Expressive FilterChip Row */}
        <div className="flex items-center gap-2 mt-3 overflow-x-auto no-scrollbar pb-1">
          {dateChips.map((chip) => {
            const selected = selectedRange === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => onSelectRange(chip.value)}
                className={clsx(
                  'm3-spring inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer active:scale-95',
                  selected ? 'rounded-full' : 'rounded-[12px]'
                )}
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--m3-secondary-container)',
                        color: 'var(--m3-on-secondary-container)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--m3-on-surface-variant)',
                        border: '1px solid var(--m3-outline-variant)',
                      }
                }
              >
                {selected && <Check size={14} strokeWidth={2.5} />}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* 2. Scrollable Content Area with Fluid Tab Switch Animation */}
      <main className="flex-1 overflow-y-auto px-4 pt-2 pb-32">
        <div key={currentTab} className="max-w-2xl mx-auto space-y-4 m3-tab-enter">
          {children}
        </div>
      </main>

      {/* 3. M3 Expressive Floating Action Button (Refresh FAB) */}
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        className="fixed right-4 bottom-24 z-30 w-14 h-14 rounded-[20px] flex items-center justify-center shadow-xl m3-pressable cursor-pointer"
        style={{
          backgroundColor: 'var(--m3-primary-container)',
          color: 'var(--m3-on-primary-container)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        }}
        aria-label="Refresh Telemetry"
      >
        <RotateCw size={22} className={isRefreshing ? 'animate-spin' : undefined} />
      </button>

      {/* 4. M3 Snackbar Notification */}
      {notification && (
        <div className="fixed left-4 right-4 bottom-24 z-40 max-w-md mx-auto">
          <div
            className="px-4 py-3 rounded-[20px] border shadow-2xl flex items-start justify-between gap-3 m3-tab-enter"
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

      {/* 5. Material 3 Expressive Floating Pill Navigation Bar with Sliding Indicator */}
      <div className="fixed bottom-4 left-3 right-3 z-30 flex justify-center pointer-events-none">
        <nav
          className="pointer-events-auto relative w-full max-w-md rounded-full p-1.5 border shadow-2xl"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--m3-surface-container-high) 78%, transparent)',
            borderColor: 'color-mix(in srgb, var(--m3-outline-variant) 55%, transparent)',
            backdropFilter: 'blur(16px) saturate(135%)',
            WebkitBackdropFilter: 'blur(16px) saturate(135%)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.36)',
          }}
          aria-label="Android Navigation"
        >
          {/* Sliding Pill Active Background */}
          <div className="relative grid grid-cols-5 items-center">
            <div
              className="absolute top-0 bottom-0 left-0 w-1/5 p-0.5 pointer-events-none transition-transform duration-300"
              style={{
                transform: `translateX(${activeIndex * 100}%)`,
                transitionTimingFunction: 'cubic-bezier(0.2, 0.0, 0.0, 1.0)',
              }}
              aria-hidden="true"
            >
              <div
                className="w-full h-full rounded-full"
                style={{
                  backgroundColor: 'var(--m3-primary-container)',
                }}
              />
            </div>

            {navItems.map((item) => {
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className="relative z-10 flex flex-col items-center justify-center py-2 px-1 rounded-full cursor-pointer select-none outline-none m3-pressable"
                  aria-label={item.label}
                >
                  <div
                    className={clsx(
                      'm3-spring',
                      active ? 'scale-110' : 'scale-100 opacity-75'
                    )}
                    style={{
                      color: active
                        ? 'var(--m3-on-primary-container)'
                        : 'var(--m3-on-surface-variant)',
                    }}
                  >
                    {item.icon}
                  </div>
                  <span
                    className={clsx(
                      'text-[10px] tracking-tight mt-0.5 transition-all duration-200',
                      active ? 'font-bold' : 'font-medium opacity-75'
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
