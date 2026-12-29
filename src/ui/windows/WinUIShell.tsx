import React, { useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Layers,
  Activity,
  Download,
  Settings,
  Menu,
  RotateCw,
  Sun,
  Moon,
  Wifi,
  Network,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  Minus,
  Square,
  Copy,
} from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { clsx } from 'clsx';
import { WinUIButton, WinUISegmented } from './WinUIComponents';
import { TelemetryStatusBadge } from '../../components/common/TelemetryStatusBadge';
import type { NavTab, NotificationMessage } from '../../hooks/useTelemetry';
import type { DateRangeFilter, TelemetryMetadata } from '../../types/telemetry';

export interface WinUIShellProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  title: string;
  activeInterface?: string | null;
  metadata?: TelemetryMetadata | null;
  appVersion?: string;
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

export const WinUIShell: React.FC<WinUIShellProps> = ({
  currentTab,
  onSelectTab,
  title,
  activeInterface,
  metadata,
  appVersion = '2.1.0',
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
  const [paneExpanded, setPaneExpanded] = useState(true);
  const [isMaximized, setIsMaximized] = useState(false);
  const [mainTopPadding, setMainTopPadding] = useState(80);
  const pillBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pillBarRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updatePadding = () => {
      const h = el.getBoundingClientRect().height;
      setMainTopPadding(Math.max(80, Math.ceil(h + 26)));
    };
    updatePadding();
    const observer = new ResizeObserver(updatePadding);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleMinimize = () => {
    try {
      getCurrentWindow().minimize();
    } catch {}
  };

  const handleToggleMaximize = async () => {
    try {
      const win = getCurrentWindow();
      await win.toggleMaximize();
      setIsMaximized(await win.isMaximized());
    } catch {}
  };

  const handleClose = () => {
    try {
      getCurrentWindow().close();
    } catch {}
  };

  const primaryItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={16} /> },
    { id: 'apps', label: 'Applications', icon: <Layers size={16} /> },
    { id: 'analytics', label: 'Analytics & Trends', icon: <Activity size={16} /> },
    { id: 'export', label: 'Export Reports', icon: <Download size={16} /> },
  ];

  const dateOptions: { value: DateRangeFilter; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
  ];

  const renderNavItem = (item: { id: NavTab; label: string; icon: React.ReactNode }) => {
    const isActive = currentTab === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectTab(item.id)}
        title={paneExpanded ? undefined : item.label}
        aria-current={isActive ? 'page' : undefined}
        className={clsx(
          'relative w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all duration-120 cursor-pointer select-none outline-none',
          isActive
            ? 'bg-[var(--win-subtle-hover)] text-[var(--win-text-primary)] font-semibold'
            : 'text-[var(--win-text-secondary)] hover:bg-[var(--win-subtle)] hover:text-[var(--win-text-primary)]'
        )}
      >
        {isActive && (
          <span
            className="winui-nav-indicator absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full"
            style={{ backgroundColor: 'var(--win-accent)' }}
          />
        )}
        <span className="shrink-0 flex items-center justify-center w-4">{item.icon}</span>
        {paneExpanded && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  return (
    <div className="winui-root winui-mica-backdrop flex flex-col h-screen w-screen overflow-hidden select-none">
      {/* 0. Seamless WinUI 3 Custom Titlebar (Draggable + Caption Buttons) */}
      <div
        data-tauri-drag-region
        onDoubleClick={handleToggleMaximize}
        className="h-9 shrink-0 flex items-center justify-between pl-3 pr-0 select-none"
      >
        <div data-tauri-drag-region className="flex items-center gap-2 pointer-events-none">
          <div
            className="w-4 h-4 rounded-[4px] flex items-center justify-center"
            style={{ backgroundColor: 'var(--win-accent)', color: 'var(--win-on-accent)' }}
          >
            <Network size={10} />
          </div>
          <span className="text-[12px] font-medium text-[var(--win-text-secondary)]">
            NetTrack — Network Telemetry
          </span>
        </div>

        <div className="flex items-center h-full">
          <button
            type="button"
            onClick={handleMinimize}
            className="w-11 h-full flex items-center justify-center hover:bg-[var(--win-subtle-hover)] text-[var(--win-text-primary)] transition-colors cursor-pointer"
            aria-label="Minimize"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            onClick={handleToggleMaximize}
            className="w-11 h-full flex items-center justify-center hover:bg-[var(--win-subtle-hover)] text-[var(--win-text-primary)] transition-colors cursor-pointer"
            aria-label="Maximize"
          >
            {isMaximized ? <Copy size={11} /> : <Square size={11} />}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="w-11 h-full flex items-center justify-center hover:bg-[#C42B1C] hover:text-white text-[var(--win-text-primary)] transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden px-2 pb-2 gap-2">
      {/* 1. WinUI 3 Frosted Acrylic NavigationView Left Pane */}
      <aside
        className={clsx(
          'winui-acrylic flex flex-col h-full shrink-0 rounded-2xl border border-[var(--win-stroke)] transition-[width] duration-150 ease-out overflow-hidden',
          paneExpanded ? 'w-60' : 'w-14'
        )}
      >
        {/* Top Hamburger + Brand */}
        <div className="flex items-center gap-2.5 px-2.5 h-14 py-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaneExpanded((v) => !v)}
            className="w-9 h-8 rounded-xl flex items-center justify-center hover:bg-[var(--win-subtle)] text-[var(--win-text-primary)] cursor-pointer"
            aria-label="Toggle Navigation Pane"
            aria-expanded={paneExpanded}
          >
            <Menu size={16} />
          </button>
          {paneExpanded && (
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--win-accent)', color: 'var(--win-on-accent)' }}
              >
                <Network size={15} />
              </div>
              <div className="truncate">
                <span className="text-[13px] font-semibold tracking-tight block leading-tight">
                  NetTrack
                </span>
                <span className="text-[10px] text-[var(--win-text-tertiary)] block leading-tight">
                  v{appVersion} • WinUI 3
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-2 py-1 space-y-1 overflow-y-auto">
          {primaryItems.map(renderNavItem)}
        </nav>

        {/* Bottom Footer: Hardware Info & Settings */}
        <div className="px-2 py-2 border-t border-[var(--win-stroke)] space-y-1.5">
          {paneExpanded && (
            <div className="px-3 py-2 rounded-xl bg-[var(--win-subtle)] border border-[var(--win-stroke)] space-y-1.5 text-[11px]">
              <div className="flex items-center gap-2">
                <Wifi size={13} className="shrink-0" style={{ color: 'var(--win-success)' }} />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] text-[var(--win-text-tertiary)]">Active Adapter</div>
                  <div className="font-medium truncate text-[var(--win-text-primary)]">
                    {activeInterface || 'Detecting...'}
                  </div>
                </div>
              </div>
              {metadata && (
                <div className="pt-1 border-t border-[var(--win-stroke)] flex justify-start">
                  <TelemetryStatusBadge metadata={metadata} variant="windows" compact />
                </div>
              )}
            </div>
          )}
          {renderNavItem({ id: 'settings', label: 'Settings', icon: <Settings size={16} /> })}
        </div>
      </aside>

      {/* 2. Main Content Frame (no overflow-hidden wrapper around <header> so WebView2 composites backdrop-filter blur) */}
      <div className="relative flex-1 flex flex-col h-full rounded-2xl border border-[var(--win-stroke)]">
        {/* Dedicated acrylic background layer clipped to frame corners */}
        <div
          className="absolute inset-0 z-0 rounded-2xl winui-acrylic pointer-events-none"
          aria-hidden="true"
        />

        {/* Scrollable Page Content (rendered before <header>, clipped cleanly to rounded corners) */}
        <main
          className="relative z-10 flex-1 overflow-y-auto rounded-2xl px-6 pb-6"
          style={{ paddingTop: `${mainTopPadding}px` }}
        >
          <div key={currentTab} className="max-w-7xl mx-auto winui-tab-enter">
            {children}
          </div>
        </main>

        {/* Transparent Floating CommandBar — Individual Frosted Glass Pills (unclipped sibling above <main>) */}
        <header className="absolute top-0 left-0 right-0 z-30 px-5 pt-4 pb-2 pointer-events-none flex flex-col gap-2">
          <div
            ref={pillBarRef}
            className="max-w-7xl w-full mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-2"
          >
            {/* Floating Title Pill */}
            <div className="pointer-events-auto winui-glass-pill px-4 py-1.5 rounded-full shrink-0">
              <h1 className="text-[18px] font-semibold tracking-tight leading-6 text-[var(--win-text-primary)] whitespace-nowrap">
                {title}
              </h1>
            </div>

            <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
              <div className="winui-glass-pill rounded-full p-0.5">
                <WinUISegmented
                  options={dateOptions}
                  value={selectedRange}
                  onChange={onSelectRange}
                  className="bg-transparent border-0"
                />
              </div>

              <div className="winui-glass-pill rounded-full">
                <WinUIButton
                  variant="subtle"
                  onClick={onRefresh}
                  disabled={isRefreshing}
                  className="rounded-full px-3.5"
                  icon={
                    <RotateCw
                      size={14}
                      className={isRefreshing ? 'animate-spin' : undefined}
                    />
                  }
                >
                  Refresh
                </WinUIButton>
              </div>

              <div className="winui-glass-pill rounded-full">
                <WinUIButton
                  variant="subtle"
                  onClick={onToggleTheme}
                  aria-label="Toggle Theme"
                  className="w-8 h-8 p-0 rounded-full"
                  icon={theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                />
              </div>
            </div>
          </div>

          {/* WinUI 3 Rounded InfoBar Notification */}
          {notification && (
            <div className="max-w-7xl w-full mx-auto pointer-events-auto" role="status" aria-live="polite">
              <div className="winui-infobar-enter winui-glass-infobar flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl text-[13px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  {notification.type === 'success' && (
                    <CheckCircle2 size={16} className="shrink-0" style={{ color: 'var(--win-success)' }} />
                  )}
                  {notification.type === 'error' && (
                    <AlertCircle size={16} className="shrink-0" style={{ color: 'var(--win-critical)' }} />
                  )}
                  {notification.type === 'info' && (
                    <Info size={16} className="shrink-0" style={{ color: 'var(--win-accent)' }} />
                  )}
                  <span className="font-semibold shrink-0">{notification.title}</span>
                  <span className="text-[var(--win-text-secondary)] truncate">
                    {notification.message}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDismissNotification}
                  className="p-1 rounded-full hover:bg-[var(--win-subtle)] text-[var(--win-text-secondary)] cursor-pointer shrink-0"
                  aria-label="Dismiss"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
        </header>
      </div>
      </div>
    </div>
  );
};
