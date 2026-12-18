import React, { useState, useMemo } from 'react';
import { Search, Layers, Smartphone, Cpu, X } from 'lucide-react';
import { M3Card, M3ConnectedGroup } from './MaterialComponents';
import { formatBytes, formatPercentage } from '../../utils/formatters';
import type { AppUsage } from '../../types/telemetry';

export interface MaterialAppsProps {
  apps: AppUsage[];
  onSelectApp: (app: AppUsage) => void;
}

type AppCategory = 'all' | 'user' | 'system';
type SortField = 'total' | 'rx' | 'tx' | 'name';

export const MaterialApps: React.FC<MaterialAppsProps> = ({ apps, onSelectApp }) => {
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
      pkg.startsWith('com.samsung.') ||
      pkg.startsWith('com.miui.') ||
      pkg.startsWith('system')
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
    <div className="space-y-3">
      {/* 1. M3 Pill SearchBar */}
      <div
        className="flex items-center gap-3 px-4 py-3 rounded-full"
        style={{ backgroundColor: 'var(--m3-surface-container-high)' }}
      >
        <Search size={18} style={{ color: 'var(--m3-on-surface-variant)' }} />
        <input
          type="text"
          placeholder="Search apps or package name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-transparent text-sm focus:outline-none"
          style={{ color: 'var(--m3-on-surface)' }}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="p-1 rounded-full cursor-pointer"
            style={{ color: 'var(--m3-on-surface-variant)' }}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* 2. Connected Category & Sort Controls */}
      <div className="flex flex-col gap-2 overflow-x-auto no-scrollbar">
        <M3ConnectedGroup
          value={category}
          onChange={setCategory}
          options={[
            { value: 'all', label: 'All', icon: <Layers size={13} /> },
            { value: 'user', label: 'User Apps', icon: <Smartphone size={13} /> },
            { value: 'system', label: 'System', icon: <Cpu size={13} /> },
          ]}
        />
        <M3ConnectedGroup
          value={sortBy}
          onChange={setSortBy}
          options={[
            { value: 'total', label: 'Total' },
            { value: 'rx', label: 'Download' },
            { value: 'tx', label: 'Upload' },
            { value: 'name', label: 'A–Z' },
          ]}
        />
      </div>

      {/* 3. M3 Expressive App List */}
      <M3Card tone="low" className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold uppercase tracking-wider opacity-75">
            Applications ({filteredApps.length})
          </span>
          <span className="text-xs font-mono font-bold" style={{ color: 'var(--m3-primary)' }}>
            {formatBytes(totalAppBandwidth)}
          </span>
        </div>

        {filteredApps.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center opacity-60">
            <Layers size={34} className="mb-2" />
            <span className="text-xs">No matching applications</span>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredApps.map((app) => {
              const share = formatPercentage(app.total_bytes, totalAppBandwidth);
              return (
                <button
                  key={app.package_name}
                  type="button"
                  onClick={() => onSelectApp(app)}
                  className="w-full text-left p-3 rounded-[18px] m3-pressable flex items-center justify-between gap-3 cursor-pointer"
                  style={{ backgroundColor: 'var(--m3-surface-container)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-[14px] flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden"
                      style={{
                        backgroundColor: 'var(--m3-primary-container)',
                        color: 'var(--m3-on-primary-container)',
                      }}
                    >
                      {app.icon_base64 ? (
                        <img
                          src={`data:image/png;base64,${app.icon_base64}`}
                          alt={app.app_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        app.app_name.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{app.app_name}</div>
                      <div
                        className="text-[11px] font-mono truncate"
                        style={{ color: 'var(--m3-on-surface-variant)' }}
                      >
                        {app.package_name}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-xs font-bold">{formatBytes(app.total_bytes)}</div>
                    <div className="text-[10px]" style={{ color: 'var(--m3-primary)' }}>
                      {share}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </M3Card>
    </div>
  );
};
