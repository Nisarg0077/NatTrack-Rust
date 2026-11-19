import React from 'react';
import { LayoutGrid, Layers, Activity, Download, Settings, Search } from 'lucide-react';
import { clsx } from 'clsx';
import { formatBitsPerSec } from '../../utils/formatters';

export type NavTab = 'overview' | 'apps' | 'analytics' | 'export' | 'settings';

export interface MobileCapsuleNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onSearchClick: () => void;
  currentDownloadBps?: number;
}

export const MobileCapsuleNav: React.FC<MobileCapsuleNavProps> = ({
  currentTab,
  onSelectTab,
  onSearchClick,
  currentDownloadBps = 0,
}) => {
  const tabs: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={18} /> },
    { id: 'apps', label: 'Apps', icon: <Layers size={18} /> },
    { id: 'analytics', label: 'Analytics', icon: <Activity size={18} /> },
    { id: 'export', label: 'Export', icon: <Download size={18} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
  ];

  const speed = formatBitsPerSec(currentDownloadBps);

  return (
    <div className="fixed bottom-5 left-0 right-0 z-40 flex flex-col items-center pointer-events-none md:hidden px-4">
      {/* Floating Telemetry Mini-Bar (inspired by the mini player in ref_android.png) */}
      {currentDownloadBps > 0 && (
        <div className="pointer-events-auto mb-2 glass-capsule px-4 py-1.5 flex items-center gap-3 shadow-glass-subtle animate-in slide-in-from-bottom-2 fade-in">
          <div className="w-2 h-2 rounded-full bg-ios-blue animate-pulse" />
          <span className="text-[11px] font-semibold text-text-primary tracking-tight">
            Live Stream: <span className="text-ios-blue">{speed.value} {speed.unit}</span>
          </span>
        </div>
      )}

      {/* Main Floating Capsule Navigation + Floating Search Pill (exact match to ref_android.png) */}
      <div className="flex items-center gap-2.5 pointer-events-auto">
        <nav
          className="glass-capsule flex items-center p-1.5 shadow-glass-elevated border border-white/20 dark:border-white/15"
          role="navigation"
          aria-label="Mobile Navigation"
        >
          {tabs.map((tab) => {
            const isActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={clsx(
                  'relative flex items-center justify-center p-3 rounded-capsule transition-all duration-200 outline-none active:scale-95',
                  isActive
                    ? 'bg-white/25 dark:bg-white/20 text-white shadow-glass-subtle specular-rim scale-105'
                    : 'text-text-secondary hover:text-text-primary hover:bg-white/5'
                )}
                aria-label={tab.label}
              >
                {tab.icon}
              </button>
            );
          })}
        </nav>

        {/* Separate Floating Circular Search Pill (from ref_android.png) */}
        <button
          onClick={onSearchClick}
          className="glass-capsule w-12 h-12 flex items-center justify-center text-text-primary hover:bg-white/20 dark:hover:bg-white/15 active:scale-95 shadow-glass-elevated border border-white/20 dark:border-white/15 transition-all"
          aria-label="Quick Search"
        >
          <Search size={18} />
        </button>
      </div>
    </div>
  );
};
