import React, { useState } from 'react';
import { computeRelativeDateRange, type CustomRangeUnit } from '../../utils/dateRange';

export interface CustomDateRangeState {
  rangeMode: 'preset' | 'custom';
  setRangeMode: (mode: 'preset' | 'custom') => void;
  customUnit: CustomRangeUnit;
  customAmount: string;
  customStart: string;
  customEnd: string;
  setCustomStart: (value: string) => void;
  setCustomEnd: (value: string) => void;
  handleAmountChange: (value: string) => void;
  handleUnitChange: (unit: CustomRangeUnit) => void;
  resolveCustomRange: () => { start: string; end: string } | undefined;
}

export function useCustomDateRange(
  defaultAmount = 7,
  defaultUnit: CustomRangeUnit = 'days'
): CustomDateRangeState {
  const [rangeMode, setRangeMode] = useState<'preset' | 'custom'>('preset');
  const [customUnit, setCustomUnit] = useState<CustomRangeUnit>(defaultUnit);
  const [customAmount, setCustomAmount] = useState(String(defaultAmount));
  const initialCustom = computeRelativeDateRange(defaultAmount, defaultUnit);
  const [customStart, setCustomStart] = useState(initialCustom.start);
  const [customEnd, setCustomEnd] = useState(initialCustom.end);

  const applyRelativePreset = (amount: number, unit: CustomRangeUnit) => {
    const next = computeRelativeDateRange(amount, unit);
    setCustomStart(next.start);
    setCustomEnd(next.end);
  };

  const handleAmountChange = (value: string) => {
    setCustomAmount(value);
    const n = parseInt(value, 10);
    if (Number.isFinite(n) && n >= 1) {
      applyRelativePreset(n, customUnit);
    }
  };

  const handleUnitChange = (unit: CustomRangeUnit) => {
    setCustomUnit(unit);
    const n = parseInt(customAmount, 10);
    applyRelativePreset(Number.isFinite(n) && n >= 1 ? n : 1, unit);
  };

  const resolveCustomRange = () => {
    if (rangeMode !== 'custom' || !customStart || !customEnd) return undefined;
    const start = customStart <= customEnd ? customStart : customEnd;
    const end = customStart <= customEnd ? customEnd : customStart;
    return { start, end };
  };

  return {
    rangeMode,
    setRangeMode,
    customUnit,
    customAmount,
    customStart,
    customEnd,
    setCustomStart,
    setCustomEnd,
    handleAmountChange,
    handleUnitChange,
    resolveCustomRange,
  };
}

export interface CustomDateRangePickerProps {
  variant: 'windows' | 'android';
  state: CustomDateRangeState;
  renderUnitControl: (
    value: CustomRangeUnit,
    onChange: (unit: CustomRangeUnit) => void
  ) => React.ReactNode;
}

export const CustomDateRangePicker: React.FC<CustomDateRangePickerProps> = ({
  variant,
  state,
  renderUnitControl,
}) => {
  const {
    customAmount,
    customUnit,
    customStart,
    customEnd,
    setCustomStart,
    setCustomEnd,
    handleAmountChange,
    handleUnitChange,
  } = state;

  if (variant === 'android') {
    return (
      <div
        className="p-3 rounded-[16px] space-y-2.5"
        style={{ backgroundColor: 'var(--m3-surface-container)' }}
      >
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={365}
            aria-label="Duration amount"
            value={customAmount}
            onChange={(e) => handleAmountChange(e.target.value)}
            className="w-16 px-2.5 py-1.5 rounded-xl text-xs font-mono outline-none"
            style={{
              backgroundColor: 'var(--m3-surface-container-highest)',
              color: 'var(--m3-on-surface)',
            }}
          />
          <div className="flex-1 min-w-0">
            {renderUnitControl(customUnit, handleUnitChange)}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <label className="space-y-1">
            <span style={{ color: 'var(--m3-on-surface-variant)' }}>From</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full px-2 py-1.5 rounded-xl font-mono outline-none"
              style={{
                backgroundColor: 'var(--m3-surface-container-highest)',
                color: 'var(--m3-on-surface)',
              }}
            />
          </label>
          <label className="space-y-1">
            <span style={{ color: 'var(--m3-on-surface-variant)' }}>To</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full px-2 py-1.5 rounded-xl font-mono outline-none"
              style={{
                backgroundColor: 'var(--m3-surface-container-highest)',
                color: 'var(--m3-on-surface)',
              }}
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-[12px] bg-[var(--win-subtle)] border border-[var(--win-stroke)] space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={1}
          max={365}
          aria-label="Duration amount"
          value={customAmount}
          onChange={(e) => handleAmountChange(e.target.value)}
          className="w-20 px-2.5 py-1.5 rounded-[8px] text-[12px] font-mono bg-[var(--win-layer)] border border-[var(--win-stroke-strong)] text-[var(--win-text-primary)] outline-none"
        />
        {renderUnitControl(customUnit, handleUnitChange)}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <label className="flex items-center gap-1.5 text-[var(--win-text-secondary)]">
          <span>From</span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-2 py-1 rounded-[8px] bg-[var(--win-layer)] border border-[var(--win-stroke-strong)] text-[var(--win-text-primary)] font-mono outline-none"
          />
        </label>
        <label className="flex items-center gap-1.5 text-[var(--win-text-secondary)]">
          <span>To</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-2 py-1 rounded-[8px] bg-[var(--win-layer)] border border-[var(--win-stroke-strong)] text-[var(--win-text-primary)] font-mono outline-none"
          />
        </label>
      </div>
    </div>
  );
};
