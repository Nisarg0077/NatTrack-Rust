import React, { useLayoutEffect, useRef, useState } from 'react';

export type ChartWindow = '24h' | 'night' | 'morning' | 'afternoon' | 'evening';

export interface ChartWindowOption {
  value: ChartWindow;
  label: string;
  shortLabel: string;
  startHour: number;
  endHour: number; // exclusive
}

export const CHART_WINDOW_OPTIONS: ChartWindowOption[] = [
  { value: '24h', label: 'All 24h', shortLabel: '24h', startHour: 0, endHour: 24 },
  { value: 'night', label: 'Night', shortLabel: '00–06', startHour: 0, endHour: 6 },
  { value: 'morning', label: 'Morning', shortLabel: '06–12', startHour: 6, endHour: 12 },
  { value: 'afternoon', label: 'Afternoon', shortLabel: '12–18', startHour: 12, endHour: 18 },
  { value: 'evening', label: 'Evening', shortLabel: '18–24', startHour: 18, endHour: 24 },
];

export function sliceHourlyWindow(
  hourly: number[],
  windowKey: ChartWindow
): { points: number[]; total: number; startHour: number; endHour: number; label: string } {
  const padded = hourly.length >= 24 ? hourly : [...hourly, ...new Array(Math.max(0, 24 - hourly.length)).fill(0)];
  const opt = CHART_WINDOW_OPTIONS.find((o) => o.value === windowKey) ?? CHART_WINDOW_OPTIONS[0];
  const points = padded.slice(opt.startHour, opt.endHour);
  const total = points.reduce((sum, v) => sum + v, 0);
  return {
    points,
    total,
    startHour: opt.startHour,
    endHour: opt.endHour,
    label: opt.label,
  };
}

export interface ChartWindowFilterProps {
  value: ChartWindow;
  onChange: (value: ChartWindow) => void;
  variant: 'windows' | 'android';
}

export const ChartWindowFilter: React.FC<ChartWindowFilterProps> = ({
  value,
  onChange,
  variant,
}) => {
  const isAndroid = variant === 'android';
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
  }, [value, isAndroid]);

  return (
    <div
      ref={containerRef}
      className="relative inline-flex items-center gap-0.5 p-0.5 rounded-full overflow-x-auto no-scrollbar max-w-full"
      style={{
        backgroundColor: isAndroid ? 'var(--m3-surface-container-high)' : 'var(--win-subtle)',
      }}
      role="tablist"
      aria-label="Chart time-of-day filter"
    >
      <span
        aria-hidden="true"
        className="absolute top-0.5 bottom-0.5 left-0 rounded-full pointer-events-none"
        style={{
          backgroundColor: isAndroid ? 'var(--m3-primary-container)' : 'var(--win-seg-active-bg)',
          border: isAndroid ? 'none' : '1px solid var(--win-seg-active-border)',
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
          opacity: indicator.ready && indicator.width > 0 ? 1 : 0,
          transition: animate
            ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease-out'
            : 'none',
          willChange: 'transform, width',
        }}
      />

      {CHART_WINDOW_OPTIONS.map((opt) => {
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
            className={`relative z-10 px-2.5 py-1 text-[11px] whitespace-nowrap rounded-full transition-colors duration-150 cursor-pointer shrink-0 ${
              active ? 'font-semibold' : 'font-medium'
            } ${isAndroid ? 'm3-pressable' : ''}`}
            style={{
              color: active
                ? isAndroid
                  ? 'var(--m3-on-primary-container)'
                  : 'var(--win-seg-active-fg)'
                : isAndroid
                  ? 'var(--m3-on-surface-variant)'
                  : 'var(--win-text-secondary)',
            }}
            title={`${opt.label} (${String(opt.startHour).padStart(2, '0')}:00–${String(opt.endHour).padStart(2, '0')}:00)`}
          >
            {isAndroid ? opt.shortLabel : opt.label}
          </button>
        );
      })}
    </div>
  );
};
