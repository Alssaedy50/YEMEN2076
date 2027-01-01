import React from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onReset?: () => void;
  titleAr?: string;
  titleEn?: string;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public state: AppErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Unexpected UI error';
    return { hasError: true, message };
  }

  public componentDidCatch(): void {
    // Prevent modal/UI exceptions from unmounting the entire app to a blank dark screen.
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr = typeof document === 'undefined' || document.documentElement.lang !== 'en';
    const title = isAr
      ? (this.props.titleAr ?? 'تعذر عرض النافذة')
      : (this.props.titleEn ?? 'Unable to open panel');

    return (
      <div
        role="alert"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      >
        <div className="game-surface-strong w-full max-w-sm rounded-2xl p-5 text-center text-[#f5efe6]">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h3 className="text-base font-bold text-amber-300">{title}</h3>
          {this.state.message && (
            <p className="mt-2 break-words rounded-lg bg-black/35 px-3 py-2 font-mono text-[11px] text-[#c9bfa9]">
              {this.state.message}
            </p>
          )}
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-[#0a0f1c] hover:bg-amber-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
            </button>
            {this.props.onReset && (
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
                <span>{isAr ? 'إغلاق' : 'Close'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
