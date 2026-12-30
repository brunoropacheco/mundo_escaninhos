'use client';

import { useEffect } from 'react';
import { formatPriceRefBrl } from '@/lib/format';
import type { ActiveSchoolUnit } from '@/modules/schools/queries';

interface UnitSelectorSheetProps {
  open: boolean;
  units: ActiveSchoolUnit[];
  activeUnitId: string;
  onSelect: (unit: ActiveSchoolUnit) => void;
  onClose: () => void;
}

export function groupUnitsByInstitution(
  units: ActiveSchoolUnit[]
): Array<{ institutionName: string; units: ActiveSchoolUnit[] }> {
  const groups = new Map<string, ActiveSchoolUnit[]>();

  for (const unit of units) {
    const existing = groups.get(unit.institutionName);
    if (existing) {
      existing.push(unit);
    } else {
      groups.set(unit.institutionName, [unit]);
    }
  }

  return Array.from(groups.entries()).map(([institutionName, list]) => ({
    institutionName,
    units: list,
  }));
}

export function UnitSelectorSheet({
  open,
  units,
  activeUnitId,
  onSelect,
  onClose,
}: UnitSelectorSheetProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const grouped = groupUnitsByInstitution(units);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-[#111318]/55 md:items-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[86vh] w-full max-w-[480px] overflow-y-auto rounded-t-[16px] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-4 pb-6 shadow-xl md:rounded-[16px]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="unit-sheet-title" className="text-[18px] font-bold leading-[1.3] text-[var(--ink-primary)]">
            Selecionar Unidade Escolar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar seletor de unidade"
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-base)] text-[18px] font-bold text-[var(--ink-primary)]"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4">
          {grouped.map((group) => (
            <section key={group.institutionName} aria-label={group.institutionName}>
              <h3 className="mb-2 text-[13px] font-bold uppercase tracking-[0.04em] text-[var(--ink-secondary)]">
                {group.institutionName}
              </h3>

              <div className="space-y-2">
                {group.units.map((unit) => {
                  const isActive = unit.id === activeUnitId;
                  const sectorLabel =
                    unit.sectorCount === 1 && unit.sectors[0]?.name === 'Setor Único'
                      ? 'Setor Único'
                      : unit.sectorCount === 1
                        ? '1 setor'
                        : `${unit.sectorCount} setores`;

                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => onSelect(unit)}
                      aria-pressed={isActive}
                      className={`flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-2 border-[var(--brand-primary)] bg-[var(--brand-soft)]'
                          : 'border border-[var(--border-strong)] bg-[var(--surface-raised)] hover:bg-[var(--surface-base)]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-bold text-[var(--ink-primary)]">
                          {unit.unitName}
                        </div>
                        <div className="text-[13px] font-medium text-[var(--ink-secondary)]">
                          {unit.totalLockers} escaninhos · {sectorLabel}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--surface-base)] px-2.5 py-1 text-[13px] font-semibold text-[var(--ink-secondary)]">
                        {formatPriceRefBrl(unit.referenceAnnualPriceCents)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
