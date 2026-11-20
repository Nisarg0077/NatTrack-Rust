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
      {/* 1. Telemetry Mini-Pill (from ref_android.png) */}
      {currentDownloadBps > 0 && (
        <div className="pointer-events-auto mb-2 glass-capsule px-3.5 py-1 flex items-center gap-2 border border-white/15 text-[10px] font-mono tabular-nums shadow-sm animate-in slide-in-from-bottom-2 fade-in">
          <span className="w-1.5 h-1.5 rounded-full bg-ios-blue animate-pulse" />
          <span className="text-text-secondary">Live</span>
          <span className="font-bold text-text-primary">{speed.value} {speed.unit}</span>
        </div>
      )}

      {/* 2. Apple Floating Capsule Dock + Circular Search Sphere */}
      <div className="flex items-center gap-2 pointer-events-auto">
        <nav
          className="glass-capsule flex items-center p-1 border border-white/15 dark:border-white/10"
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
                  'relative flex items-center justify-center p-2.5 rounded-capsule transition-all duration-200 outline-none active:scale-95',
                  isActive
                    ? 'bg-white/20 dark:bg-white/15 text-white border border-white/20 shadow-sm'
                    : 'text-text-secondary hover:text-text-primary hover:bg-white/5'
                )}
                aria-label={tab.label}
              >
                {tab.icon}
              </button>
            );
          })}
        </nav>

        {/* Circular Glass Search Orb */}
        <button
          onClick={onSearchClick}
          className="w-11 h-11 rounded-full glass-capsule flex items-center justify-center text-text-secondary hover:text-text-primary border border-white/15 dark:border-white/10 active:scale-95 transition-all shadow-sm"
          aria-label="Search Applications"
        >
          <Search size={17} />
        </button>
      </div>
    </div>
  );
};
