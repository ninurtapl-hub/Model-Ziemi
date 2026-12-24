import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './Aplikacja.tsx';
import './style.css';

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const msg = String(event.message || event.error?.message || event.filename || '');
    if (msg.includes('@vite/client') || msg.includes('WebSocket') || msg.includes('vite-hmr')) {
      event.preventDefault();
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reasonStr = String(event.reason?.stack || event.reason?.message || event.reason || '');
    if (reasonStr.includes('@vite/client') || reasonStr.includes('WebSocket') || reasonStr.includes('vite-hmr')) {
      event.preventDefault();
    }
  });
}

interface RootErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  RootErrorBoundaryState
> {
  state: RootErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: unknown): RootErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error ?? 'Nieznany błąd'),
    };
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#05070a] text-slate-200 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-950 border border-amber-500/40 rounded-2xl p-5 shadow-2xl space-y-3">
            <div className="text-sm font-bold text-amber-300">
              Wstrzymano odświeżanie widoku roboczego
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Wystąpił wyjątek podczas rysowania sceny: {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 text-xs font-bold transition-colors cursor-pointer"
            >
              Odśwież aplikację
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
