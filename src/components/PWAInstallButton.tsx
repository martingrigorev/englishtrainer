import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install App"
        className="flex items-center gap-1 px-2 py-1 rounded text-[9px] font-bold uppercase tracking-wider border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] hover:opacity-90 transition-opacity shrink-0"
      >
        <Download size={11} />
        <span className="hidden sm:inline">Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install on iPhone / iPad"
          className="flex items-center gap-1 px-2 py-1 rounded text-[9px] font-bold uppercase tracking-wider border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors shrink-0"
        >
          <Download size={11} />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] p-5 shadow-2xl text-[var(--text-primary)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-widest">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X size={13} />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)] normal-case tracking-normal">
                1. Нажмите кнопку <strong>Поделиться (Share)</strong> на панели Safari.
                <br />
                2. Прокрутите вниз и выберите <strong>На экран «Домой» (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-[10px] font-bold uppercase tracking-widest"
              >
                Понятно
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div className="fixed bottom-16 left-3 z-50 flex items-center gap-2 rounded border border-amber-500/50 bg-amber-500/95 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-black shadow-lg">
      <WifiOff size={12} />
      <span>Offline Mode — No network connection</span>
    </div>
  );
}
