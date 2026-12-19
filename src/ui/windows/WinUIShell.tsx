import React, { useState } from 'react';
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
import type { NavTab, NotificationMessage } from '../../hooks/useTelemetry';
import type { DateRangeFilter } from '../../types/telemetry';

export interface WinUIShellProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  title: string;
  activeInterface?: string | null;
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
  appVersion = '2.0.0',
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
        className={clsx(
          'relative w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all duration-120 cursor-pointer select-none outline-none',
          isActive
            ? 'bg-[var(--win-subtle-hover)] text-[var(--win-text-primary)] font-semibold'
            : 'text-[var(--win-text-secondary)] hover:bg-[var(--win-subtle)] hover:text-[var(--win-text-primary)]'
        )}
      >
        {isActive && (
          <span
            className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full"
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
        <div className="flex items-center gap-2.5 px-2.5 h-13 py-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaneExpanded((v) => !v)}
            className="w-9 h-8 rounded-xl flex items-center justify-center hover:bg-[var(--win-subtle)] text-[var(--win-text-primary)] cursor-pointer"
            aria-label="Toggle Navigation Pane"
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
            <div className="px-3 py-2 rounded-xl bg-[var(--win-subtle)] border border-[var(--win-stroke)] flex items-center gap-2 text-[11px]">
              <Wifi size={13} className="shrink-0" style={{ color: 'var(--win-success)' }} />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] text-[var(--win-text-tertiary)]">Active Adapter</div>
                <div className="font-medium truncate text-[var(--win-text-primary)]">
                  {activeInterface || 'Detecting...'}
                </div>
              </div>
            </div>
          )}
          {renderNavItem({ id: 'settings', label: 'Settings', icon: <Settings size={16} /> })}
        </div>
      </aside>

      {/* 2. Main Content Frame (Windows Photos Style Rounded Acrylic Container) */}
      <div className="flex-1 flex flex-col h-full overflow-hidden rounded-2xl border border-[var(--win-stroke)] winui-acrylic">
        {/* WinUI 3 Frosted CommandBar Header */}
        <header className="shrink-0 px-6 pt-4 pb-3 border-b border-[var(--win-stroke)]">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight leading-7 text-[var(--win-text-primary)]">
                {title}
              </h1>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <WinUISegmented
                options={dateOptions}
                value={selectedRange}
                onChange={onSelectRange}
              />

              <WinUIButton
                variant="standard"
                onClick={onRefresh}
                disabled={isRefreshing}
                icon={
                  <RotateCw
                    size={14}
                    className={isRefreshing ? 'animate-spin' : undefined}
                  />
                }
              >
                Refresh
              </WinUIButton>

              <WinUIButton
                variant="subtle"
                onClick={onToggleTheme}
                aria-label="Toggle Theme"
                className="w-8 h-8 p-0"
                icon={theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              />
            </div>
          </div>
        </header>

        {/* WinUI 3 Rounded InfoBar Notification */}
        {notification && (
          <div className="shrink-0 px-6 pt-3 max-w-7xl w-full mx-auto">
            <div
              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-[13px] shadow-sm"
              style={{
                backgroundColor: 'var(--win-card-secondary)',
                borderColor: 'var(--win-stroke-strong)',
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {notification.type === 'success' && (
                  <CheckCircle2 size={16} style={{ color: 'var(--win-success)' }} />
                )}
                {notification.type === 'error' && (
                  <AlertCircle size={16} style={{ color: 'var(--win-critical)' }} />
                )}
                {notification.type === 'info' && (
                  <Info size={16} style={{ color: 'var(--win-accent)' }} />
                )}
                <span className="font-semibold">{notification.title}</span>
                <span className="text-[var(--win-text-secondary)] truncate">
                  {notification.message}
                </span>
              </div>
              <button
                type="button"
                onClick={onDismissNotification}
                className="p-1 rounded-full hover:bg-[var(--win-subtle)] text-[var(--win-text-secondary)] cursor-pointer"
                aria-label="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Page Content */}
        <main className="flex-1 overflow-y-auto px-6 py-5">
          <div className="max-w-7xl mx-auto">{children}</div>
        </main>
      </div>
      </div>
    </div>
  );
};
