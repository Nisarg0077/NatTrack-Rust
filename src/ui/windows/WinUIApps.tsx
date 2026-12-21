import React, { useState, useMemo } from 'react';
import { Search, Layers, Smartphone, Cpu, X } from 'lucide-react';
import { WinUICard, WinUISegmented } from './WinUIComponents';
import { AppIcon } from '../../components/common/AppIcon';
import { formatBytes, formatPercentage } from '../../utils/formatters';
import type { AppUsage } from '../../types/telemetry';

export interface WinUIAppsProps {
  apps: AppUsage[];
  onSelectApp: (app: AppUsage) => void;
}

type AppCategory = 'all' | 'user' | 'system';
type SortField = 'total' | 'rx' | 'tx' | 'name';

export const WinUIApps: React.FC<WinUIAppsProps> = ({ apps, onSelectApp }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<AppCategory>('all');
  const [sortBy, setSortBy] = useState<SortField>('total');

  const totalAppBandwidth = useMemo(
    () => apps.reduce((acc, a) => acc + a.total_bytes, 0),
    [apps]
  );

  const isSystemApp = (app: AppUsage) => {
    const pkg = app.package_name.toLowerCase();
    return (
      pkg.startsWith('android') ||
      pkg.startsWith('com.android.') ||
      pkg.startsWith('com.google.android.') ||
      pkg.startsWith('system') ||
      pkg === 'svchost.exe' ||
      pkg === 'system'
    );
  };

  const filteredApps = useMemo(() => {
    return apps
      .filter((app) => {
        if (category === 'user' && isSystemApp(app)) return false;
        if (category === 'system' && !isSystemApp(app)) return false;
        if (!searchQuery) return true;
        const q = searchQuery.toLowerCase();
        return (
          app.app_name.toLowerCase().includes(q) ||
          app.package_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.app_name.localeCompare(b.app_name);
        if (sortBy === 'rx') return b.rx_bytes - a.rx_bytes;
        if (sortBy === 'tx') return b.tx_bytes - a.tx_bytes;
        return b.total_bytes - a.total_bytes;
      });
  }, [apps, searchQuery, category, sortBy]);

  return (
    <div className="space-y-4">
      {/* WinUI 3 AutoSuggestBox + Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--win-text-tertiary)]"
          />
          <input
            type="text"
            placeholder="Find an application or process..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 rounded-full bg-[var(--win-card)] border border-[var(--win-stroke)] text-[13px] text-[var(--win-text-primary)] placeholder:text-[var(--win-text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--win-accent)]/50"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--win-text-tertiary)] hover:text-[var(--win-text-primary)] cursor-pointer"
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <WinUISegmented
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'All', icon: <Layers size={13} /> },
            { value: 'user', label: 'User', icon: <Smartphone size={13} /> },
            { value: 'system', label: 'System', icon: <Cpu size={13} /> },
          ]}
        />

        <WinUISegmented
          value={sortBy}
          onChange={setSortBy}
          options={[
            { value: 'total', label: 'Total' },
            { value: 'rx', label: '↓ Download' },
            { value: 'tx', label: '↑ Upload' },
            { value: 'name', label: 'Name' },
          ]}
        />
      </div>

      {/* WinUI 3 ListView Card */}
      <WinUICard
        title={`Applications (${filteredApps.length})`}
        subtitle="Windows per-process totals are estimated from active socket counts • Click any process for 7-day history"
        action={
          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-semibold border"
              style={{
                borderColor: 'var(--win-stroke-strong)',
                color: 'var(--win-warning)',
                backgroundColor: 'var(--win-subtle)',
              }}
              title="Windows currently estimates per-app traffic from active TCP/UDP socket counts. System totals are measured directly from adapter counters."
            >
              Estimated
            </span>
            <span className="text-[12px] font-mono font-semibold" style={{ color: 'var(--win-accent)' }}>
              Total: {formatBytes(totalAppBandwidth)}
            </span>
          </div>
        }
      >
        {filteredApps.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-[var(--win-text-secondary)]">
            <Layers size={32} className="opacity-30 mb-2" />
            <span className="text-[13px]">No applications match the current filter</span>
          </div>
        ) : (
          <div className="divide-y divide-[var(--win-stroke)] -mx-4 px-4">
            {filteredApps.map((app) => {
              const share = formatPercentage(app.total_bytes, totalAppBandwidth);
              return (
                <button
                  key={app.package_name}
                  type="button"
                  onClick={() => onSelectApp(app)}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-[4px] hover:bg-[var(--win-subtle)] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon
                      packageName={app.package_name}
                      appName={app.app_name}
                      initialIcon={app.icon_base64}
                      className="w-9 h-9 rounded-[6px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] text-[13px]"
                      fallbackColor="var(--win-accent)"
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[var(--win-text-primary)] truncate">
                        {app.app_name}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--win-text-tertiary)] truncate">
                        {app.package_name}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 shrink-0 tabular-nums">
                    <div className="text-right">
                      <div className="text-[13px] font-semibold text-[var(--win-text-primary)]">
                        {formatBytes(app.total_bytes)}
                      </div>
                      <div className="text-[11px] text-[var(--win-text-secondary)]">
                        ↓ {formatBytes(app.rx_bytes)} • ↑ {formatBytes(app.tx_bytes)}
                      </div>
                    </div>
                    <div className="min-w-[48px] text-right text-[12px] font-mono font-semibold" style={{ color: 'var(--win-accent)' }}>
                      {share}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </WinUICard>
    </div>
  );
};
