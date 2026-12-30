'use client';

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';

interface OfflineContextValue {
  isOnline: boolean;
  clearOfflineCaches: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue>({
  isOnline: true,
  clearOfflineCaches: async () => {},
});

function subscribeOnlineStatus(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getClientOnlineSnapshot(): boolean {
  if (typeof navigator === 'undefined') {
    return true;
  }
  return navigator.onLine;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}

export async function clearBrowserCaches(): Promise<void> {
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      registration?.active?.postMessage({ type: 'CLEAR_CACHES' });
    } catch {
      // Ignora erro de comunicação com SW se ainda não registrado
    }
  }

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    } catch {
      // Ignora erro caso Cache Storage esteja indisponível
    }
  }
}

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getClientOnlineSnapshot,
    getServerOnlineSnapshot
  );

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NODE_ENV === 'production'
    ) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Falha silenciosa caso o ambiente não suporte SW (ex.: HTTP não seguro fora de localhost)
      });
    }
  }, []);

  const clearOfflineCaches = useCallback(async () => {
    await clearBrowserCaches();
  }, []);

  return (
    <OfflineContext.Provider value={{ isOnline, clearOfflineCaches }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOffline(): OfflineContextValue {
  return useContext(OfflineContext);
}
