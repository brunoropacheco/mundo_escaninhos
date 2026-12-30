'use client';

import { useAppShell } from '@/components/app-shell';

export default function MapaPage() {
  const { activeUnit } = useAppShell();

  return (
    <section aria-labelledby="mapa-heading" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h1 id="mapa-heading" className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]">
          Mapa de Escaninhos
        </h1>
        {activeUnit ? (
          <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
            {activeUnit.totalLockers} escaninhos · {activeUnit.blockCount} blocos
          </span>
        ) : null}
      </div>

      <div className="rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-raised)] p-5">
        <h2 className="text-[16px] font-bold text-[var(--ink-primary)]">
          Estrutura física pronta para {activeUnit?.unitName ?? 'esta unidade'}
        </h2>
        <p className="mt-1.5 text-[15px] text-[var(--ink-secondary)]">
          Os setores e faixas contínuas de numeração já estão cadastrados no banco operacional. O
          mapa visual interativo e as alocações serão liberados na etapa do Mapa.
        </p>

        {activeUnit && activeUnit.sectors.length > 0 ? (
          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {activeUnit.sectors.map((sector) => (
              <li
                key={sector.id}
                className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-3.5 py-3"
              >
                <span className="text-[15px] font-bold text-[var(--ink-primary)]">
                  {sector.name}
                </span>
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  {sector.lockerNumberStart}–{sector.lockerNumberEnd} ({sector.totalLockers})
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
