import React from 'react';
import { LayoutGrid, Layers, Activity, Download, Settings, Wifi, Network } from 'lucide-react';
import { clsx } from 'clsx';
import type { NavTab } from './MobileCapsuleNav';

export interface DesktopSidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  activeInterface?: string | null;
  appVersion?: string;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentTab,
  onSelectTab,
  activeInterface,
  appVersion = '2.0.0',
}) => {
  const telemetryNavItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={16} /> },
    { id: 'apps', label: 'Applications', icon: <Layers size={16} /> },
    { id: 'analytics', label: 'Analytics & Trends', icon: <Activity size={16} /> },
  ];

  const managementNavItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'export', label: 'Export Reports', icon: <Download size={16} /> },
    { id: 'settings', label: 'Preferences', icon: <Settings size={16} /> },
  ];

  return (
    <aside
      className="hidden md:flex flex-col w-64 h-full glass-panel border-r border-glass-border rounded-none p-4 select-none shrink-0"
      aria-label="Desktop Navigation Sidebar"
    >
      {/* Brand Header (macOS Tahoe style) */}
      <div className="flex items-center gap-3 px-2 py-3 mb-4">
        <div className="w-8 h-8 rounded-squircle-sm bg-gradient-to-br from-ios-blue to-accent-cyan p-0.5 shadow-md flex items-center justify-center">
          <Network className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-tight text-text-primary">NetTrack</h2>
          <span className="text-[10px] font-semibold text-text-secondary uppercase tracking-wider">
            v{appVersion} • Rust
          </span>
        </div>
      </div>

      {/* Navigation Sections (matching ref_desktop.png sidebar) */}
      <nav className="flex-1 space-y-6">
        <div>
          <span className="px-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Telemetry
          </span>
          <div className="mt-2 space-y-1">
            {telemetryNavItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={clsx(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-squircle-sm text-xs font-medium transition-all duration-150 outline-none active:scale-[0.98]',
                    isActive
                      ? 'bg-ios-blue text-white shadow-glass-glow-blue font-semibold specular-rim'
                      : 'text-text-secondary hover:text-text-primary hover:bg-white/10 dark:hover:bg-white/5'
                  )}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="px-3 text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
            Management
          </span>
          <div className="mt-2 space-y-1">
            {managementNavItems.map((item) => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={clsx(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-squircle-sm text-xs font-medium transition-all duration-150 outline-none active:scale-[0.98]',
                    isActive
                      ? 'bg-ios-blue text-white shadow-glass-glow-blue font-semibold specular-rim'
                      : 'text-text-secondary hover:text-text-primary hover:bg-white/10 dark:hover:bg-white/5'
                  )}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Bottom Status Card (Active Hardware Interface) */}
      <div className="mt-auto pt-3 border-t border-separator">
        <div className="glass-panel p-2.5 rounded-squircle-sm flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 overflow-hidden">
            <Wifi size={14} className="text-ios-green shrink-0 animate-pulse" />
            <div className="flex flex-col truncate">
              <span className="text-[10px] text-text-secondary">Hardware</span>
              <span className="font-semibold truncate text-[11px] text-text-primary">
                {activeInterface || 'Detecting...'}
              </span>
            </div>
          </div>
          <span className="w-2 h-2 rounded-full bg-ios-green shadow-[0_0_8px_rgba(52,199,89,0.8)]" />
        </div>
      </div>
    </aside>
  );
};
