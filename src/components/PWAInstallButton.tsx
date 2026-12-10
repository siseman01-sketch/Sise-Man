import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, RefreshCw, WifiOff } from 'lucide-react';
import type { LangCode } from '../lib/ethiopianCalendar';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return { isInstallable: !!deferredPrompt, isInstalled, isIOS, install };
}

export const PWAInstallButton: React.FC<{ lang: LangCode; compact?: boolean }> = ({
  lang,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          compact
            ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFCA18] text-[#111827] text-[11px] font-bold hover:brightness-105 whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{lang === 'am' ? 'አፕ ጫን (PWA)' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-white text-[11px] font-medium hover:bg-white/20 whitespace-nowrap shrink-0'
              : 'inline-flex items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{lang === 'am' ? 'በiPhone ጫን' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-neutral-900 dark:text-white">
            <div className="w-full max-w-sm rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-6">
              <h3 className="text-base font-semibold">
                {lang === 'am' ? 'በiPhone / iPad ላይ ይጫኑ' : 'Install on iPhone / iPad'}
              </h3>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
                {lang === 'am'
                  ? '1. በSafari ውስጥ የShare ቁልፉን ይንኩ። 2. "Add to Home Screen" የሚለውን ይምረጡ።'
                  : '1. Tap the Share button in Safari. 2. Scroll down and tap Add to Home Screen.'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md bg-[var(--brand-primary)] text-white py-2 text-sm font-medium"
              >
                {lang === 'am' ? 'ዝጋ' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export interface OfflineIndicatorProps {
  lang: LangCode;
  isOnline: boolean;
  queuedOrderCount?: number;
  syncingQueue?: boolean;
  syncMessage?: string | null;
  needsAuthToSync?: boolean;
  onRequestAuthForSync?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  lang,
  isOnline,
  queuedOrderCount = 0,
  syncingQueue = false,
  syncMessage = null,
  needsAuthToSync = false,
  onRequestAuthForSync,
}) => {
  const [justReconnected, setJustReconnected] = useState(false);
  const wasOfflineRef = useRef(!isOnline);

  useEffect(() => {
    if (!isOnline) {
      wasOfflineRef.current = true;
      setJustReconnected(false);
      return;
    }

    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustReconnected(true);
      const timer = window.setTimeout(() => setJustReconnected(false), 5000);
      return () => window.clearTimeout(timer);
    }
  }, [isOnline]);

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:right-auto z-50 flex items-center gap-2 rounded-md bg-amber-800 border border-amber-400/40 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      >
        <WifiOff className="w-3.5 h-3.5 shrink-0 text-[#FFCA18]" aria-hidden="true" />
        <span>
          {lang === 'am'
            ? 'ከመስመር ውጭ ነዎት - የተቀመጡ ምርቶች እየታዩ ነው'
            : 'Offline Mode - Showing saved products'}
          {queuedOrderCount > 0 &&
            (lang === 'am'
              ? ` · ${queuedOrderCount} ትዕዛዝ ተቀምጧል`
              : ` · ${queuedOrderCount} order queued`)}
        </span>
      </div>
    );
  }

  if (syncingQueue) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:right-auto z-50 flex items-center gap-2 rounded-md bg-[var(--brand-primary)] border border-blue-400/40 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      >
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-[#FFCA18]" aria-hidden="true" />
        <span>
          {lang === 'am'
            ? 'ኢንተርኔት ተመልሷል — የተቀመጠውን ትዕዛዝ በመላክ ላይ...'
            : 'Back online — Sending your saved offline order...'}
        </span>
      </div>
    );
  }

  if (needsAuthToSync && queuedOrderCount > 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:right-auto z-50 flex items-center justify-between gap-3 rounded-md bg-[var(--brand-deep)] border border-[#FFCA18]/50 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      >
        <span>
          {lang === 'am'
            ? `ኢንተርኔት ተመልሷል — ${queuedOrderCount} የተቀመጠ ትዕዛዝ ለመላክ ይግቡ።`
            : `Back online — Sign in to send ${queuedOrderCount} saved offline order(s).`}
        </span>
        {onRequestAuthForSync && (
          <button
            type="button"
            onClick={onRequestAuthForSync}
            className="rounded bg-[#FFCA18] text-[#111827] px-2.5 py-1 text-[11px] font-bold whitespace-nowrap"
          >
            {lang === 'am' ? 'ግባ እና ላክ' : 'Sign In & Sync'}
          </button>
        )}
      </div>
    );
  }

  if (syncMessage || justReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:right-auto z-50 flex items-center gap-2 rounded-md bg-emerald-700 border border-emerald-400/40 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#FFCA18]" aria-hidden="true" />
        <span>
          {syncMessage ||
            (lang === 'am'
              ? 'ኢንተርኔት ተመልሷል — ግንኙነት ተስተካክሏል!'
              : 'Back online — Connection restored.')}
        </span>
      </div>
    );
  }

  return null;
};
