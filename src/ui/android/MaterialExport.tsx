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
import { M3Card, M3ConnectedGroup } from './MaterialComponents';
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
} from '../../types/telemetry';

export interface MaterialExportProps {
  history: ExportRecord[];
  backups: DatabaseBackupRecord[];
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

export const MaterialExport: React.FC<MaterialExportProps> = ({
  history,
  backups,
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
  const { rangeMode, setRangeMode } = customRange;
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
      {/* 1. Export Reports */}
      <M3Card tone="low" className="space-y-4">
        <div>
          <h3 className="text-sm font-bold">Export Telemetry Report</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Saved to <strong>Download/NetTrack/Reports</strong> &amp;{' '}
            <strong>Documents/NetTrack/Reports</strong> ({FILTER_LABELS[filter]})
          </p>
        </div>

        <M3ConnectedGroup
          value={format}
          onChange={setFormat}
          options={[
            { value: 'xlsx', label: 'Excel (.xlsx)', icon: <FileSpreadsheet size={14} /> },
            { value: 'csv', label: 'CSV (.csv)', icon: <FileText size={14} /> },
          ]}
        />

        <M3ConnectedGroup
          value={rangeMode}
          onChange={(val) => setRangeMode(val as 'preset' | 'custom')}
          options={[
            { value: 'preset', label: `Current (${FILTER_LABELS[filter]})` },
            { value: 'custom', label: 'Custom Range' },
          ]}
        />

        {rangeMode === 'custom' && (
          <CustomDateRangePicker
            variant="android"
            state={customRange}
            renderUnitControl={(value, onChange) => (
              <M3ConnectedGroup
                value={value}
                onChange={(val) => onChange(val as CustomRangeUnit)}
                options={[
                  { value: 'days', label: 'Day(s)' },
                  { value: 'months', label: 'Mo(s)' },
                  { value: 'years', label: 'Yr(s)' },
                ]}
              />
            )}
          />
        )}

        <button
          type="button"
          disabled={isExporting}
          onClick={handleGenerate}
          className="w-full py-3 rounded-full font-semibold text-sm flex items-center justify-center gap-2 m3-pressable cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
          style={{
            backgroundColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary)',
          }}
        >
          <Download size={16} />
          <span>{isExporting ? 'Generating...' : 'Generate Report'}</span>
        </button>
      </M3Card>

      {/* 2. Database Backup & Restore */}
      <M3Card tone="low" className="space-y-3">
        <div>
          <h3 className="text-sm font-bold">Database Export &amp; Import</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Saves full history to <strong>Download/NetTrack/Backups</strong> &amp;{' '}
            <strong>Documents/NetTrack/Backups</strong>
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isBackingUp}
            onClick={handleBackup}
            className="py-2.5 px-3 rounded-full font-semibold text-xs flex items-center justify-center gap-1.5 m3-pressable cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
            style={{
              backgroundColor: 'var(--m3-primary-container)',
              color: 'var(--m3-on-primary-container)',
            }}
          >
            <Database size={14} />
            <span>{isBackingUp ? 'Exporting...' : 'Export DB'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3 rounded-full font-semibold text-xs flex items-center justify-center gap-1.5 m3-pressable cursor-pointer"
            style={{
              backgroundColor: 'var(--m3-secondary-container)',
              color: 'var(--m3-on-secondary-container)',
            }}
          >
            <Upload size={14} />
            <span>Import DB</span>
          </button>
        </div>

        {backups.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {backups.slice(0, 4).map((b) => (
              <div
                key={b.file_path}
                className="px-3 py-2 rounded-[14px] flex items-center justify-between text-[11px]"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
                <span className="font-mono truncate">{b.file_name}</span>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  <span className="opacity-70">{formatBytes(b.size_bytes)}</span>
                  <button
                    type="button"
                    onClick={() => onOpenFileLocation(b.file_path)}
                    className="p-1.5 rounded-full m3-pressable cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-surface-container-high)',
                      color: 'var(--m3-on-surface)',
                    }}
                    aria-label="Open backup folder"
                  >
                    <FolderOpen size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareReport(b.file_path, b.file_name)}
                    className="p-1.5 rounded-full m3-pressable cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-secondary-container)',
                      color: 'var(--m3-on-secondary-container)',
                    }}
                    aria-label="Share backup"
                  >
                    <Share2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </M3Card>

      {/* 3. Export History with Filter, Open Folder, Share & Delete */}
      <M3Card tone="low" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Export History ({filteredHistory.length})</h3>
        </div>

        <M3ConnectedGroup
          value={historyFilter}
          onChange={setHistoryFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'xlsx', label: 'Excel' },
            { value: 'csv', label: 'CSV' },
          ]}
        />

        {history.length > 0 && (
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-full"
            style={{ backgroundColor: 'var(--m3-surface-container)' }}
          >
            <Search
              size={14}
              className="shrink-0 opacity-70"
              style={{ color: 'var(--m3-on-surface-variant)' }}
            />
            <input
              type="text"
              placeholder="Filter reports..."
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-xs focus:outline-none placeholder:text-[var(--m3-on-surface-variant)] placeholder:opacity-70"
              style={{ color: 'var(--m3-on-surface)' }}
            />
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center opacity-60">
            <History size={32} className="mb-2" />
            <span className="text-xs">No matching reports</span>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredHistory.map((record) => (
              <div
                key={record.id}
                className="p-3 rounded-[18px] space-y-2"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-[12px] flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--m3-primary-container)',
                        color: 'var(--m3-on-primary-container)',
                      }}
                    >
                      {record.format === 'xlsx' ? (
                        <FileSpreadsheet size={17} />
                      ) : (
                        <FileText size={17} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{record.file_name}</div>
                      <div
                        className="text-[10px] font-mono truncate"
                        style={{ color: 'var(--m3-on-surface-variant)' }}
                      >
                        {record.date_range} • {formatBytes(record.size_bytes)} • {record.record_count} items
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Pills: Open Location, Share, Delete */}
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenFileLocation(record.file_path)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 m3-pressable cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-surface-container-high)',
                      color: 'var(--m3-on-surface)',
                    }}
                  >
                    <FolderOpen size={12} />
                    <span>Folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onShareReport(record.file_path, record.file_name)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 m3-pressable cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-secondary-container)',
                      color: 'var(--m3-on-secondary-container)',
                    }}
                  >
                    <Share2 size={12} />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExport(record.id, record.file_path)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 m3-pressable cursor-pointer"
                    style={{
                      backgroundColor: 'var(--m3-error-container)',
                      color: 'var(--m3-error)',
                    }}
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </M3Card>
    </div>
  );
};
