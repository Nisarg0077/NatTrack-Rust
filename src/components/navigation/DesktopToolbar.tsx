import React from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Sun, Moon, Search } from 'lucide-react';
import { GlassSegmented } from '../glass/GlassSegmented';
import type { DateRangeFilter } from '../../types/telemetry';

export interface DesktopToolbarProps {
  title: string;
  subtitle?: string;
  filter: DateRangeFilter;
  onFilterChange: (filter: DateRangeFilter) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSearchClick?: () => void;
}

export const DesktopToolbar: React.FC<DesktopToolbarProps> = ({
  title,
  subtitle,
  filter,
  onFilterChange,
  onRefresh,
  isRefreshing = false,
  theme,
  onToggleTheme,
  onSearchClick,
}) => {
  const filterOptions = [
    { value: 'today' as DateRangeFilter, label: 'Today' },
    { value: 'yesterday' as DateRangeFilter, label: 'Yesterday' },
    { value: '7d' as DateRangeFilter, label: '7D' },
    { value: '30d' as DateRangeFilter, label: '30D' },
  ];

  return (
    <header className="flex items-center justify-between px-4 sm:px-6 pt-9 sm:pt-3.5 pb-3.5 glass-panel border-b border-glass-border rounded-none select-none shrink-0 z-20">
      {/* Left Navigation History & Breadcrumb (macOS Tahoe style from ref_desktop.png) */}
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-1 bg-white/5 dark:bg-white/[0.03] border border-white/10 dark:border-white/5 rounded-capsule p-0.5">
          <button
            className="p-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-white/10 transition-colors"
            aria-label="Back"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            className="p-1 rounded-full text-text-secondary hover:text-text-primary hover:bg-white/10 transition-colors"
            aria-label="Forward"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div>
          <h1 className="text-base font-bold tracking-tight text-text-primary leading-tight">{title}</h1>
          {subtitle && <p className="text-[11px] text-text-secondary">{subtitle}</p>}
        </div>
      </div>

      {/* Right Action Cluster: Date Segmented Control, Search, Refresh, Theme Toggle */}
      <div className="flex items-center gap-3">
        {onSearchClick && (
          <button
            onClick={onSearchClick}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-capsule bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-text-secondary hover:text-text-primary transition-all"
          >
            <Search size={14} />
            <span>Search...</span>
          </button>
        )}

        <GlassSegmented
          options={filterOptions}
          value={filter}
          onChange={onFilterChange}
          size="sm"
          className="hidden lg:inline-flex"
        />

        <button
          onClick={onRefresh}
          className="p-2 rounded-capsule glass-panel text-text-secondary hover:text-text-primary hover:bg-white/10 active:scale-95 transition-all"
          aria-label="Refresh telemetry"
          disabled={isRefreshing}
        >
          <RotateCw size={15} className={isRefreshing ? 'animate-spin text-ios-blue' : ''} />
        </button>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-capsule glass-panel text-text-secondary hover:text-text-primary hover:bg-white/10 active:scale-95 transition-all"
          aria-label="Toggle dark/light appearance"
        >
          {theme === 'dark' ? <Sun size={15} className="text-ios-yellow" /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
};
