import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'destructive' | 'neutral' | 'ghost';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
}

export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = 'neutral',
  size = 'md',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled,
  className,
  children,
  ...props
}) => {
  const baseClasses =
    'relative inline-flex items-center justify-center font-semibold tracking-tight transition-all duration-200 select-none outline-none focus-visible:ring-2 focus-visible:ring-ios-blue/50 active:scale-[0.96] disabled:opacity-45 disabled:pointer-events-none disabled:active:scale-100';

  const sizeClasses = {
    sm: 'text-xs px-3.5 py-1.5 rounded-squircle-sm gap-1.5',
    md: 'text-sm px-5 py-2.5 rounded-capsule gap-2',
    lg: 'text-base px-6 py-3 rounded-capsule gap-2.5',
    icon: 'w-10 h-10 p-0 rounded-capsule justify-center',
  };

  const variantClasses = {
    primary:
      'bg-gradient-to-b from-[#248eff] to-[#007AFF] text-white shadow-glass-glow-blue border border-white/35 hover:brightness-110 active:brightness-95 [box-shadow:0_0_24px_rgba(0,122,255,0.45),inset_0_1px_1px_rgba(255,255,255,0.6)]',
    destructive:
      'bg-gradient-to-b from-[#ff544a] to-[#FF3B30] text-white shadow-glass-glow-red border border-white/35 hover:brightness-110 active:brightness-95 [box-shadow:0_0_24px_rgba(255,59,48,0.45),inset_0_1px_1px_rgba(255,255,255,0.6)]',
    neutral:
      'glass-panel text-text-primary hover:bg-white/15 dark:hover:bg-white/10 active:bg-white/5 border-glass-border',
    ghost:
      'bg-transparent text-text-primary hover:bg-white/10 active:bg-white/5 border border-transparent hover:border-glass-border-subtle',
  };

  return (
    <button
      className={twMerge(clsx(baseClasses, sizeClasses[size], variantClasses[variant], className))}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg
          className="animate-spin h-4 w-4 text-current"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : (
        <>
          {icon && iconPosition === 'left' && <span className="shrink-0">{icon}</span>}
          {children && <span>{children}</span>}
          {icon && iconPosition === 'right' && <span className="shrink-0">{icon}</span>}
        </>
      )}
    </button>
  );
};
