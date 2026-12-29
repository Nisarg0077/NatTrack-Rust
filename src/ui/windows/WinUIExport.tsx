import React, { useState, useRef, useMemo } from 'react';
import {
  Download,
  Upload,
  Database,
  FileSpreadsheet,
  FileText,
  History,
  FolderOpen,
  Share2,
  Trash2,
  Search,
} from 'lucide-react';
import { WinUICard, WinUIButton, WinUISegmented } from './WinUIComponents';
import { formatBytes } from '../../utils/formatters';
import {
  CustomDateRangePicker,
  useCustomDateRange,
} from '../../components/common/CustomDateRangePicker';
import type { CustomRangeUnit } from '../../utils/dateRange';
import type {
  ExportFormat,
  DateRangeFilter,
  ExportRecord,
  DatabaseBackupRecord,
  StoragePathsInfo,
} from '../../types/telemetry';

export interface WinUIExportProps {
  history: ExportRecord[];
  backups: DatabaseBackupRecord[];
  storagePaths: StoragePathsInfo | null;
  onExport: (format: ExportFormat, customRange?: { start: string; end: string }) => Promise<void>;
  onDeleteExport: (id: string, filePath: string) => Promise<void>;
  onOpenFileLocation: (filePath: string) => Promise<void>;
  onShareReport: (filePath: string, fileName: string) => Promise<void>;
  onExportDatabase: () => Promise<void>;
  onImportDatabase: (jsonContent: string) => Promise<void>;
  filter: DateRangeFilter;
}

const FILTER_LABELS: Record<DateRangeFilter, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
};

export const WinUIExport: React.FC<WinUIExportProps> = ({
  history,
  backups,
  storagePaths,
  onExport,
  onDeleteExport,
  onOpenFileLocation,
  onShareReport,
  onExportDatabase,
  onImportDatabase,
  filter,
}) => {
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const customRange = useCustomDateRange(7, 'days');
  const { rangeMode, setRangeMode, customStart, customEnd } = customRange;
  const [historyFilter, setHistoryFilter] = useState<'all' | 'xlsx' | 'csv'>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredHistory = useMemo(() => {
    return history.filter((r) => {
      if (historyFilter !== 'all' && r.format !== historyFilter) return false;
      if (!historySearch) return true;
      const q = historySearch.toLowerCase();
      return (
        r.file_name.toLowerCase().includes(q) ||
        r.date_range.toLowerCase().includes(q)
      );
    });
  }, [history, historyFilter, historySearch]);

  const handleGenerate = async () => {
    setIsExporting(true);
    try {
      await onExport(format, customRange.resolveCustomRange());
    } finally {
      setIsExporting(false);
    }
  };

  const handleBackup = async () => {
    setIsBackingUp(true);
    try {
      await onExportDatabase();
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await onImportDatabase(text);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* 1. Spreadsheet Reports */}
      <WinUICard
        title="Generate Telemetry Report"
        subtitle={
          storagePaths?.is_temp_fallback
            ? `⚠ Temporary storage fallback: ${storagePaths.reports_dir}`
            : `Saved to ${storagePaths?.reports_dir || 'Documents\\NetTrack\\Reports'}`
        }
      >
        <div className="space-y-4 mt-1">
          <div>
            <span className="text-[12px] font-medium text-[var(--win-text-secondary)] block mb-2">
              Export Format
            </span>
            <WinUISegmented
              value={format}
              onChange={setFormat}
              options={[
                { value: 'xlsx', label: 'Excel (.xlsx)', icon: <FileSpreadsheet size={14} /> },
                { value: 'csv', label: 'CSV (.csv)', icon: <FileText size={14} /> },
              ]}
            />
          </div>

          <div>
            <span className="text-[12px] font-medium text-[var(--win-text-secondary)] block mb-2">
              Export Time Range
            </span>
            <WinUISegmented
              value={rangeMode}
              onChange={(val) => setRangeMode(val as 'preset' | 'custom')}
              options={[
                { value: 'preset', label: `Current (${FILTER_LABELS[filter]})` },
                { value: 'custom', label: 'Custom Days / Months / Years' },
              ]}
            />
          </div>

          {rangeMode === 'custom' && (
            <CustomDateRangePicker
              variant="windows"
              state={customRange}
              renderUnitControl={(value, onChange) => (
                <WinUISegmented
                  value={value}
                  onChange={(val) => onChange(val as CustomRangeUnit)}
                  options={[
                    { value: 'days', label: 'Day(s)' },
                    { value: 'months', label: 'Month(s)' },
                    { value: 'years', label: 'Year(s)' },
                  ]}
                />
              )}
            />
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[var(--win-stroke)]">
            <span className="text-[12px] text-[var(--win-text-secondary)]">
              Timeframe:{' '}
              <strong className="text-[var(--win-text-primary)]">
                {rangeMode === 'custom' ? `${customStart} to ${customEnd}` : FILTER_LABELS[filter]}
              </strong>
            </span>
            <WinUIButton
              variant="accent"
              disabled={isExporting}
              onClick={handleGenerate}
              icon={<Download size={14} />}
            >
              {isExporting ? 'Generating...' : 'Export Report'}
            </WinUIButton>
          </div>
        </div>
      </WinUICard>

      {/* 2. Database Backup & Restore */}
      <WinUICard
        title="Database Export & Import"
        subtitle={`Full telemetry history backups in ${storagePaths?.backups_dir || 'Documents\\NetTrack\\Backups'}`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12px] text-[var(--win-text-secondary)] min-w-0 flex-1">
              <FolderOpen size={14} className="shrink-0" style={{ color: 'var(--win-accent)' }} />
              <span className="font-mono truncate">
                {storagePaths?.backups_dir || 'Documents\\NetTrack\\Backups'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <WinUIButton
                variant="standard"
                onClick={() => fileInputRef.current?.click()}
                icon={<Upload size={14} />}
              >
                Import Database
              </WinUIButton>
              <WinUIButton
                variant="accent"
                disabled={isBackingUp}
                onClick={handleBackup}
                icon={<Database size={14} />}
              >
                {isBackingUp ? 'Exporting...' : 'Export Database'}
              </WinUIButton>
            </div>
          </div>

          {backups.length > 0 && (
            <div className="divide-y divide-[var(--win-stroke)] -mx-4 px-4 pt-2 border-t border-[var(--win-stroke)]">
              {backups.slice(0, 5).map((b) => (
                <div key={b.file_path} className="py-2 flex items-center justify-between gap-3 text-[12px]">
                  <span className="font-mono truncate">{b.file_name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[var(--win-text-secondary)] tabular-nums">
                      {formatBytes(b.size_bytes)}
                    </span>
                    <WinUIButton
                      variant="subtle"
                      className="px-2 py-1"
                      title="Open Backup Location"
                      onClick={() => onOpenFileLocation(b.file_path)}
                      icon={<FolderOpen size={13} />}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </WinUICard>

      {/* 3. Export History with Filter, Open Location, Share & Delete */}
      <WinUICard
        title={`Export History (${filteredHistory.length})`}
        subtitle="Filter, open folder, share, or delete generated reports"
        action={
          <WinUISegmented
            value={historyFilter}
            onChange={setHistoryFilter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'xlsx', label: 'Excel' },
              { value: 'csv', label: 'CSV' },
            ]}
          />
        }
      >
        {history.length > 0 && (
          <div className="relative mb-3">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--win-text-tertiary)]"
            />
            <input
              type="text"
              placeholder="Filter reports by filename or timeframe..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[var(--win-layer)] border border-[var(--win-stroke)] text-[12px] text-[var(--win-text-primary)] placeholder:text-[var(--win-text-tertiary)] focus:border-[var(--win-accent)] focus:outline-none"
            />
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-[var(--win-text-secondary)]">
            <History size={30} className="opacity-30 mb-2" />
            <span className="text-[13px]">No matching export reports</span>
          </div>
        ) : (
          <div className="divide-y divide-[var(--win-stroke)] -mx-4 px-4">
            {filteredHistory.map((record) => (
              <div key={record.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-[8px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] flex items-center justify-center shrink-0">
                    {record.format === 'xlsx' ? (
                      <FileSpreadsheet size={16} style={{ color: 'var(--win-accent)' }} />
                    ) : (
                      <FileText size={16} style={{ color: 'var(--win-accent)' }} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--win-text-primary)] truncate">
                      {record.file_name}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--win-text-tertiary)] truncate">
                      {record.date_range} • {formatBytes(record.size_bytes)} • {record.record_count} rows
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <WinUIButton
                    variant="subtle"
                    className="px-2 py-1"
                    title="Open File Location"
                    onClick={() => onOpenFileLocation(record.file_path)}
                    icon={<FolderOpen size={14} />}
                  />
                  <WinUIButton
                    variant="subtle"
                    className="px-2 py-1"
                    title="Share Report"
                    onClick={() => onShareReport(record.file_path, record.file_name)}
                    icon={<Share2 size={14} />}
                  />
                  <WinUIButton
                    variant="subtle"
                    className="px-2 py-1"
                    title="Delete Report"
                    onClick={() => onDeleteExport(record.id, record.file_path)}
                    icon={<Trash2 size={14} style={{ color: 'var(--win-critical)' }} />}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </WinUICard>
    </div>
  );
};
