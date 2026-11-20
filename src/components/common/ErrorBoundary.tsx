import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { GlassSurface } from '../glass/GlassSurface';
import { GlassButton } from '../glass/GlassButton';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled NetTrack UI Error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public override render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen items-center justify-center p-6 bg-bg-base select-none">
          <GlassSurface
            variant="elevated"
            className="max-w-md w-full p-6 text-center rounded-squircle-2xl border border-white/20 dark:border-white/10 shadow-glass-elevated space-y-4"
          >
            <div className="w-12 h-12 rounded-full bg-ios-red/10 border border-ios-red/30 flex items-center justify-center mx-auto text-ios-red">
              <AlertCircle size={26} />
            </div>

            <div>
              <h2 className="text-base font-bold text-text-primary tracking-tight">Something went wrong</h2>
              <p className="text-xs text-text-secondary mt-1">
                NetTrack encountered an unexpected UI exception.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-squircle-sm bg-black/30 border border-white/5 text-left overflow-x-auto text-[11px] text-text-secondary font-mono">
                {this.state.error.message}
              </div>
            )}

            <div className="pt-2 flex justify-center">
              <GlassButton
                variant="primary"
                onClick={this.handleReload}
                icon={<RefreshCw size={14} />}
              >
                Reload NetTrack
              </GlassButton>
            </div>
          </GlassSurface>
        </div>
      );
    }

    return this.props.children;
  }
}
