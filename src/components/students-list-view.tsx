'use client';

import { useMemo } from 'react';
import { formatDateTimeSp } from '@/lib/format';
import {
  filterStudents,
  hasActiveStudentFilters,
  type AllocationFilter,
  type PaymentFilter,
  type StudentFilters,
} from '@/modules/students/filters';
import type { StudentListItem } from '@/modules/students/queries';
import { useAppShell } from './app-shell';
import { StudentCard } from './student-card';

export interface StudentsListViewProps {
  initialStudents: StudentListItem[];
  initialFilters?: StudentFilters;
}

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

export function StudentsListView({ initialStudents }: StudentsListViewProps) {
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
  } = useAppShell();

  const effectiveFilters = studentFilters;

  const unitStudents = useMemo(() => {
    if (!activeUnit) {
      return [];
    }
    return initialStudents.filter((student) => student.schoolUnitId === activeUnit.id);
  }, [activeUnit, initialStudents]);

  const filteredStudents = useMemo(
    () => filterStudents(unitStudents, effectiveFilters),
    [effectiveFilters, unitStudents]
  );

  const hasFilters = hasActiveStudentFilters(effectiveFilters);

  const handlePaymentChange = (payment: PaymentFilter) => {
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

  return (
    <section aria-labelledby="alunos-heading" className="space-y-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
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
        </div>
        {activeUnit ? (
          <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeUnit.institutionName} · {activeUnit.unitName}
          </span>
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
                      onClick={() => handlePaymentChange(option.value)}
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
                <StudentCard key={student.id} student={student} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
