import React from 'react';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';

/* -------------------------------------------------------------------------- */
/* Material 3 Expressive Tonal Card                                           */
/* -------------------------------------------------------------------------- */
export interface M3CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'low' | 'default' | 'high' | 'primary' | 'secondary' | 'tertiary';
  interactive?: boolean;
}

export const M3Card: React.FC<M3CardProps> = ({
  tone = 'low',
  interactive = false,
  className,
  style,
  children,
  ...props
}) => {
  const toneStyles: Record<string, React.CSSProperties> = {
    low: { backgroundColor: 'var(--m3-surface-container-low)', color: 'var(--m3-on-surface)' },
    default: { backgroundColor: 'var(--m3-surface-container)', color: 'var(--m3-on-surface)' },
    high: { backgroundColor: 'var(--m3-surface-container-high)', color: 'var(--m3-on-surface)' },
    primary: { backgroundColor: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)' },
    secondary: { backgroundColor: 'var(--m3-secondary-container)', color: 'var(--m3-on-secondary-container)' },
    tertiary: { backgroundColor: 'var(--m3-tertiary-container)', color: 'var(--m3-on-tertiary-container)' },
  };

  return (
    <div
      className={clsx(
        'rounded-[24px] p-4',
        interactive && 'm3-pressable cursor-pointer',
        className
      )}
      style={{ ...toneStyles[tone], ...style }}
      {...props}
    >
      {children}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Material 3 Expressive Connected Button Group (Segmented Pills)             */
/* -------------------------------------------------------------------------- */
export interface M3SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export function M3ConnectedGroup<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: M3SegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  return (
    <div className={clsx('flex items-center gap-1.5', className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={clsx(
              'm3-spring inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer select-none active:scale-95',
              active ? 'rounded-full' : 'rounded-[14px]'
            )}
            style={
              active
                ? {
                    backgroundColor: 'var(--m3-primary-container)',
                    color: 'var(--m3-on-primary-container)',
                  }
                : {
                    backgroundColor: 'var(--m3-surface-container-high)',
                    color: 'var(--m3-on-surface-variant)',
                  }
            }
          >
            {active ? <Check size={14} strokeWidth={2.5} /> : opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Material 3 Switch (With Thumb Grow & Checkmark Icon)                       */
/* -------------------------------------------------------------------------- */
export const M3Switch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-4 py-2 text-left cursor-pointer select-none"
  >
    <div className="min-w-0">
      <div className="text-[14px] font-medium" style={{ color: 'var(--m3-on-surface)' }}>
        {label}
      </div>
      {description && (
        <div className="text-[12px] mt-0.5" style={{ color: 'var(--m3-on-surface-variant)' }}>
          {description}
        </div>
      )}
    </div>

    <div
      className="relative w-[52px] h-[32px] rounded-full shrink-0 transition-colors duration-200 flex items-center"
      style={
        checked
          ? { backgroundColor: 'var(--m3-primary)' }
          : {
              backgroundColor: 'var(--m3-surface-container-highest)',
              border: '2px solid var(--m3-outline)',
            }
      }
    >
      <div
        className="rounded-full flex items-center justify-center transition-all duration-200"
        style={
          checked
            ? {
                width: 24,
                height: 24,
                transform: 'translateX(24px)',
                backgroundColor: 'var(--m3-on-primary)',
                color: 'var(--m3-primary)',
              }
            : {
                width: 16,
                height: 16,
                transform: 'translateX(6px)',
                backgroundColor: 'var(--m3-outline)',
              }
        }
      >
        {checked && <Check size={14} strokeWidth={3} />}
      </div>
    </div>
  </button>
);

/* -------------------------------------------------------------------------- */
/* Material 3 Expressive Thick Linear Progress Indicator                      */
/* -------------------------------------------------------------------------- */
export const M3LinearProgress: React.FC<{
  value: number;
  tone?: 'primary' | 'warning' | 'error' | 'success';
}> = ({ value, tone = 'primary' }) => {
  const clamped = Math.max(2, Math.min(100, value));
  const color =
    tone === 'error'
      ? 'var(--m3-error)'
      : tone === 'warning'
        ? 'var(--m3-warning)'
        : tone === 'success'
          ? 'var(--m3-success)'
          : 'var(--m3-primary)';

  return (
    <div
      className="w-full h-3 rounded-full overflow-hidden p-0.5"
      style={{ backgroundColor: 'var(--m3-surface-container-highest)' }}
    >
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{ width: `${clamped}%`, backgroundColor: color }}
      />
    </div>
  );
};
