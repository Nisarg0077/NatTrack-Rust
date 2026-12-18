import React, { useEffect, useRef, useState } from 'react';

export interface AnimatedCounterProps {
  value: number;
  durationMs?: number;
  formatter?: (n: number) => string;
  decimals?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}

/**
 * Animated Rolling Counter Component
 *
 * Direct port of Flutter's `animated_counter.dart` physics:
 * - Cubic ease-out momentum interpolation (smooth 120 FPS on high-refresh displays)
 * - Fixed tabular monospace numerals preventing horizontal label jitter
 * - Automatic delta detection and smooth interpolation
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  durationMs = 600,
  formatter,
  decimals = 0,
  className = '',
  prefix = '',
  suffix = '',
}) => {
  const [displayValue, setDisplayValue] = useState(value);
  const startValRef = useRef(value);
  const targetValRef = useRef(value);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (value === targetValRef.current) return;

    startValRef.current = displayValue;
    targetValRef.current = value;
    startTimeRef.current = null;

    const animate = (timestamp: number) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = timestamp;
      }

      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(1, elapsed / durationMs);

      // Apple HIG Smooth Cubic Out Spring Curve: 1 - (1 - t)^3
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValRef.current + (targetValRef.current - startValRef.current) * eased;

      setDisplayValue(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayValue(targetValRef.current);
      }
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [value, durationMs]);

  const formattedOutput = formatter
    ? formatter(displayValue)
    : displayValue.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

  return (
    <span className={`inline-block mono-nums tracking-tight select-none ${className}`}>
      {prefix}
      {formattedOutput}
      {suffix}
    </span>
  );
};
