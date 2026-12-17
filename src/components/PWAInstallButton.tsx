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
        title="Установить приложение"
        aria-label="Установить приложение"
        className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] hover:opacity-90 transition-opacity shrink-0"
      >
        <Download size={16} />
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Установить на iPhone / iPad"
          aria-label="Установить на iPhone / iPad"
          className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors shrink-0"
        >
          <Download size={16} />
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-5 shadow-2xl text-[var(--text-primary)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Установка на iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Закрыть"
                  className="p-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X size={14} />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                1. Нажмите кнопку <strong>Поделиться (Share)</strong> на панели Safari.
                <br />
                2. Прокрутите вниз и выберите <strong>На экран «Домой» (Add to Home Screen)</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg border border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] text-xs font-semibold"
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
    <div className="fixed bottom-16 left-3 z-50 flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/95 px-3 py-1.5 text-xs font-semibold text-black shadow-lg">
      <WifiOff size={13} />
      <span>Нет сети — офлайн-режим</span>
    </div>
  );
}
