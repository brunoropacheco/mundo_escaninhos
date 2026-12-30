'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { formatPriceRefBrl } from '@/lib/format';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import { useOffline } from './offline-provider';
import { UnitSelectorSheet } from './unit-selector-sheet';

const STORAGE_UNIT_KEY = 'mundo_escaninhos_active_unit_slug';
const unitSelectionListeners = new Set<() => void>();

function subscribeUnitSelection(callback: () => void): () => void {
  unitSelectionListeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_UNIT_KEY) {
      callback();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    unitSelectionListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function readStoredUnitSlug(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(STORAGE_UNIT_KEY);
  } catch {
    return null;
  }
}

function writeStoredUnitSlug(slug: string): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_UNIT_KEY, slug);
    } catch {
      // Ignora indisponibilidade do localStorage
    }
  }
  unitSelectionListeners.forEach((listener) => listener());
}

interface AppShellContextValue {
  units: ActiveSchoolUnit[];
  activeUnit: ActiveSchoolUnit | null;
  openUnitSelector: () => void;
  triggerSyncFeedback: () => void;
  isOnline: boolean;
}

const AppShellContext = createContext<AppShellContextValue>({
  units: [],
  activeUnit: null,
  openUnitSelector: () => {},
  triggerSyncFeedback: () => {},
  isOnline: true,
});

export function useAppShell(): AppShellContextValue {
  return useContext(AppShellContext);
}

const NAV_TABS = [
  { href: '/alunos', label: 'Alunos', icon: '👥' },
  { href: '/mapa', label: 'Mapa', icon: '▦' },
  { href: '/senhas', label: 'Senhas', icon: '🔑' },
] as const;

interface AppShellProps {
  units: ActiveSchoolUnit[];
  onSignOut?: () => Promise<void>;
  children: React.ReactNode;
}

export function AppShell({ units, onSignOut, children }: AppShellProps) {
  const pathname = usePathname() ?? '/alunos';
  const { isOnline, clearOfflineCaches } = useOffline();
  const storedSlug = useSyncExternalStore(
    subscribeUnitSelection,
    readStoredUnitSlug,
    () => null
  );
  const [fallbackSlug, setFallbackSlug] = useState<string>(() => units[0]?.slug ?? '');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const effectiveSlug =
    storedSlug && units.some((unit) => unit.slug === storedSlug) ? storedSlug : fallbackSlug;
  const activeUnit = units.find((unit) => unit.slug === effectiveSlug) ?? units[0] ?? null;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const handleSelectUnit = useCallback(
    (unit: ActiveSchoolUnit) => {
      setFallbackSlug(unit.slug);
      writeStoredUnitSlug(unit.slug);
      setSheetOpen(false);
      showToast(`Unidade alterada para ${unit.unitName}`);
    },
    [showToast]
  );

  const triggerSyncFeedback = useCallback(() => {
    if (!isOnline) {
      return;
    }
    showToast('Sincronização com a planilha será ativada na próxima etapa.');
  }, [isOnline, showToast]);

  const handleSignOut = useCallback(async () => {
    if (!onSignOut || signingOut || !isOnline) return;
    setSigningOut(true);
    try {
      await clearOfflineCaches();
      await onSignOut();
    } catch {
      showToast('Não foi possível sair agora. Tente novamente.');
    } finally {
      setSigningOut(false);
    }
  }, [clearOfflineCaches, isOnline, onSignOut, showToast, signingOut]);

  const sectorSummary = !activeUnit
    ? ''
    : activeUnit.sectorCount === 1 && activeUnit.sectors[0]?.name === 'Setor Único'
      ? 'Setor Único'
      : activeUnit.sectorCount === 1
        ? '1 setor'
        : `${activeUnit.sectorCount} setores`;

  return (
    <AppShellContext.Provider
      value={{
        units,
        activeUnit,
        openUnitSelector: () => setSheetOpen(true),
        triggerSyncFeedback,
        isOnline,
      }}
    >
      <div className="flex min-h-screen flex-col bg-[var(--surface-base)] text-[var(--ink-primary)]">
        {/* Cabeçalho Global */}
        <header className="sticky top-0 z-20 border-b border-[var(--border-strong)] bg-[var(--surface-raised)]">
          <div className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-2 px-[14px] py-2.5">
            {activeUnit ? (
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                aria-label="Trocar unidade escolar"
                aria-haspopup="dialog"
                aria-expanded={sheetOpen}
                className="flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-3 py-1.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium leading-[1.3] text-[var(--ink-secondary)]">
                    {activeUnit.institutionName}
                  </span>
                  <span className="block truncate text-[16px] font-bold leading-[1.3] text-[var(--ink-primary)]">
                    {activeUnit.unitName}
                  </span>
                </span>
                <span aria-hidden="true" className="shrink-0 text-[15px] font-bold text-[var(--ink-secondary)]">
                  ▾
                </span>
              </button>
            ) : (
              <div className="flex min-h-[48px] flex-1 items-center text-[16px] font-bold">
                Mundo dos Escaninhos
              </div>
            )}

            <button
              type="button"
              onClick={triggerSyncFeedback}
              disabled={!isOnline}
              aria-disabled={!isOnline}
              className="min-h-[48px] shrink-0 rounded-[8px] border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3.5 text-[14px] font-bold text-[var(--brand-primary)] transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
            >
              ↻ Sincronizar
            </button>

            {onSignOut ? (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={!isOnline || signingOut}
                aria-disabled={!isOnline || signingOut}
                aria-label="Sair da conta"
                className="min-h-[48px] shrink-0 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3 text-[14px] font-bold text-[var(--ink-primary)] hover:bg-[var(--surface-base)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sair
              </button>
            ) : null}
          </div>

          {/* Faixa de valor anual de referência (somente conferência visual, AD-4) */}
          {activeUnit ? (
            <div className="border-t border-[var(--border-strong)] bg-[var(--surface-raised)]">
              <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 px-[14px] py-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-base)] px-3 py-1 text-[13px] font-medium text-[var(--ink-secondary)]">
                  Valor ref.:{' '}
                  <strong className="font-bold text-[var(--ink-primary)]">
                    {formatPriceRefBrl(activeUnit.referenceAnnualPriceCents)}
                  </strong>
                  /ano
                </span>
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  {activeUnit.totalLockers} escaninhos · {sectorSummary}
                </span>
              </div>
            </div>
          ) : null}

          {/* Faixa Offline (AD-7) */}
          {!isOnline ? (
            <div
              role="status"
              aria-live="polite"
              className="border-t border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] text-[var(--locker-maintenance-ink)]"
            >
              <div className="mx-auto w-full max-w-[1040px] px-[14px] py-2.5 text-[13px] font-semibold">
                Sem internet. Consulta disponível; alterações aguardam conexão.
              </div>
            </div>
          ) : null}

          {/* Navegação Horizontal Desktop (>= 768px) */}
          <nav
            aria-label="Navegação principal desktop"
            className="hidden border-t border-[var(--border-strong)] bg-[var(--surface-raised)] md:block"
          >
            <div className="mx-auto flex w-full max-w-[1040px] gap-2 px-[14px]">
              {NAV_TABS.map((tab) => {
                const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[48px] items-center border-b-[3px] px-4 text-[15px] font-bold transition-colors ${
                      isActive
                        ? 'border-[var(--brand-primary)] text-[var(--brand-primary)]'
                        : 'border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </header>

        {/* Conteúdo Principal */}
        <main className="mx-auto w-full max-w-[1040px] flex-1 px-[14px] pb-24 pt-4 md:pb-8">
          {children}
        </main>

        {/* Barra Fixa Inferior Mobile (< 768px) */}
        <nav
          aria-label="Navegação principal"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 py-1.5 md:hidden"
        >
          {NAV_TABS.map((tab) => {
            const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[8px] text-[13px] font-bold transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <span aria-hidden="true">{tab.icon}</span>
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom-Sheet Seletor de Unidade (máximo 1 sheet aberto por vez) */}
        {activeUnit ? (
          <UnitSelectorSheet
            open={sheetOpen}
            units={units}
            activeUnitId={activeUnit.id}
            onSelect={handleSelectUnit}
            onClose={() => setSheetOpen(false)}
          />
        ) : null}

        {/* Toast de confirmação */}
        {toastMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-[440px] rounded-[12px] bg-[#111318] px-4 py-3 text-center text-[14px] font-bold text-white shadow-lg md:bottom-6"
          >
            {toastMessage}
          </div>
        ) : null}
      </div>
    </AppShellContext.Provider>
  );
}
