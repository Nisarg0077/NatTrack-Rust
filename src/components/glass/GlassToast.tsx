import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
}

export interface GlassToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const GlassToast: React.FC<GlassToastProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const duration = toast.duration ?? 4000;
    const timer = setTimeout(() => {
      onDismiss();
    }, duration);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const iconMap = {
    success: <CheckCircle2 className="w-5 h-5 text-ios-green shrink-0" />,
    warning: <AlertTriangle className="w-5 h-5 text-ios-orange shrink-0" />,
    error: <AlertCircle className="w-5 h-5 text-ios-red shrink-0" />,
    info: <Info className="w-5 h-5 text-ios-blue shrink-0" />,
  };

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-auto transition-all duration-300 animate-in slide-in-from-top-4 fade-in">
      <div className="glass-capsule flex items-center gap-3 px-5 py-3 shadow-glass-elevated border border-white/20 dark:border-white/15 max-w-md">
        {iconMap[toast.type]}
        <div className="flex flex-col">
          <span className="text-xs font-bold text-text-primary tracking-tight">{toast.title}</span>
          {toast.message && <span className="text-xs text-text-secondary mt-0.5">{toast.message}</span>}
        </div>
        <button
          onClick={onDismiss}
          className="ml-2 p-1 text-text-secondary hover:text-text-primary rounded-full transition-colors"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
