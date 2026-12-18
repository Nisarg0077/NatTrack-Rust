import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, CheckCircle2, History } from 'lucide-react';
import { M3Card, M3ConnectedGroup } from './MaterialComponents';
import { formatBytes } from '../../utils/formatters';
import type { ExportFormat, DateRangeFilter, ExportRecord } from '../../types/telemetry';

export interface MaterialExportProps {
  history: ExportRecord[];
  onExport: (format: ExportFormat) => Promise<void>;
  filter: DateRangeFilter;
}

export const MaterialExport: React.FC<MaterialExportProps> = ({ history, onExport, filter }) => {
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
      <M3Card tone="low" className="space-y-4">
        <div>
          <h3 className="text-sm font-bold">Export Telemetry Report</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
            Save local usage data for timeframe: <strong className="capitalize">{filter}</strong>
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

        <button
          type="button"
          disabled={isExporting}
          onClick={handleGenerate}
          className="w-full py-3 rounded-full font-semibold text-sm flex items-center justify-center gap-2 m3-pressable cursor-pointer"
          style={{
            backgroundColor: 'var(--m3-primary)',
            color: 'var(--m3-on-primary)',
          }}
        >
          <Download size={16} />
          <span>{isExporting ? 'Generating...' : 'Generate Report'}</span>
        </button>
      </M3Card>

      <M3Card tone="low" className="space-y-3">
        <h3 className="text-sm font-bold">Export History</h3>
        {history.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center opacity-60">
            <History size={32} className="mb-2" />
            <span className="text-xs">No reports exported yet</span>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((record) => (
              <div
                key={record.id}
                className="p-3 rounded-[18px] flex items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--m3-surface-container)' }}
              >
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
                      {formatBytes(record.size_bytes)} • {record.record_count} items
                    </div>
                  </div>
                </div>
                <CheckCircle2 size={16} style={{ color: 'var(--m3-success)' }} />
              </div>
            ))}
          </div>
        )}
      </M3Card>
    </div>
  );
};
