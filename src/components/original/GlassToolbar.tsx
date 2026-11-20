import React from 'react';
import { RotateCw, Sun, Moon } from 'lucide-react';
import { DateSelectorBar } from './DateSelectorBar';
import type { DateRangeFilter } from '../../types/telemetry';

export interface GlassToolbarProps {
  title: string;
  activeInterface?: string;
  isLive?: boolean;
  selectedRange: DateRangeFilter;
  onSelectRange: (range: DateRangeFilter) => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const GlassToolbar: React.FC<GlassToolbarProps> = ({
  title = 'Overview',
  activeInterface = 'Cellular / Wi-Fi',
  isLive = true,
  selectedRange,
  onSelectRange,
  onRefresh,
  isRefreshing = false,
  theme,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-30 pt-9 sm:pt-4 pb-2 px-4 select-none glass-card border-x-0 border-t-0 rounded-none bg-black/40 dark:bg-black/40 backdrop-blur-2xl">
      <div className="max-w-6xl mx-auto">
        {/* Top Row: Title + ConnectionStatusPill + FloatingActionPill */}
        <div className="flex items-center justify-between gap-3 mb-2.5">
          {/* Left: Title + Status Pill */}
          <div className="flex items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-text-primary">
              {title}
            </h1>

            {/* ConnectionStatusPill */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2C2C2E] text-[11px] font-semibold text-text-secondary border border-white/5">
              {isLive && (
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-ios-green opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-ios-green"></span>
                </span>
              )}
              <span>Live Telemetry</span>
              {activeInterface && (
                <>
                  <span className="text-text-tertiary">•</span>
                  <span className="text-text-primary font-mono">{activeInterface}</span>
                </>
              )}
            </div>
          </div>

          {/* Right: Refresh Pill + Theme Pill */}
          <div className="flex items-center gap-2">
            {/* FloatingActionPill (Refresh) */}
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-ios-blue text-white text-xs font-semibold shadow-sm hover:brightness-110 active:scale-95 transition-all"
            >
              <RotateCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>

            {/* Theme Toggle Pill */}
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-full bg-[#2C2C2E] text-text-secondary hover:text-white border border-white/5 active:scale-95 transition-all"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>

        {/* Bottom Row: DateSelectorBar */}
        <div className="pt-1">
          <DateSelectorBar
            selectedRange={selectedRange}
            onSelectRange={onSelectRange}
          />
        </div>
      </div>
    </header>
  );
};
