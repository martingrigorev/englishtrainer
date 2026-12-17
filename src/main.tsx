import {Component, type ErrorInfo, type ReactNode, StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class AppErrorBoundary extends Component<{children: ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('React render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#151619] text-[#eceef2] font-mono p-6 flex items-center justify-center">
          <div className="max-w-xl w-full rounded-lg border border-red-500/50 bg-[#1a1b1e] p-5 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-red-400">
              Application Render Error
            </h2>
            <pre className="text-xs whitespace-pre-wrap break-words text-red-200/90">
              {this.state.error.stack || this.state.error.message}
            </pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const isAndroidShell = Boolean(
  (window as {AndroidTrainer?: unknown}).AndroidTrainer
);

if ('serviceWorker' in navigator && import.meta.env.PROD && !isAndroidShell) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', {scope: '/'}).catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
);
