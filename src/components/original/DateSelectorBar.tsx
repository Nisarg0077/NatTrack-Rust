import React from 'react';
import type { DateRangeFilter } from '../../types/telemetry';

export interface DateSelectorBarProps {
  selectedRange: DateRangeFilter;
  onSelectRange: (range: DateRangeFilter) => void;
}

export const DateSelectorBar: React.FC<DateSelectorBarProps> = ({
  selectedRange,
  onSelectRange,
}) => {
  const items: { label: string; value: DateRangeFilter }[] = [
    { label: 'Today', value: 'today' },
    { label: 'Yesterday', value: 'yesterday' },
    { label: '7 Days', value: '7d' },
    { label: '30 Days', value: '30d' },
  ];

  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 select-none">
      {items.map((item) => {
        const isSelected = selectedRange === item.value;
        return (
          <button
            key={item.value}
            onClick={() => onSelectRange(item.value)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-200 outline-none ${
              isSelected
                ? 'bg-ios-blue text-white shadow-sm'
                : 'bg-[#2C2C2E] dark:bg-[#2C2C2E] text-[#8E8E93] hover:text-white dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};
