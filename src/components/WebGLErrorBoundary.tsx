import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface FallbackProps {
  onRetry: () => void;
}

export const WebGLRecoveryScreen: React.FC<FallbackProps> = ({ onRetry }) => {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1016] p-6"
    >
      <div className="game-surface-strong max-w-md w-full rounded-2xl p-8 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-[#f5efe6]">{t.webglErrorTitle}</h2>
        <p className="mt-3 text-sm leading-relaxed text-[#cfc6b8]">{t.webglErrorBody}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-bold text-[#0e1016] transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-amber-300"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{t.retryRender}</span>
        </button>
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
}

export class WebGLErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(): void {
    // Error handled cleanly via recovery screen without breaking the app
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
