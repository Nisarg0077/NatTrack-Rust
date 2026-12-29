import React, { useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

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
    low: {
      backgroundColor: 'var(--m3-surface-container-low)',
      color: 'var(--m3-on-surface)',
      border: '1px solid var(--nt-glass-border, var(--m3-outline-variant))',
      boxShadow: 'var(--nt-glass-shadow, none)',
    },
    default: {
      backgroundColor: 'var(--m3-surface-container)',
      color: 'var(--m3-on-surface)',
      border: '1px solid var(--nt-glass-border, var(--m3-outline-variant))',
    },
    high: { backgroundColor: 'var(--m3-surface-container-high)', color: 'var(--m3-on-surface)' },
    primary: { backgroundColor: 'var(--m3-primary-container)', color: 'var(--m3-on-primary-container)' },
    secondary: { backgroundColor: 'var(--m3-secondary-container)', color: 'var(--m3-on-secondary-container)' },
    tertiary: { backgroundColor: 'var(--m3-tertiary-container)', color: 'var(--m3-on-tertiary-container)' },
  };

  return (
    <div
      className={twMerge(
        clsx(
          'rounded-[24px] p-4',
          interactive && 'm3-pressable cursor-pointer',
          className
        )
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
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMeasuredRef = useRef(false);
  const [animate, setAnimate] = useState(false);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useLayoutEffect(() => {
    const validKeys = new Set<string>(options.map((o) => o.value));
    for (const k of Object.keys(btnRefs.current)) {
      if (!validKeys.has(k)) delete btnRefs.current[k];
    }

    const update = () => {
      const btn = btnRefs.current[value];
      if (!btn) return;
      setIndicator({ left: btn.offsetLeft, width: btn.offsetWidth, ready: true });
      if (!hasMeasuredRef.current) {
        hasMeasuredRef.current = true;
        requestAnimationFrame(() => setAnimate(true));
      }
    };
    update();

    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(container);
    return () => ro.disconnect();
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={twMerge(
        clsx(
          'relative flex w-full items-center gap-1 p-1 rounded-full overflow-x-auto no-scrollbar',
          className
        )
      )}
      style={{ backgroundColor: 'var(--m3-surface-container-high)' }}
    >
      {/* Smooth sliding Monet-aware pill indicator */}
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-0 rounded-full pointer-events-none"
        style={{
          backgroundColor: 'var(--m3-primary-container)',
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
          opacity: indicator.ready && indicator.width > 0 ? 1 : 0,
          transition: animate
            ? 'transform 300ms cubic-bezier(0.34, 1.24, 0.64, 1), width 300ms cubic-bezier(0.34, 1.24, 0.64, 1), opacity 160ms ease-out'
            : 'none',
          willChange: 'transform, width',
        }}
      />

      {options.map((opt) => {
        const active = opt.value === value;
        const isCompact = options.length >= 5;
        const showCheck = active && options.length <= 3;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={clsx(
              'relative z-10 flex-1 min-w-fit m3-spring inline-flex items-center justify-center gap-1.5 py-1.5 font-semibold whitespace-nowrap cursor-pointer select-none active:scale-95 rounded-full',
              isCompact ? 'px-2 text-[11px]' : 'px-3 text-xs'
            )}
            style={{
              color: active
                ? 'var(--m3-on-primary-container)'
                : 'var(--m3-on-surface-variant)',
            }}
          >
            {showCheck ? <Check size={13} strokeWidth={2.5} className="m3-check-pop shrink-0" /> : opt.icon}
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
  const clamped = value <= 0 ? 0 : Math.max(3, Math.min(100, value));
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
