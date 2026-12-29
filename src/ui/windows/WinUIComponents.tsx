import React, { useLayoutEffect, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/* -------------------------------------------------------------------------- */
/* WinUI 3 Card (Modern Windows Photos Rounded Acrylic Card)                  */
/* -------------------------------------------------------------------------- */
export interface WinUICardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  interactive?: boolean;
}

export const WinUICard: React.FC<WinUICardProps> = ({
  title,
  subtitle,
  action,
  interactive = false,
  className,
  children,
  ...props
}) => (
  <div
    className={twMerge(
      clsx(
        interactive ? 'winui-card-interactive cursor-pointer' : 'winui-card',
        'p-4',
        className
      )
    )}
    {...props}
  >
    {(title || subtitle || action) && (
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0 flex-1">
          {title && (
            <h3 className="text-[14px] font-semibold leading-5 text-[var(--win-text-primary)]">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="text-[12px] leading-4 text-[var(--win-text-secondary)] mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    )}
    {children}
  </div>
);

/* -------------------------------------------------------------------------- */
/* WinUI 3 Pill / Rounded Button (Windows Photos Style)                       */
/* -------------------------------------------------------------------------- */
export interface WinUIButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'standard' | 'accent' | 'subtle';
  icon?: React.ReactNode;
}

export const WinUIButton: React.FC<WinUIButtonProps> = ({
  variant = 'standard',
  icon,
  children,
  className,
  disabled,
  ...props
}) => {
  const variantStyles: Record<string, string> = {
    accent:
      'bg-[var(--win-accent)] hover:bg-[var(--win-accent-hover)] active:bg-[var(--win-accent-pressed)] text-[var(--win-on-accent)] border border-transparent font-semibold',
    standard:
      'bg-[var(--win-subtle)] hover:bg-[var(--win-subtle-hover)] active:bg-[var(--win-subtle-pressed)] text-[var(--win-text-primary)] border border-[var(--win-stroke)]',
    subtle:
      'bg-transparent hover:bg-[var(--win-subtle)] active:bg-[var(--win-subtle-pressed)] text-[var(--win-text-primary)] border border-transparent',
  };

  return (
    <button
      disabled={disabled}
      className={twMerge(
        clsx(
          'inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] leading-5 transition-all duration-120 select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--win-accent)] disabled:opacity-40 disabled:pointer-events-none cursor-pointer active:scale-[0.97]',
          variantStyles[variant],
          className
        )
      )}
      {...props}
    >
      {icon && <span className="shrink-0 flex items-center">{icon}</span>}
      {children}
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* WinUI 3 Rounded Pill Segmented Bar (Windows Photos Style)                  */
/* -------------------------------------------------------------------------- */
export interface WinUISegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export function WinUISegmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: WinUISegmentOption<T>[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const hasMeasuredRef = useRef(false);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const validKeys = new Set<string>(options.map((o) => o.value));
    for (const k of Object.keys(btnRefs.current)) {
      if (!validKeys.has(k)) delete btnRefs.current[k];
    }

    const update = () => {
      const btn = btnRefs.current[value];
      if (!btn) return;
      setIndicator({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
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
    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) update();
      });
    }
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={twMerge(
        clsx(
          'relative inline-flex items-center p-1 rounded-full bg-[var(--win-layer)] border border-[var(--win-stroke)]',
          className
        )
      )}
    >
      {/* Smooth sliding active tab pill */}
      <span
        aria-hidden="true"
        className="winui-seg-indicator absolute top-1 bottom-1 left-0 rounded-full pointer-events-none"
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
          opacity: indicator.ready && indicator.width > 0 ? 1 : 0,
          transition: animate ? undefined : 'none',
        }}
      />

      {options.map((opt) => {
        const active = opt.value === value;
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
              'relative z-10 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[12px] transition-colors duration-150 cursor-pointer select-none whitespace-nowrap outline-none',
              active
                ? 'font-semibold'
                : 'font-medium text-[var(--win-text-secondary)] hover:text-[var(--win-text-primary)]'
            )}
            style={active ? { color: 'var(--win-seg-active-fg)' } : undefined}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* WinUI 3 ToggleSwitch                                                       */
/* -------------------------------------------------------------------------- */
export const WinUIToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  ariaLabel?: string;
}> = ({ checked, onChange, label, description, ariaLabel }) => (
  <div className="flex items-center justify-between gap-4 py-1">
    {(label || description) && (
      <div className="min-w-0">
        {label && (
          <div className="text-[13px] font-medium text-[var(--win-text-primary)]">{label}</div>
        )}
        {description && (
          <div className="text-[12px] text-[var(--win-text-secondary)] mt-0.5">{description}</div>
        )}
      </div>
    )}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label || undefined}
      onClick={() => onChange(!checked)}
      className={clsx(
        'relative inline-flex items-center w-10 h-5 rounded-full transition-colors duration-150 shrink-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--win-accent)]',
        checked
          ? 'bg-[var(--win-accent)] border border-transparent'
          : 'bg-transparent border border-[var(--win-text-secondary)] hover:bg-[var(--win-subtle)]'
      )}
    >
      <span
        className={clsx(
          'inline-block w-3 h-3 rounded-full transition-transform duration-150',
          checked
            ? 'translate-x-[22px] bg-[var(--win-on-accent)]'
            : 'translate-x-[3px] bg-[var(--win-text-secondary)]'
        )}
      />
    </button>
  </div>
);

/* -------------------------------------------------------------------------- */
/* WinUI 3 ProgressBar                                                        */
/* -------------------------------------------------------------------------- */
export const WinUIProgressBar: React.FC<{
  value: number;
  tone?: 'accent' | 'warning' | 'critical' | 'success';
}> = ({ value, tone = 'accent' }) => {
  const clamped = Math.max(0, Math.min(100, value));
  const barColor =
    tone === 'critical'
      ? 'var(--win-critical)'
      : tone === 'warning'
        ? 'var(--win-warning)'
        : tone === 'success'
          ? 'var(--win-success)'
          : 'var(--win-accent)';

  return (
    <div className="w-full h-2 rounded-full bg-[var(--win-subtle-hover)] overflow-hidden">
      <div
        className="h-full rounded-full transition-all duration-300"
        style={{ width: `${clamped}%`, backgroundColor: barColor }}
      />
    </div>
  );
};
