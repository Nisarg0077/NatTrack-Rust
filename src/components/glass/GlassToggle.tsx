import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface GlassToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  className?: string;
}

export const GlassToggle: React.FC<GlassToggleProps> = ({
  checked,
  onChange,
  disabled = false,
  label,
  description,
  className,
}) => {
  return (
    <div
      className={twMerge(
        'flex items-center justify-between gap-4 select-none',
        disabled && 'opacity-40 pointer-events-none',
        className
      )}
    >
      {(label || description) && (
        <div className="flex flex-col cursor-pointer" onClick={() => !disabled && onChange(!checked)}>
          {label && <span className="text-sm font-semibold tracking-tight">{label}</span>}
          {description && <span className="text-xs text-text-secondary mt-0.5">{description}</span>}
        </div>
      )}

      {/* Apple Capsule Track (from ref_elements.png) */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-capsule border p-0.5 transition-colors duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ios-green/50',
          checked
            ? 'bg-ios-green/30 border-ios-green/60 shadow-glass-glow-green'
            : 'bg-black/30 dark:bg-white/5 border-white/10 dark:border-white/15'
        )}
      >
        {/* Tactile Glowing Thumb */}
        <span
          className={clsx(
            'pointer-events-none inline-block h-5.5 w-5.5 rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] shadow-md',
            checked
              ? 'translate-x-5 bg-ios-green shadow-[0_0_12px_rgba(52,199,89,0.7)] border border-white/60'
              : 'translate-x-0.5 bg-white/80 dark:bg-white/90 border border-black/10'
          )}
        />
      </button>
    </div>
  );
};
