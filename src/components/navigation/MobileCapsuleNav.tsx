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
    { id: 'overview', label: 'Overview', icon: <LayoutGrid size={20} /> },
    { id: 'apps', label: 'Apps', icon: <Layers size={20} /> },
    { id: 'analytics', label: 'Analytics', icon: <Activity size={20} /> },
    { id: 'export', label: 'Export', icon: <Download size={20} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={20} /> },
  ];

  const speed = formatBitsPerSec(currentDownloadBps);

  return (
    <div className="fixed bottom-6 left-0 right-0 z-40 flex flex-col items-center pointer-events-none md:hidden px-4">
      {/* 1. Floating Telemetry Mini-Bar (from ref_android.png) */}
      {currentDownloadBps > 0 && (
        <div className="pointer-events-auto mb-2.5 glass-capsule px-4 py-1.5 flex items-center gap-2.5 shadow-glass-elevated border border-white/20 animate-in slide-in-from-bottom-2 fade-in">
          <div className="w-2.5 h-2.5 rounded-full bg-ios-blue animate-ping" />
          <span className="text-[11px] font-bold text-text-primary tracking-tight">
            Live Stream: <span className="text-ios-blue ml-1">{speed.value} {speed.unit}</span>
          </span>
        </div>
      )}

      {/* 2. Main Floating Capsule Navigation Island + Circular Search Glass Sphere (exact match to ref_android.png) */}
      <div className="flex items-center gap-3 pointer-events-auto">
        <nav
          className="glass-capsule flex items-center p-2 shadow-glass-elevated border border-white/25 dark:border-white/20"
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
                  'relative flex items-center justify-center p-3 rounded-capsule transition-all duration-300 outline-none active:scale-90',
                  isActive
                    ? 'bg-gradient-to-b from-white/30 to-white/10 dark:from-white/25 dark:to-white/5 text-white shadow-glass-elevated border border-white/35 scale-105'
                    : 'text-text-secondary hover:text-text-primary hover:bg-white/10'
                )}
                aria-label={tab.label}
              >
                {tab.icon}
                {isActive && (
                  <span className="absolute -bottom-1 w-1 h-1 rounded-full bg-white shadow-sm" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Circular Glass Search Pill (exact match to circular glass sphere in ref_android.png) */}
        <button
          onClick={onSearchClick}
          className="w-13 h-13 p-3.5 rounded-full glass-capsule flex items-center justify-center text-text-primary hover:text-white border border-white/25 dark:border-white/20 shadow-glass-elevated active:scale-90 transition-all"
          aria-label="Search Applications"
        >
          <Search size={20} />
        </button>
      </div>
    </div>
  );
};
