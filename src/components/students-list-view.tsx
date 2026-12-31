'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaymentStatus } from '@/db/schema';
import { formatDateTimeSp } from '@/lib/format';
import {
  filterStudents,
  hasActiveStudentFilters,
  type AllocationFilter,
  type PaymentFilter,
  type StudentFilters,
} from '@/modules/students/filters';
import type {
  UpdateStudentPaymentInput,
  UpdateStudentPaymentResult,
} from '@/modules/students/payment';
import type { StudentListItem } from '@/modules/students/queries';
import type { SchoolReportCoverageActionResult } from '@app/(app)/actions';
import { useAppShell } from './app-shell';
import { useOffline } from './offline-provider';
import { SchoolReportSheet } from './school-report-sheet';
import { StudentCard } from './student-card';

export interface StudentsListViewProps {
  initialStudents: StudentListItem[];
  initialFilters?: StudentFilters;
  onUpdatePayment?: (
    input: UpdateStudentPaymentInput
  ) => Promise<UpdateStudentPaymentResult>;
  onOpenSchoolReport?: (input: {
    unitId: string;
  }) => Promise<SchoolReportCoverageActionResult>;
}

type ActiveLocalSheet =
  | null
  | { kind: 'report' }
  | { kind: 'b1'; studentName: string; lockerNumber: number }
  | {
      kind: 'whatsapp';
      studentName: string;
      guardianName: string;
      guardianUrl: string;
      studentUrl: string;
    };

const PAYMENT_OPTIONS: ReadonlyArray<{ value: PaymentFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Pendente' },
  { value: 'paid', label: 'Pago' },
];

const ALLOCATION_OPTIONS: ReadonlyArray<{ value: AllocationFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'unallocated', label: 'Sem armário' },
  { value: 'allocated', label: 'Alocado' },
];

const E04_PASSWORD_CARD_HOOK_TOAST = 'Cartão de Senha estará disponível na próxima etapa.';
const DEFAULT_PAYMENT_ERROR_MESSAGE =
  'Não foi possível salvar o pagamento. Tente novamente.';

export function StudentsListView({
  initialStudents,
  onUpdatePayment,
  onOpenSchoolReport,
}: StudentsListViewProps) {
  const router = useRouter();
  const { clearOfflineCaches } = useOffline();
  const {
    activeUnit,
    activeUnitStudentCount,
    lastSyncedAt,
    isSyncing,
    triggerSync,
    isOnline,
    studentFilters,
    setStudentFilters,
    resetStudentFilters,
    showToast,
    updateUnitKpis,
    unitSheetOpen,
    closeUnitSelector,
  } = useAppShell();

  const [paymentOverrideState, setPaymentOverrideState] = useState<{
    forInitialStudents: StudentListItem[];
    byId: Record<string, { paymentStatus: PaymentStatus; paidAt: string | null }>;
  } | null>(null);
  const [pendingStudentIds, setPendingStudentIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const pendingStudentIdsRef = useRef<Set<string>>(new Set());
  const initialStudentsRef = useRef(initialStudents);
  const paymentSeqRef = useRef(0);
  const [activeSheet, setActiveSheet] = useState<ActiveLocalSheet>(null);
  const [prevUnitSheetOpen, setPrevUnitSheetOpen] = useState(unitSheetOpen);
  const activeUnitId = activeUnit?.id ?? null;
  const [prevActiveUnitId, setPrevActiveUnitId] = useState<string | null>(activeUnitId);

  useEffect(() => {
    initialStudentsRef.current = initialStudents;
  }, [initialStudents]);

  if (prevUnitSheetOpen !== unitSheetOpen) {
    setPrevUnitSheetOpen(unitSheetOpen);
    if (unitSheetOpen) {
      setActiveSheet(null);
    }
  }

  if (prevActiveUnitId !== activeUnitId) {
    setPrevActiveUnitId(activeUnitId);
    setActiveSheet(null);
  }

  const visibleSheet = unitSheetOpen ? null : activeSheet;

  const openLocalSheet = useCallback(
    (nextSheet: ActiveLocalSheet) => {
      closeUnitSelector();
      setActiveSheet(nextSheet);
    },
    [closeUnitSelector]
  );

  const closeLocalSheet = useCallback(() => {
    setActiveSheet(null);
  }, []);

  useEffect(() => {
    if (!visibleSheet || visibleSheet.kind === 'report') {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setActiveSheet(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visibleSheet]);

  const effectiveFilters = studentFilters;

  const effectiveStudents = useMemo(() => {
    const activeOverrides =
      paymentOverrideState !== null &&
      paymentOverrideState.forInitialStudents === initialStudents
        ? paymentOverrideState.byId
        : null;

    if (!activeOverrides) {
      return initialStudents;
    }

    return initialStudents.map((student) => {
      const override = activeOverrides[student.id];
      if (!override) {
        return student;
      }
      return {
        ...student,
        paymentStatus: override.paymentStatus,
        paidAt: override.paidAt,
      };
    });
  }, [initialStudents, paymentOverrideState]);

  const unitStudents = useMemo(() => {
    if (!activeUnit) {
      return [];
    }
    return effectiveStudents.filter((student) => student.schoolUnitId === activeUnit.id);
  }, [activeUnit, effectiveStudents]);

  const filteredStudents = useMemo(
    () => filterStudents(unitStudents, effectiveFilters),
    [effectiveFilters, unitStudents]
  );

  const hasFilters = hasActiveStudentFilters(effectiveFilters);

  const handlePaymentFilterChange = (payment: PaymentFilter) => {
    setStudentFilters({
      ...effectiveFilters,
      payment,
    });
  };

  const handleAllocationChange = (allocation: AllocationFilter) => {
    setStudentFilters({
      ...effectiveFilters,
      allocation,
    });
  };

  const handleSearchChange = (search: string) => {
    setStudentFilters({
      ...effectiveFilters,
      search,
    });
  };

  const handleUnauthorized = useCallback(async () => {
    await clearOfflineCaches();
    router.replace('/login?reason=expired');
  }, [clearOfflineCaches, router]);

  const handleOpenReport = useCallback(() => {
    if (!activeUnit) {
      return;
    }
    openLocalSheet({ kind: 'report' });

    if (!isOnline || !onOpenSchoolReport) {
      return;
    }

    void onOpenSchoolReport({ unitId: activeUnit.id })
      .then((result) => {
        if (!result.ok && result.code === 'UNAUTHORIZED') {
          setActiveSheet(null);
          void handleUnauthorized();
        }
      })
      .catch(() => {
        // Relatório continua utilizável localmente; falha de log não bloqueia a gerente
      });
  }, [activeUnit, handleUnauthorized, isOnline, onOpenSchoolReport, openLocalSheet]);

  const handleTogglePayment = useCallback(
    async (student: StudentListItem, targetStatus: PaymentStatus) => {
      if (!isOnline) {
        return;
      }

      if (targetStatus === 'pending' && student.allocatedLockerNumber !== null) {
        openLocalSheet({
          kind: 'b1',
          studentName: student.fullName,
          lockerNumber: student.allocatedLockerNumber,
        });
        return;
      }

      if (!onUpdatePayment || pendingStudentIdsRef.current.has(student.id)) {
        return;
      }

      pendingStudentIdsRef.current.add(student.id);
      setPendingStudentIds(new Set(pendingStudentIdsRef.current));
      paymentSeqRef.current += 1;
      const mutationVersion = paymentSeqRef.current;

      try {
        const result = await onUpdatePayment({
          studentId: student.id,
          paymentStatus: targetStatus,
        });

        if (result.ok) {
          const currentInitialStudents = initialStudentsRef.current;
          setPaymentOverrideState((prev) => {
            const base =
              prev !== null && prev.forInitialStudents === currentInitialStudents
                ? prev.byId
                : {};
            return {
              forInitialStudents: currentInitialStudents,
              byId: {
                ...base,
                [student.id]: {
                  paymentStatus: result.data.paymentStatus,
                  paidAt: result.data.paidAt,
                },
              },
            };
          });
          updateUnitKpis(result.data.unitKpis, mutationVersion);
          showToast(
            result.data.paymentStatus === 'paid'
              ? `Pagamento salvo para ${student.fullName}!`
              : `Pagamento marcado como pendente para ${student.fullName}.`
          );
          router.refresh?.();
        } else if (result.code === 'UNAUTHORIZED') {
          await handleUnauthorized();
        } else if (result.code === 'ALLOCATION_ACTIVE_B1') {
          openLocalSheet({
            kind: 'b1',
            studentName: student.fullName,
            lockerNumber: result.lockerNumber,
          });
          router.refresh?.();
        } else {
          showToast(result.message || DEFAULT_PAYMENT_ERROR_MESSAGE);
        }
      } catch {
        showToast(DEFAULT_PAYMENT_ERROR_MESSAGE);
      } finally {
        pendingStudentIdsRef.current.delete(student.id);
        setPendingStudentIds(new Set(pendingStudentIdsRef.current));
      }
    },
    [
      handleUnauthorized,
      isOnline,
      onUpdatePayment,
      openLocalSheet,
      router,
      showToast,
      updateUnitKpis,
    ]
  );

  const renderWhatsappAction = (student: StudentListItem) => {
    const { whatsapp } = student;

    if (!whatsapp.primaryUrl) {
      return (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="min-h-[48px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          WhatsApp
        </button>
      );
    }

    if (whatsapp.hasDistinctStudent && whatsapp.guardianUrl && whatsapp.studentUrl) {
      const guardianUrl = whatsapp.guardianUrl;
      const studentUrl = whatsapp.studentUrl;
      return (
        <button
          type="button"
          onClick={() =>
            openLocalSheet({
              kind: 'whatsapp',
              studentName: student.fullName,
              guardianName: student.guardianName,
              guardianUrl,
              studentUrl,
            })
          }
          className="min-h-[48px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
        >
          WhatsApp
        </button>
      );
    }

    return (
      <a
        href={whatsapp.primaryUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[48px] items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
      >
        WhatsApp
      </a>
    );
  };

  const renderStudentActions = (student: StudentListItem) => {
    const isAllocated = student.allocatedLockerNumber !== null;
    const isPaid = student.paymentStatus === 'paid';
    const isBusy = pendingStudentIds.has(student.id);

    if (!isPaid) {
      return (
        <>
          <button
            type="button"
            onClick={() => void handleTogglePayment(student, 'paid')}
            disabled={!isOnline || isBusy}
            aria-disabled={!isOnline || isBusy}
            aria-busy={isBusy}
            className="min-h-[48px] flex-1 rounded-[8px] bg-[var(--brand-primary)] px-4 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? 'Salvando...' : 'Marcar como Pago'}
          </button>
          {renderWhatsappAction(student)}
        </>
      );
    }

    if (isPaid && !isAllocated) {
      return (
        <>
          <Link
            href={`/mapa?aluno=${encodeURIComponent(student.id)}`}
            className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-[8px] bg-[var(--brand-primary)] px-4 text-center text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)]"
          >
            Associar escaninho
          </Link>
          <button
            type="button"
            onClick={() => void handleTogglePayment(student, 'pending')}
            disabled={!isOnline || isBusy}
            aria-disabled={!isOnline || isBusy}
            aria-busy={isBusy}
            className="min-h-[48px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy ? 'Salvando...' : 'Desmarcar Pago'}
          </button>
          {renderWhatsappAction(student)}
        </>
      );
    }

    return (
      <>
        <button
          type="button"
          onClick={() => showToast(E04_PASSWORD_CARD_HOOK_TOAST)}
          className="min-h-[48px] flex-1 rounded-[8px] bg-[var(--brand-primary)] px-4 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)]"
        >
          Cartão de Senha
        </button>
        <button
          type="button"
          onClick={() => void handleTogglePayment(student, 'pending')}
          disabled={!isOnline || isBusy}
          aria-disabled={!isOnline || isBusy}
          aria-busy={isBusy}
          className="min-h-[48px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Desmarcar Pago
        </button>
        {renderWhatsappAction(student)}
      </>
    );
  };

  return (
    <section aria-labelledby="alunos-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h1
            id="alunos-heading"
            className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]"
          >
            Alunos
          </h1>
          {unitStudents.length > 0 ? (
            <span className="text-[13px] font-semibold text-[var(--ink-secondary)]">
              {filteredStudents.length === unitStudents.length
                ? `${unitStudents.length} ${unitStudents.length === 1 ? 'aluno' : 'alunos'}`
                : `${filteredStudents.length} de ${unitStudents.length}`}
            </span>
          ) : null}
          {activeUnit ? (
            <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
              {activeUnit.institutionName} · {activeUnit.unitName}
            </span>
          ) : null}
        </div>

        {activeUnit ? (
          <button
            type="button"
            onClick={handleOpenReport}
            className="min-h-[48px] shrink-0 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
          >
            Lista p/ escola
          </button>
        ) : null}
      </div>

      {unitStudents.length === 0 ? (
        activeUnitStudentCount > 0 ? (
          <div className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-5 py-6 text-center">
            <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
              {activeUnitStudentCount === 1
                ? '1 aluno sincronizado nesta unidade'
                : `${activeUnitStudentCount} alunos sincronizados nesta unidade`}
            </h2>
            <p className="mx-auto mt-2 max-w-[480px] text-[15px] text-[var(--ink-secondary)]">
              {lastSyncedAt
                ? `Última atualização em ${formatDateTimeSp(lastSyncedAt)} (horário de Brasília). `
                : ''}
              Os cadastros de 2027 desta unidade já estão salvos com segurança no banco operacional.
            </p>
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={triggerSync}
                disabled={!isOnline || !activeUnit || isSyncing}
                aria-disabled={!isOnline || !activeUnit || isSyncing}
                aria-busy={isSyncing}
                className="min-h-[48px] rounded-[8px] bg-[var(--brand-primary)] px-6 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSyncing ? 'Sincronizando...' : 'Sincronizar agora'}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] px-5 py-8 text-center">
            <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
              Nenhum aluno sincronizado nesta unidade
            </h2>
            <p className="mx-auto mt-2 max-w-[460px] text-[15px] text-[var(--ink-secondary)]">
              Toque em &ldquo;Sincronizar agora&rdquo; para importar os cadastros de 2027 da
              planilha vinculada ao Google Forms.
            </p>
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={triggerSync}
                disabled={!isOnline || !activeUnit || isSyncing}
                aria-disabled={!isOnline || !activeUnit || isSyncing}
                aria-busy={isSyncing}
                className="min-h-[48px] rounded-[8px] bg-[var(--brand-primary)] px-6 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSyncing ? 'Sincronizando...' : 'Sincronizar agora'}
              </button>
            </div>
          </div>
        )
      ) : (
        <>
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="search"
                value={effectiveFilters.search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Buscar aluno pelo nome..."
                aria-label="Buscar aluno pelo nome"
                className="min-h-[48px] w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3 text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
              />
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetStudentFilters}
                  className="min-h-[48px] shrink-0 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-3.5 text-[14px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
                >
                  Limpar
                </button>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:gap-4">
              <div
                role="group"
                aria-label="Filtrar por pagamento"
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="mr-1 text-[13px] font-semibold text-[var(--ink-secondary)]">
                  Pagamento:
                </span>
                {PAYMENT_OPTIONS.map((option) => {
                  const isActive = effectiveFilters.payment === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handlePaymentFilterChange(option.value)}
                      aria-pressed={isActive}
                      className={`min-h-[48px] rounded-full border px-4 text-[13px] font-bold transition-colors ${
                        isActive
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--ink-on-brand)]'
                          : 'border-[var(--border-strong)] bg-[var(--surface-raised)] text-[var(--ink-secondary)] hover:bg-[var(--surface-base)]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="Filtrar por alocação"
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="mr-1 text-[13px] font-semibold text-[var(--ink-secondary)]">
                  Alocação:
                </span>
                {ALLOCATION_OPTIONS.map((option) => {
                  const isActive = effectiveFilters.allocation === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleAllocationChange(option.value)}
                      aria-pressed={isActive}
                      className={`min-h-[48px] rounded-full border px-4 text-[13px] font-bold transition-colors ${
                        isActive
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-[var(--ink-on-brand)]'
                          : 'border-[var(--border-strong)] bg-[var(--surface-raised)] text-[var(--ink-secondary)] hover:bg-[var(--surface-base)]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] px-5 py-8 text-center">
              <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
                Nenhum aluno encontrado para este filtro
              </h2>
              <p className="mx-auto mt-2 max-w-[460px] text-[15px] text-[var(--ink-secondary)]">
                Ajuste a busca ou limpe os filtros para ver todos os alunos desta unidade.
              </p>
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={resetStudentFilters}
                  className="min-h-[48px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-6 text-[15px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
                >
                  Limpar filtros
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredStudents.map((student) => (
                <StudentCard
                  key={student.id}
                  student={student}
                  actions={renderStudentActions(student)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {/* Sheet 1: Lista Escolar (máximo 1 sheet aberto por vez) */}
      {activeUnit ? (
        <SchoolReportSheet
          open={visibleSheet?.kind === 'report'}
          unit={activeUnit}
          students={unitStudents}
          onClose={closeLocalSheet}
          onNotify={showToast}
        />
      ) : null}

      {/* Sheet 2: Guarda B1 — Armário ainda ocupado */}
      {visibleSheet?.kind === 'b1' ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#111318]/55 md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="b1-guard-sheet-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeLocalSheet();
            }
          }}
        >
          <div className="w-full max-w-[460px] rounded-t-[16px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 pb-6 shadow-xl md:rounded-[16px]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                id="b1-guard-sheet-title"
                className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]"
              >
                Armário ainda ocupado
              </h2>
              <button
                type="button"
                onClick={closeLocalSheet}
                aria-label="Fechar aviso de armário ocupado"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] text-[18px] font-bold text-[var(--ink-primary)]"
              >
                ✕
              </button>
            </div>

            <p className="mb-4 text-[15px] leading-[1.45] text-[var(--ink-primary)]">
              Libere o armário {visibleSheet.lockerNumber} antes de remover o pagamento.
            </p>

            <div className="grid gap-2">
              <Link
                href={`/mapa?armario=${visibleSheet.lockerNumber}`}
                onClick={closeLocalSheet}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-[8px] bg-[var(--danger-ink)] px-4 text-[15px] font-bold text-white transition-opacity hover:opacity-90"
              >
                Liberar armário
              </Link>
              <button
                type="button"
                onClick={closeLocalSheet}
                className="min-h-[48px] w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-4 text-[15px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Sheet 3: Escolha de contato WhatsApp (Responsável vs. Aluno) */}
      {visibleSheet?.kind === 'whatsapp' ? (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-[#111318]/55 md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="whatsapp-choice-sheet-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeLocalSheet();
            }
          }}
        >
          <div className="w-full max-w-[460px] rounded-t-[16px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 pb-6 shadow-xl md:rounded-[16px]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h2
                  id="whatsapp-choice-sheet-title"
                  className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]"
                >
                  Abrir WhatsApp
                </h2>
                <p className="mt-0.5 truncate text-[13px] font-medium text-[var(--ink-secondary)]">
                  {visibleSheet.studentName}
                </p>
              </div>
              <button
                type="button"
                onClick={closeLocalSheet}
                aria-label="Fechar opções de WhatsApp"
                className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] text-[18px] font-bold text-[var(--ink-primary)]"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-2">
              <a
                href={visibleSheet.guardianUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeLocalSheet}
                className="flex min-h-[54px] w-full flex-col justify-center rounded-[8px] bg-[var(--brand-primary)] px-4 py-2.5 text-left text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)]"
              >
                <span className="text-[15px] font-bold">WhatsApp do Responsável</span>
                <span className="text-[13px] opacity-90">{visibleSheet.guardianName}</span>
              </a>
              <a
                href={visibleSheet.studentUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeLocalSheet}
                className="flex min-h-[54px] w-full flex-col justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-4 py-2.5 text-left text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)]"
              >
                <span className="text-[15px] font-bold">WhatsApp do Aluno</span>
                <span className="text-[13px] text-[var(--ink-secondary)]">
                  {visibleSheet.studentName}
                </span>
              </a>
              <button
                type="button"
                onClick={closeLocalSheet}
                className="min-h-[48px] w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-4 text-[14px] font-bold text-[var(--ink-primary)]"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
