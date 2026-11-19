import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface GlassSegmentedProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function GlassSegmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
}: GlassSegmentedProps<T>) {
  const sizeClasses = {
    sm: 'p-0.5 text-xs h-8',
    md: 'p-1 text-xs md:text-sm h-10',
  };

  const itemSizeClasses = {
    sm: 'px-3 py-1',
    md: 'px-4 py-1.5',
  };

  return (
    <div
      className={twMerge(
        clsx(
          'inline-flex items-center rounded-capsule bg-black/25 dark:bg-white/5 border border-white/10 dark:border-white/10 backdrop-blur-md shadow-inner select-none',
          sizeClasses[size],
          className
        )
      )}
    >
      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={clsx(
              'relative flex items-center justify-center gap-1.5 font-medium rounded-capsule transition-all duration-200 outline-none active:scale-[0.98]',
              itemSizeClasses[size],
              isActive
                ? 'bg-white/20 dark:bg-white/15 text-white border border-white/25 shadow-glass-subtle specular-rim font-semibold'
                : 'text-text-secondary hover:text-text-primary hover:bg-white/5'
            )}
          >
            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
