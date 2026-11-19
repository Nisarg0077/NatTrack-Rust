import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, CheckCircle2, History } from 'lucide-react';
import { GlassCard, GlassButton, GlassSegmented } from '../../components/glass';
import { formatBytes } from '../../utils/formatters';
import type { ExportFormat, DateRangeFilter, ExportRecord } from '../../types/telemetry';

export interface ExportViewProps {
  history: ExportRecord[];
  onExport: (format: ExportFormat, filter: DateRangeFilter) => Promise<void>;
  filter: DateRangeFilter;
}

export const ExportView: React.FC<ExportViewProps> = ({ history, onExport, filter }) => {
  const [format, setFormat] = useState<ExportFormat>('xlsx');
  const [isExporting, setIsExporting] = useState(false);

  const formatOptions = [
    { value: 'xlsx' as ExportFormat, label: 'Excel (.xlsx)', icon: <FileSpreadsheet size={15} /> },
    { value: 'csv' as ExportFormat, label: 'CSV (.csv)', icon: <FileText size={15} /> },
  ];

  const handleGenerate = async () => {
    setIsExporting(true);
    try {
      await onExport(format, filter);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-in fade-in duration-300">
      {/* Report Generator Card */}
      <GlassCard
        title="Generate Telemetry Report"
        subtitle="Export local telemetry to standard spreadsheet formats"
      >
        <div className="space-y-5 mt-2">
          {/* Format Selection */}
          <div>
            <span className="text-xs font-semibold text-text-secondary block mb-2">Select Export Format</span>
            <GlassSegmented options={formatOptions} value={format} onChange={setFormat} />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-text-secondary">
              Includes full breakdown for interval: <strong className="text-text-primary capitalize">{filter}</strong>
            </span>
            <GlassButton
              variant="primary"
              size="md"
              loading={isExporting}
              icon={<Download size={16} />}
              onClick={handleGenerate}
            >
              Export Report
            </GlassButton>
          </div>
        </div>
      </GlassCard>

      {/* Export Archive History */}
      <GlassCard title="Export History Archive" subtitle="Previously generated telemetry files">
        {history.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center text-text-secondary">
            <History size={36} className="opacity-30 mb-2" />
            <span className="text-sm">No export archives generated yet</span>
          </div>
        ) : (
          <div className="space-y-2 mt-2">
            {history.map((record) => (
              <div
                key={record.id}
                className="glass-panel p-3.5 rounded-squircle-sm flex items-center justify-between"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-squircle-sm bg-ios-blue/15 border border-ios-blue/30 flex items-center justify-center text-ios-blue shrink-0">
                    {record.format === 'xlsx' ? <FileSpreadsheet size={18} /> : <FileText size={18} />}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-semibold text-text-primary truncate">{record.file_name}</span>
                    <span className="text-[10px] text-text-secondary truncate">{record.file_path}</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-text-primary">{formatBytes(record.size_bytes)}</span>
                    <span className="text-[10px] text-text-secondary">{record.record_count} items</span>
                  </div>
                  <CheckCircle2 size={16} className="text-ios-green shrink-0" />
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
