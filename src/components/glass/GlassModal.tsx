import React, { useEffect } from 'react';
import { GlassSurface } from './GlassSurface';
import { GlassButton } from './GlassButton';
import { X } from 'lucide-react';

export interface GlassModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  primaryAction?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'destructive';
    loading?: boolean;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export const GlassModal: React.FC<GlassModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  icon,
  children,
  primaryAction,
  secondaryAction,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/75 backdrop-blur-2xl transition-all duration-300 animate-in fade-in"
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md animate-in zoom-in-95 duration-200">
        <GlassSurface
          variant="elevated"
          className="p-6 rounded-squircle-2xl shadow-glass-elevated border border-white/30 dark:border-white/20 relative overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              {icon && (
                <div className="w-10 h-10 rounded-squircle-sm bg-white/10 dark:bg-white/5 border border-white/15 flex items-center justify-center text-accent-blue shadow-inner">
                  {icon}
                </div>
              )}
              <div>
                <h2 className="text-lg font-bold tracking-tight text-text-primary">{title}</h2>
                {description && <p className="text-xs text-text-secondary mt-0.5">{description}</p>}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-text-secondary hover:text-text-primary hover:bg-white/10 transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>

          {/* Modal Body */}
          <div className="my-4 text-sm text-text-primary">{children}</div>

          {/* Action Row */}
          {(primaryAction || secondaryAction) && (
            <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-separator">
              {secondaryAction && (
                <GlassButton variant="neutral" size="md" onClick={secondaryAction.onClick}>
                  {secondaryAction.label}
                </GlassButton>
              )}
              {primaryAction && (
                <GlassButton
                  variant={primaryAction.variant || 'primary'}
                  size="md"
                  loading={primaryAction.loading}
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.label}
                </GlassButton>
              )}
            </div>
          )}
        </GlassSurface>
      </div>
    </div>
  );
};
