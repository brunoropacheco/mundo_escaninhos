'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';
import type { StudentListItem } from '@/modules/students/queries';
import {
  buildSchoolReportFilename,
  buildSchoolReportRows,
  formatSchoolReportCsv,
  formatSchoolReportPlainText,
} from '@/modules/students/report-format';

export interface SchoolReportSheetProps {
  open: boolean;
  unit: ActiveSchoolUnit;
  students: readonly StudentListItem[];
  onClose: () => void;
  onNotify: (message: string) => void;
}

const CLIPBOARD_FALLBACK_WARNING =
  'Não foi possível copiar automaticamente. Use "Exportar CSV" ou selecione a lista acima.';

export function SchoolReportSheet({
  open,
  unit,
  students,
  onClose,
  onNotify,
}: SchoolReportSheetProps) {
  const [clipboardWarning, setClipboardWarning] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevUnitId, setPrevUnitId] = useState(unit.id);

  if (prevOpen !== open) {
    setPrevOpen(open);
    if (!open) {
      setClipboardWarning(null);
    }
  }

  if (prevUnitId !== unit.id) {
    setPrevUnitId(unit.id);
    setClipboardWarning(null);
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const cycleYear = students[0]?.cycleYear;
  const rows = useMemo(() => buildSchoolReportRows(students), [students]);
  const plainText = useMemo(
    () => formatSchoolReportPlainText(unit, rows, cycleYear),
    [cycleYear, rows, unit]
  );
  const csvContent = useMemo(() => formatSchoolReportCsv(rows), [rows]);
  const filename = useMemo(
    () => buildSchoolReportFilename(unit.slug, cycleYear),
    [cycleYear, unit.slug]
  );

  if (!open) {
    return null;
  }

  const handleCopy = async () => {
    if (rows.length === 0) {
      return;
    }
    setClipboardWarning(null);

    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard || typeof clipboard.writeText !== 'function') {
      setClipboardWarning(CLIPBOARD_FALLBACK_WARNING);
      return;
    }

    try {
      await clipboard.writeText(plainText);
      onNotify('Lista copiada!');
    } catch {
      setClipboardWarning(CLIPBOARD_FALLBACK_WARNING);
    }
  };

  const handleExportCsv = () => {
    if (rows.length === 0 || typeof document === 'undefined') {
      return;
    }

    let objectUrl: string | null = null;
    let link: HTMLAnchorElement | null = null;
    try {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      objectUrl = URL.createObjectURL(blob);
      link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      onNotify('Arquivo CSV exportado!');
    } catch {
      onNotify('Não foi possível exportar o arquivo CSV.');
    } finally {
      link?.remove();
      if (objectUrl) {
        const urlToRevoke = objectUrl;
        window.setTimeout(() => {
          URL.revokeObjectURL(urlToRevoke);
        }, 1000);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#111318]/55 md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-report-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[86vh] w-full max-w-[520px] overflow-y-auto rounded-t-[16px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 pb-6 shadow-xl md:rounded-[16px]">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2
              id="school-report-sheet-title"
              className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]"
            >
              Lista p/ escola
            </h2>
            <p className="mt-0.5 text-[13px] font-semibold text-[var(--ink-secondary)]">
              {unit.institutionName} — {unit.unitName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lista escolar"
            className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] text-[18px] font-bold text-[var(--ink-primary)]"
          >
            ✕
          </button>
        </div>

        <p className="mb-3 text-[13px] font-medium text-[var(--ink-secondary)]">
          Colunas: Nome · Série · Turno · Nº do Escaninho
        </p>

        {rows.length === 0 ? (
          <div className="mb-4 rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-base)] px-4 py-6 text-center">
            <p className="text-[15px] font-semibold text-[var(--ink-primary)]">
              Nenhum aluno alocado nesta unidade ainda
            </p>
            <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
              Assim que um aluno pago receber um escaninho, ele aparecerá nesta lista.
            </p>
          </div>
        ) : (
          <div className="mb-4 space-y-2">
            <p className="text-[13px] font-bold text-[var(--ink-primary)]">
              {rows.length === 1 ? '1 aluno alocado' : `${rows.length} alunos alocados`}
            </p>
            <ul
              aria-label="Alunos alocados na unidade"
              className="max-h-[40vh] divide-y divide-[var(--border-strong)] overflow-y-auto rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-base)]"
            >
              {rows.map((row) => (
                <li
                  key={`${row.fullName}-${row.lockerNumber}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-bold text-[var(--ink-primary)]">
                      {row.fullName}
                    </div>
                    <div className="text-[13px] font-medium text-[var(--ink-secondary)]">
                      {row.grade} · {row.shift}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--locker-occupied-border)] bg-[var(--locker-occupied-bg)] px-2.5 py-1 text-[13px] font-bold text-[var(--locker-occupied-ink)]">
                    Escaninho {row.lockerNumber}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {clipboardWarning ? (
          <div className="mb-3 space-y-2">
            <div
              role="alert"
              className="rounded-[8px] border border-[var(--locker-maintenance-border)] bg-[var(--locker-maintenance-bg)] px-3 py-2.5 text-[13px] font-semibold text-[var(--locker-maintenance-ink)]"
            >
              {clipboardWarning}
            </div>
            {plainText ? (
              <textarea
                readOnly
                value={plainText}
                aria-label="Texto da lista escolar para cópia manual"
                rows={Math.min(6, Math.max(3, rows.length + 2))}
                onFocus={(event) => event.currentTarget.select()}
                className="w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] p-2.5 font-mono text-[13px] text-[var(--ink-primary)]"
              />
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={rows.length === 0}
            aria-disabled={rows.length === 0}
            className="min-h-[48px] w-full rounded-[8px] bg-[var(--brand-primary)] px-4 text-[15px] font-bold text-[var(--ink-on-brand)] transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Copiar lista
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            aria-disabled={rows.length === 0}
            className="min-h-[48px] w-full rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-4 text-[15px] font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-base)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Exportar CSV
          </button>
        </div>
      </div>
    </div>
  );
}
