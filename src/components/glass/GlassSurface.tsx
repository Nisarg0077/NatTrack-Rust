import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'standard' | 'elevated' | 'capsule' | 'subtle';
  interactive?: boolean;
  specular?: boolean;
  as?: React.ElementType;
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  variant = 'standard',
  interactive = false,
  specular = true,
  as: Component = 'div',
  className,
  children,
  ...props
}) => {
  const variantClasses = {
    standard: 'glass-panel rounded-squircle-lg',
    elevated: 'glass-panel-elevated rounded-squircle-xl',
    capsule: 'glass-capsule',
    subtle: 'bg-white/5 dark:bg-white/[0.03] backdrop-blur-md border border-white/10 dark:border-white/5 rounded-squircle-md',
  };

  const classes = twMerge(
    clsx(
      variantClasses[variant],
      interactive && 'glass-interactive cursor-pointer',
      specular && 'specular-rim',
      className
    )
  );

  return (
    <Component className={classes} {...props}>
      {children}
    </Component>
  );
};
