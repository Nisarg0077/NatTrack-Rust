import React from 'react';
import { twMerge } from 'tailwind-merge';

export interface GlassSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  label?: string;
  valueDisplay?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const GlassSlider: React.FC<GlassSliderProps> = ({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  valueDisplay,
  icon,
  disabled = false,
  className,
}) => {
  const percentage = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));

  return (
    <div
      className={twMerge(
        'flex flex-col gap-2 select-none w-full',
        disabled && 'opacity-40 pointer-events-none',
        className
      )}
    >
      {(label || valueDisplay) && (
        <div className="flex justify-between items-center text-xs">
          <div className="flex items-center gap-1.5 text-text-secondary font-medium">
            {icon && <span>{icon}</span>}
            {label && <span>{label}</span>}
          </div>
          {valueDisplay && <span className="font-semibold text-text-primary">{valueDisplay}</span>}
        </div>
      )}

      <div className="relative flex items-center h-6 cursor-pointer touch-none">
        {/* Track Background */}
        <div className="w-full h-1.5 rounded-full bg-black/30 dark:bg-white/10 overflow-hidden border border-white/5">
          {/* Active Fill Track */}
          <div
            className="h-full bg-ios-blue rounded-full shadow-glass-glow-blue transition-all duration-75"
            style={{ width: `${percentage}%` }}
          />
        </div>

        {/* Tactile Glowing Thumb */}
        <div
          className="absolute -translate-x-1/2 w-5 h-5 rounded-full bg-white dark:bg-slate-100 border border-ios-blue/60 shadow-[0_2px_8px_rgba(0,122,255,0.4)] pointer-events-none transition-all duration-75"
          style={{ left: `${percentage}%` }}
        />

        {/* Hidden Native Range Input for accessibility & keyboard navigation */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
};
