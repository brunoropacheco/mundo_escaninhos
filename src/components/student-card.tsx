import type { ReactNode } from 'react';
import { formatPriceRefBrl } from '@/lib/format';
import type { StudentListItem } from '@/modules/students/queries';

export interface StudentCardProps {
  student: StudentListItem;
  actions?: ReactNode;
}

export function StudentCard({ student, actions }: StudentCardProps) {
  const isAllocated = student.allocatedLockerNumber !== null;
  const isPaid = student.paymentStatus === 'paid';

  const statusLabel = isAllocated
    ? `Armário ${student.allocatedLockerNumber}`
    : isPaid
      ? 'Pago'
      : 'Pendente';

  const statusClasses = isAllocated
    ? 'border-[var(--locker-occupied-border)] bg-[var(--locker-occupied-bg)] text-[var(--locker-occupied-ink)]'
    : isPaid
      ? 'border-[var(--locker-free-border)] bg-[var(--locker-free-bg)] text-[var(--locker-free-ink)]'
      : 'border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] text-[var(--locker-maintenance-ink)]';

  return (
    <article
      aria-label={`Aluno ${student.fullName}`}
      className="flex flex-col gap-2.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-bold leading-[1.35] text-[var(--ink-primary)]">
            {student.fullName}
          </h2>
          <p className="mt-0.5 text-[13px] font-medium leading-[1.35] text-[var(--ink-secondary)]">
            {student.grade} · {student.shift} · Resp.: {student.guardianName}
          </p>
        </div>

        <span
          className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[12px] font-bold ${statusClasses}`}
        >
          {statusLabel}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {student.possibleDuplicate ? (
          <span className="inline-flex items-center rounded-full border border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] px-2.5 py-0.5 text-[12px] font-bold text-[var(--locker-maintenance-ink)]">
            Possível duplicidade
          </span>
        ) : null}

        {student.desiredSectorName ? (
          <span className="inline-flex items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-2 py-1 text-[12px] font-semibold text-[var(--ink-primary)]">
            Setor Desejado: {student.desiredSectorName}
          </span>
        ) : null}

        <span className="inline-flex items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-base)] px-2 py-1 text-[12px] font-semibold text-[var(--ink-primary)]">
          Altura: {student.heightLabel}
        </span>

        {!isPaid ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-base)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--ink-secondary)]">
            Valor ref.:{' '}
            <strong className="font-bold text-[var(--ink-primary)]">
              {formatPriceRefBrl(student.referenceAnnualPriceCents)}
            </strong>
          </span>
        ) : null}
      </div>

      {actions ? <div className="flex flex-wrap gap-2 pt-1">{actions}</div> : null}
    </article>
  );
}
