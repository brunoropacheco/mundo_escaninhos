'use client';

import { useAppShell } from '@/components/app-shell';

export default function SenhasPage() {
  const { activeUnit } = useAppShell();

  return (
    <section aria-labelledby="senhas-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1 id="senhas-heading" className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]">
          Senhas dos Cadeados
        </h1>
        {activeUnit ? (
          <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeUnit.unitName}
          </span>
        ) : null}
      </div>

      <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-5">
        <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
          Nenhuma senha cadastrada nesta etapa
        </h2>
        <p className="mt-1.5 text-[15px] text-[var(--ink-secondary)]">
          As senhas de 4 dígitos ficam vinculadas aos escaninhos físicos de{' '}
          <strong className="text-[var(--ink-primary)]">{activeUnit?.unitName ?? 'cada unidade'}</strong>{' '}
          e sobrevivem entre anos letivos. A tela de edição rápida será habilitada na etapa de
          Senhas.
        </p>

        {activeUnit && activeUnit.sectors.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {activeUnit.sectors.map((sector) => (
              <span
                key={sector.id}
                className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-base)] px-3.5 text-[13px] font-semibold text-[var(--ink-secondary)]"
              >
                {sector.name}: {sector.lockerNumberStart}–{sector.lockerNumberEnd}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
