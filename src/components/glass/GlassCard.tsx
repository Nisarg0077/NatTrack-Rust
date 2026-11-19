import React from 'react';
import { twMerge } from 'tailwind-merge';
import { GlassSurface } from './GlassSurface';

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: 'standard' | 'elevated' | 'subtle';
  interactive?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  title,
  subtitle,
  action,
  icon,
  variant = 'standard',
  interactive = false,
  className,
  children,
  ...props
}) => {
  return (
    <GlassSurface
      variant={variant}
      interactive={interactive}
      className={twMerge('p-5 flex flex-col', className)}
      {...props}
    >
      {(title || subtitle || action || icon) && (
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            {icon && (
              <div className="w-9 h-9 rounded-squircle-sm bg-white/10 dark:bg-white/5 border border-white/15 dark:border-white/10 flex items-center justify-center text-accent-blue shadow-inner">
                {icon}
              </div>
            )}
            <div>
              {title && <h3 className="text-sm font-semibold tracking-tight">{title}</h3>}
              {subtitle && <p className="text-xs text-text-secondary mt-0.5">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
      )}
      {children}
    </GlassSurface>
  );
};
