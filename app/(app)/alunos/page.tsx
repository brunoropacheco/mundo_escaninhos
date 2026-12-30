'use client';

import { useAppShell } from '@/components/app-shell';

export default function AlunosPage() {
  const { activeUnit, triggerSyncFeedback, isOnline } = useAppShell();

  return (
    <section aria-labelledby="alunos-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1 id="alunos-heading" className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]">
          Alunos
        </h1>
        {activeUnit ? (
          <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeUnit.institutionName} · {activeUnit.unitName}
          </span>
        ) : null}
      </div>

      <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] px-5 py-8 text-center">
        <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
          Nenhum aluno sincronizado nesta unidade
        </h2>
        <p className="mx-auto mt-2 max-w-[460px] text-[15px] text-[var(--ink-secondary)]">
          Toque em &ldquo;Sincronizar agora&rdquo; assim que a integração com a planilha de 2027
          for ativada para importar os cadastros desta unidade.
        </p>
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={triggerSyncFeedback}
            disabled={!isOnline || !activeUnit}
            aria-disabled={!isOnline || !activeUnit}
            className="min-h-[48px] rounded-[8px] bg-[var(--brand-primary)] px-6 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sincronizar agora
          </button>
        </div>
      </div>
    </section>
  );
}
