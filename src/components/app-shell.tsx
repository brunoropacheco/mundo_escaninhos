'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { formatPriceRefBrl, formatTimeSp } from '@/lib/format';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import type { SyncSheetsResult } from '@/modules/sheets-sync/service';
import {
  buildStudentsQueryString,
  DEFAULT_STUDENT_FILTERS,
  parseStudentFilterParams,
  type StudentFilters,
} from '@/modules/students/filters';
import type { UnitKpis } from '@/modules/students/queries';
import { MiniDashboard } from './mini-dashboard';
import { useOffline } from './offline-provider';
import { UnitSelectorSheet } from './unit-selector-sheet';

const STORAGE_UNIT_KEY = 'mundo_escaninhos_active_unit_slug';
const DEFAULT_SYNC_ERROR_MESSAGE =
  'Não foi possível atualizar a planilha. Dados anteriores preservados.';
const EMPTY_STUDENT_COUNTS: Record<string, number> = {};
const EMPTY_UNIT_KPIS: Record<string, UnitKpis> = {};
const ZERO_UNIT_KPIS: UnitKpis = {
  schoolUnitId: '',
  freeLockersCount: 0,
  paidUnallocatedCount: 0,
  pendingPaymentCount: 0,
};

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

function formatUnmatchedBannerMessage(unmatchedCount: number): string {
  if (unmatchedCount === 1) {
    return '1 cadastro da planilha não reconhece a unidade. Verifique Colégio e Unidade.';
  }
  return `${unmatchedCount} cadastros da planilha não reconhecem a unidade. Verifique Colégio e Unidade.`;
}

function formatInvalidRowBannerMessage(invalidRowCount: number): string {
  if (invalidRowCount === 1) {
    return '1 cadastro da planilha possui dados obrigatórios incompletos ou telefone inválido e foi ignorado.';
  }
  return `${invalidRowCount} cadastros da planilha possuem dados obrigatórios incompletos ou telefone inválido e foram ignorados.`;
}

function syncAlunosUrlQuery(filters: StudentFilters): void {
  if (typeof window === 'undefined') {
    return;
  }
  const query = buildStudentsQueryString(filters);
  const nextUrl = query ? `/alunos?${query}` : '/alunos';
  try {
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    // Ignora indisponibilidade de history.replaceState
  }
}

export type KpiQuickFilter = 'priority' | 'pending';

interface AppShellContextValue {
  units: ActiveSchoolUnit[];
  activeUnit: ActiveSchoolUnit | null;
  activeUnitStudentCount: number;
  activeUnitKpis: UnitKpis;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  unitSheetOpen: boolean;
  openUnitSelector: () => void;
  closeUnitSelector: () => void;
  showToast: (message: string) => void;
  updateUnitKpis: (unitKpis: UnitKpis, version?: number) => void;
  triggerSync: () => Promise<void>;
  isOnline: boolean;
  studentFilters: StudentFilters;
  setStudentFilters: (filters: StudentFilters) => void;
  applyKpiFilter: (preset: KpiQuickFilter) => void;
  resetStudentFilters: () => void;
}

const AppShellContext = createContext<AppShellContextValue>({
  units: [],
  activeUnit: null,
  activeUnitStudentCount: 0,
  activeUnitKpis: ZERO_UNIT_KPIS,
  lastSyncedAt: null,
  isSyncing: false,
  unitSheetOpen: false,
  openUnitSelector: () => {},
  closeUnitSelector: () => {},
  showToast: () => {},
  updateUnitKpis: () => {},
  triggerSync: async () => {},
  isOnline: true,
  studentFilters: DEFAULT_STUDENT_FILTERS,
  setStudentFilters: () => {},
  applyKpiFilter: () => {},
  resetStudentFilters: () => {},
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
  initialSyncedAt?: string | null;
  initialStudentCounts?: Record<string, number>;
  initialUnitKpis?: Record<string, UnitKpis>;
  onSync?: () => Promise<SyncSheetsResult>;
  onSignOut?: () => Promise<void>;
  children: React.ReactNode;
}

export function AppShell({
  units,
  initialSyncedAt = null,
  initialStudentCounts = EMPTY_STUDENT_COUNTS,
  initialUnitKpis = EMPTY_UNIT_KPIS,
  onSync,
  onSignOut,
  children,
}: AppShellProps) {
  const pathname = usePathname() ?? '/alunos';
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isOnline, clearOfflineCaches } = useOffline();
  const storedSlug = useSyncExternalStore(
    subscribeUnitSelection,
    readStoredUnitSlug,
    () => null
  );
  const [fallbackSlug, setFallbackSlug] = useState<string>(() => units[0]?.slug ?? '');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastState, setToastState] = useState<{ id: number; message: string } | null>(null);
  const toastSeqRef = useRef(0);
  const [signingOut, setSigningOut] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncingRef = useRef(false);
  const initialUnitKpisRef = useRef(initialUnitKpis);
  const kpiSeqByUnitRef = useRef<Record<string, number>>({});
  const [syncedOverride, setSyncedOverride] = useState<{
    forInitialSyncedAt: string | null;
    forInitialCounts: Record<string, number>;
    syncedAt: string;
    studentCounts: Record<string, number>;
  } | null>(null);
  const [kpiOverrides, setKpiOverrides] = useState<{
    forInitialKpis: Record<string, UnitKpis>;
    byUnitId: Record<string, UnitKpis>;
  } | null>(null);
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
  const [unmatchedCount, setUnmatchedCount] = useState(0);
  const [invalidRowCount, setInvalidRowCount] = useState(0);

  const currentQueryString = searchParams ? searchParams.toString() : '';
  const urlFilters = useMemo(
    () =>
      currentQueryString
        ? parseStudentFilterParams(new URLSearchParams(currentQueryString))
        : DEFAULT_STUDENT_FILTERS,
    [currentQueryString]
  );
  const [prevQueryString, setPrevQueryString] = useState(currentQueryString);
  const [filterOverride, setFilterOverride] = useState<{
    forQueryString: string;
    filters: StudentFilters;
  } | null>(null);

  if (prevQueryString !== currentQueryString) {
    setPrevQueryString(currentQueryString);
    setFilterOverride(null);
  }

  const hasActiveFilterOverride =
    filterOverride !== null && filterOverride.forQueryString === currentQueryString;
  const studentFilters = hasActiveFilterOverride ? filterOverride.filters : urlFilters;

  const hasActiveOverride =
    syncedOverride !== null &&
    syncedOverride.forInitialSyncedAt === initialSyncedAt &&
    syncedOverride.forInitialCounts === initialStudentCounts;
  const lastSyncedAt = hasActiveOverride ? syncedOverride.syncedAt : initialSyncedAt;
  const studentCounts = hasActiveOverride ? syncedOverride.studentCounts : initialStudentCounts;

  useEffect(() => {
    initialUnitKpisRef.current = initialUnitKpis;
  }, [initialUnitKpis]);

  useEffect(() => {
    if (!toastState) return;
    const timer = window.setTimeout(() => setToastState(null), 2500);
    return () => window.clearTimeout(timer);
  }, [toastState]);

  const effectiveSlug =
    storedSlug && units.some((unit) => unit.slug === storedSlug) ? storedSlug : fallbackSlug;
  const activeUnit = units.find((unit) => unit.slug === effectiveSlug) ?? units[0] ?? null;
  const activeUnitStudentCount = activeUnit ? (studentCounts[activeUnit.id] ?? 0) : 0;
  const activeKpiOverrides =
    kpiOverrides !== null && kpiOverrides.forInitialKpis === initialUnitKpis
      ? kpiOverrides.byUnitId
      : null;
  const activeUnitKpis: UnitKpis = activeUnit
    ? (activeKpiOverrides?.[activeUnit.id] ??
        initialUnitKpis[activeUnit.id] ?? {
          schoolUnitId: activeUnit.id,
          freeLockersCount: activeUnit.totalLockers,
          paidUnallocatedCount: 0,
          pendingPaymentCount: 0,
        })
    : ZERO_UNIT_KPIS;

  const updateUnitKpis = useCallback((unitKpis: UnitKpis, version?: number) => {
    const unitId = unitKpis.schoolUnitId;
    const lastVersion = kpiSeqByUnitRef.current[unitId] ?? 0;
    if (version !== undefined && version < lastVersion) {
      return;
    }
    kpiSeqByUnitRef.current[unitId] = version ?? lastVersion + 1;

    const currentInitialKpis = initialUnitKpisRef.current;
    setKpiOverrides((prev) => {
      const base =
        prev !== null && prev.forInitialKpis === currentInitialKpis ? prev.byUnitId : {};
      return {
        forInitialKpis: currentInitialKpis,
        byUnitId: {
          ...base,
          [unitId]: unitKpis,
        },
      };
    });
  }, []);

  const openUnitSelector = useCallback(() => {
    setSheetOpen(true);
  }, []);

  const closeUnitSelector = useCallback(() => {
    setSheetOpen(false);
  }, []);

  const setStudentFilters = useCallback(
    (nextFilters: StudentFilters) => {
      setFilterOverride({
        forQueryString: currentQueryString,
        filters: nextFilters,
      });
      if (pathname === '/alunos') {
        syncAlunosUrlQuery(nextFilters);
      }
    },
    [currentQueryString, pathname]
  );

  const resetStudentFilters = useCallback(() => {
    setFilterOverride({
      forQueryString: currentQueryString,
      filters: DEFAULT_STUDENT_FILTERS,
    });
    if (pathname === '/alunos') {
      syncAlunosUrlQuery(DEFAULT_STUDENT_FILTERS);
    }
  }, [currentQueryString, pathname]);

  const applyKpiFilter = useCallback(
    (preset: KpiQuickFilter) => {
      const nextFilters: StudentFilters =
        preset === 'priority'
          ? { payment: 'paid', allocation: 'unallocated', search: '' }
          : { payment: 'pending', allocation: 'all', search: '' };

      setFilterOverride({
        forQueryString: currentQueryString,
        filters: nextFilters,
      });

      if (pathname === '/alunos') {
        syncAlunosUrlQuery(nextFilters);
      } else {
        const query = buildStudentsQueryString(nextFilters);
        router.push?.(query ? `/alunos?${query}` : '/alunos');
      }
    },
    [currentQueryString, pathname, router]
  );

  const activeQuickFilter: KpiQuickFilter | null =
    pathname === '/alunos' && studentFilters.search.trim() === ''
      ? studentFilters.payment === 'paid' && studentFilters.allocation === 'unallocated'
        ? 'priority'
        : studentFilters.payment === 'pending' && studentFilters.allocation === 'all'
          ? 'pending'
          : null
      : null;

  const showToast = useCallback((message: string) => {
    toastSeqRef.current += 1;
    setToastState({ id: toastSeqRef.current, message });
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

  const triggerSync = useCallback(async () => {
    if (!isOnline || syncingRef.current || !onSync) {
      return;
    }

    syncingRef.current = true;
    setIsSyncing(true);
    setSyncErrorMessage(null);

    try {
      const result = await onSync();

      if (result.ok) {
        setSyncedOverride({
          forInitialSyncedAt: initialSyncedAt,
          forInitialCounts: initialStudentCounts,
          syncedAt: result.data.syncedAt,
          studentCounts: result.data.activeUnitCounts,
        });
        setUnmatchedCount(result.data.unmatchedCount);
        setInvalidRowCount(result.data.invalidRowCount);
        setSyncErrorMessage(null);
        showToast(`Planilha atualizada às ${formatTimeSp(result.data.syncedAt)}`);
        router.refresh?.();
      } else if (result.code === 'UNAUTHORIZED') {
        await clearOfflineCaches();
        router.replace('/login?reason=expired');
      } else {
        setSyncErrorMessage(result.message || DEFAULT_SYNC_ERROR_MESSAGE);
      }
    } catch {
      setSyncErrorMessage(DEFAULT_SYNC_ERROR_MESSAGE);
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [
    clearOfflineCaches,
    initialStudentCounts,
    initialSyncedAt,
    isOnline,
    onSync,
    router,
    showToast,
  ]);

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
        activeUnitStudentCount,
        activeUnitKpis,
        lastSyncedAt,
        isSyncing,
        unitSheetOpen: sheetOpen,
        openUnitSelector,
        closeUnitSelector,
        showToast,
        updateUnitKpis,
        triggerSync,
        isOnline,
        studentFilters,
        setStudentFilters,
        applyKpiFilter,
        resetStudentFilters,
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
                <span
                  aria-hidden="true"
                  className="shrink-0 text-[15px] font-bold text-[var(--ink-secondary)]"
                >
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
              onClick={triggerSync}
              disabled={!isOnline || isSyncing}
              aria-disabled={!isOnline || isSyncing}
              aria-busy={isSyncing}
              className="min-h-[48px] shrink-0 rounded-[8px] border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3.5 text-[14px] font-bold text-[var(--brand-primary)] transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSyncing ? 'Sincronizando...' : '↻ Sincronizar'}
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

          {/* Faixa de valor anual de referência e horário de atualização (AD-4, E01-REQ-10) */}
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
                  {lastSyncedAt
                    ? `Atualizado ${formatTimeSp(lastSyncedAt)} · ${activeUnit.totalLockers} escaninhos · ${sectorSummary}`
                    : `${activeUnit.totalLockers} escaninhos · ${sectorSummary}`}
                </span>
              </div>
            </div>
          ) : null}

          {/* Faixa Vermelha de Erro de Sincronização (E01-REQ-14) */}
          {syncErrorMessage ? (
            <div
              role="alert"
              aria-live="assertive"
              className="border-t border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-ink)]"
            >
              <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 px-[14px] py-2.5">
                <span className="text-[13px] font-semibold">{syncErrorMessage}</span>
                <button
                  type="button"
                  onClick={triggerSync}
                  disabled={!isOnline || isSyncing}
                  aria-disabled={!isOnline || isSyncing}
                  className="min-h-[48px] shrink-0 rounded-[8px] bg-[var(--danger-ink)] px-3.5 text-[13px] font-bold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          ) : null}

          {/* Faixa Âmbar de Divergência Parcial / Linhas Incompletas (E01-REQ-13) */}
          {!syncErrorMessage && (unmatchedCount > 0 || invalidRowCount > 0) ? (
            <div
              role="status"
              aria-live="polite"
              className="border-t border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] text-[var(--locker-maintenance-ink)]"
            >
              <div className="mx-auto w-full max-w-[1040px] space-y-1 px-[14px] py-2.5 text-[13px] font-semibold">
                {unmatchedCount > 0 ? <p>{formatUnmatchedBannerMessage(unmatchedCount)}</p> : null}
                {invalidRowCount > 0 ? (
                  <p>{formatInvalidRowBannerMessage(invalidRowCount)}</p>
                ) : null}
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

        {/* Mini-Dashboard Global Clicável (E02-REQ-01) */}
        {activeUnit ? (
          <MiniDashboard
            kpis={activeUnitKpis}
            activeQuickFilter={activeQuickFilter}
            onSelectPriority={() => applyKpiFilter('priority')}
            onSelectPending={() => applyKpiFilter('pending')}
          />
        ) : null}

        {/* Conteúdo Principal */}
        <main className="mx-auto w-full max-w-[1040px] flex-1 px-[14px] pb-24 pt-2.5 md:pb-8">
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
        {toastState ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-[440px] rounded-[12px] bg-[#111318] px-4 py-3 text-center text-[14px] font-bold text-white shadow-lg md:bottom-6"
          >
            {toastState.message}
          </div>
        ) : null}
      </div>
    </AppShellContext.Provider>
  );
}
