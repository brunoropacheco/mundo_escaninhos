'use client';

import { useAppShell } from '@/components/app-shell';
import { formatDateTimeSp } from '@/lib/format';

export default function AlunosPage() {
  const {
    activeUnit,
    activeUnitStudentCount,
    lastSyncedAt,
    isSyncing,
    triggerSync,
    isOnline,
  } = useAppShell();

  const hasSyncedStudents = activeUnitStudentCount > 0;

  return (
    <section aria-labelledby="alunos-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1
          id="alunos-heading"
          className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]"
        >
          Alunos
        </h1>
        {activeUnit ? (
          <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeUnit.institutionName} · {activeUnit.unitName}
          </span>
        ) : null}
      </div>

      {hasSyncedStudents ? (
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
            Toque em &ldquo;Sincronizar agora&rdquo; para importar os cadastros de 2027 da planilha
            vinculada ao Google Forms.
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
      )}
    </section>
  );
}
