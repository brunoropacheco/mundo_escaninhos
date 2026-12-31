'use client';

import Link from 'next/link';
import type { UnitKpis } from '@/modules/students/queries';

export interface MiniDashboardProps {
  kpis: UnitKpis;
  activeQuickFilter?: 'priority' | 'pending' | null;
  onSelectPriority: () => void;
  onSelectPending: () => void;
}

export function MiniDashboard({
  kpis,
  activeQuickFilter = null,
  onSelectPriority,
  onSelectPending,
}: MiniDashboardProps) {
  return (
    <section
      aria-label="Indicadores da unidade"
      className="mx-auto w-full max-w-[1040px] px-[14px] pb-1.5 pt-2.5"
    >
      <div className="grid grid-cols-3 gap-2">
        <Link
          href="/mapa"
          className="flex min-h-[70px] flex-col items-center justify-center rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 py-2.5 text-center transition-colors hover:bg-[var(--surface-base)]"
        >
          <strong className="text-[22px] font-extrabold leading-[1.1] text-[var(--ink-primary)]">
            {kpis.freeLockersCount}
          </strong>
          <span className="mt-1 text-[12px] font-semibold leading-[1.15] text-[var(--ink-secondary)]">
            Escaninhos livres
          </span>
        </Link>

        <button
          type="button"
          onClick={onSelectPriority}
          aria-pressed={activeQuickFilter === 'priority'}
          className="flex min-h-[70px] flex-col items-center justify-center rounded-[12px] border-2 border-[var(--brand-primary)] bg-[var(--brand-soft)] px-2 py-2.5 text-center transition-colors hover:border-[var(--brand-hover)]"
        >
          <strong className="text-[22px] font-extrabold leading-[1.1] text-[var(--brand-primary)]">
            {kpis.paidUnallocatedCount}
          </strong>
          <span className="mt-1 text-[12px] font-semibold leading-[1.15] text-[var(--ink-secondary)]">
            Pagos sem armário
          </span>
        </button>

        <button
          type="button"
          onClick={onSelectPending}
          aria-pressed={activeQuickFilter === 'pending'}
          className="flex min-h-[70px] flex-col items-center justify-center rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 py-2.5 text-center transition-colors hover:bg-[var(--surface-base)]"
        >
          <strong className="text-[22px] font-extrabold leading-[1.1] text-[var(--ink-primary)]">
            {kpis.pendingPaymentCount}
          </strong>
          <span className="mt-1 text-[12px] font-semibold leading-[1.15] text-[var(--ink-secondary)]">
            Aguardando pagto
          </span>
        </button>
      </div>
    </section>
  );
}
