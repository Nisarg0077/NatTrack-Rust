import React, { useState, useMemo } from 'react';
import { Search, ArrowUpDown, Layers } from 'lucide-react';
import { GlassCard } from '../../components/glass';
import { formatBytes, formatPercentage } from '../../utils/formatters';
import type { AppUsage } from '../../types/telemetry';

export interface AppsViewProps {
  apps: AppUsage[];
  onSelectApp: (app: AppUsage) => void;
}

export const AppsView: React.FC<AppsViewProps> = ({ apps, onSelectApp }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'total' | 'rx' | 'tx' | 'name'>('total');

  const totalAppBandwidth = useMemo(() => {
    return apps.reduce((acc, a) => acc + a.total_bytes, 0);
  }, [apps]);

  const filteredApps = useMemo(() => {
    return apps
      .filter(
        (app) =>
          app.app_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.package_name.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) => {
        if (sortBy === 'name') return a.app_name.localeCompare(b.app_name);
        if (sortBy === 'rx') return b.rx_bytes - a.rx_bytes;
        if (sortBy === 'tx') return b.tx_bytes - a.tx_bytes;
        return b.total_bytes - a.total_bytes;
      });
  }, [apps, searchQuery, sortBy]);

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-in fade-in duration-300">
      {/* Header Search & Sort Row (Apple Glass Style) */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        {/* Search Bubble */}
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            placeholder="Search applications or package names..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-capsule bg-white/5 dark:bg-white/[0.04] border border-white/10 text-xs text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-ios-blue/50 transition-all"
          />
        </div>

        {/* Sort Options */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <ArrowUpDown size={14} className="text-text-secondary shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="w-full sm:w-auto px-3 py-2 rounded-capsule bg-white/5 dark:bg-white/[0.04] border border-white/10 text-xs text-text-primary focus:outline-none"
          >
            <option value="total" className="bg-obsidian-card">Highest Total</option>
            <option value="rx" className="bg-obsidian-card">Highest Download</option>
            <option value="tx" className="bg-obsidian-card">Highest Upload</option>
            <option value="name" className="bg-obsidian-card">Application Name</option>
          </select>
        </div>
      </div>

      {/* Applications List */}
      <GlassCard
        title={`All Applications (${filteredApps.length})`}
        subtitle="Bandwidth breakdown per application process"
      >
        {filteredApps.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-text-secondary">
            <Layers size={36} className="opacity-30 mb-2" />
            <span className="text-sm">No applications found matching "{searchQuery}"</span>
          </div>
        ) : (
          <div className="space-y-2.5 mt-2">
            {filteredApps.map((app) => {
              const share = formatPercentage(app.total_bytes, totalAppBandwidth);
              return (
                <div
                  key={app.package_name}
                  onClick={() => onSelectApp(app)}
                  className="glass-panel p-3.5 rounded-squircle-md flex items-center justify-between glass-interactive group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-squircle-sm bg-gradient-to-br from-white/10 to-white/5 border border-white/15 flex items-center justify-center font-bold text-sm text-text-primary shrink-0 shadow-sm">
                      {app.app_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-text-primary truncate">{app.app_name}</span>
                      <span className="text-[11px] text-text-secondary truncate">{app.package_name}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div className="flex flex-col items-end">
                      <span className="text-xs font-bold text-text-primary">{formatBytes(app.total_bytes)}</span>
                      <span className="text-[10px] text-text-secondary">
                        ↓ {formatBytes(app.rx_bytes)} ↑ {formatBytes(app.tx_bytes)}
                      </span>
                    </div>
                    <div className="hidden sm:block min-w-12 text-right">
                      <span className="text-xs font-semibold text-ios-blue">{share}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
