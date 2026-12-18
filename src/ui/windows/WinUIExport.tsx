import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, CheckCircle2, History } from 'lucide-react';
import { WinUICard, WinUIButton, WinUISegmented } from './WinUIComponents';
import { formatBytes } from '../../utils/formatters';
import type { ExportFormat, DateRangeFilter, ExportRecord } from '../../types/telemetry';

export interface WinUIExportProps {
  history: ExportRecord[];
  onExport: (format: ExportFormat) => Promise<void>;
  filter: DateRangeFilter;
}

export const WinUIExport: React.FC<WinUIExportProps> = ({ history, onExport, filter }) => {
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [isExporting, setIsExporting] = useState(false);

  const handleGenerate = async () => {
    setIsExporting(true);
    try {
      await onExport(format);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <WinUICard
        title="Generate Telemetry Report"
        subtitle="Export local telemetry to standard spreadsheet formats"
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

          <div className="flex items-center justify-between pt-2 border-t border-[var(--win-stroke)]">
            <span className="text-[12px] text-[var(--win-text-secondary)]">
              Timeframe: <strong className="text-[var(--win-text-primary)] capitalize">{filter}</strong>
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

      <WinUICard title="Export History" subtitle="Previously generated telemetry archives">
        {history.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-[var(--win-text-secondary)]">
            <History size={30} className="opacity-30 mb-2" />
            <span className="text-[13px]">No export archives generated yet</span>
          </div>
        ) : (
          <div className="divide-y divide-[var(--win-stroke)] -mx-4 px-4">
            {history.map((record) => (
              <div key={record.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[5px] bg-[var(--win-subtle-hover)] border border-[var(--win-stroke)] flex items-center justify-center shrink-0">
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
                      {record.file_path}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-right">
                  <div>
                    <div className="text-[12px] font-semibold tabular-nums">
                      {formatBytes(record.size_bytes)}
                    </div>
                    <div className="text-[11px] text-[var(--win-text-tertiary)]">
                      {record.record_count} rows
                    </div>
                  </div>
                  <CheckCircle2 size={15} style={{ color: 'var(--win-success)' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </WinUICard>
    </div>
  );
};
