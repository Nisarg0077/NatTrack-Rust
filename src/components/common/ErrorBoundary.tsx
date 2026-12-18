import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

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
        <div className="flex h-screen w-screen items-center justify-center p-6 bg-neutral-950 text-neutral-100 select-none">
          <div className="max-w-md w-full p-6 text-center rounded-xl bg-neutral-900 border border-white/10 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto text-red-400">
              <AlertCircle size={24} />
            </div>

            <div>
              <h2 className="text-base font-semibold tracking-tight">Something went wrong</h2>
              <p className="text-xs text-neutral-400 mt-1">
                NetTrack encountered an unexpected UI exception.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-lg bg-black/40 border border-white/5 text-left overflow-x-auto text-[11px] text-neutral-300 font-mono">
                {this.state.error.message}
              </div>
            )}

            <div className="pt-2 flex justify-center">
              <button
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <RefreshCw size={14} />
                Reload NetTrack
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
