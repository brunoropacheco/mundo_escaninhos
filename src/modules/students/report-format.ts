const DEFAULT_REPORT_CYCLE_YEAR = 2027;

export interface SchoolReportRow {
  fullName: string;
  grade: string;
  shift: string;
  lockerNumber: number;
}

export interface SchoolReportSourceStudent {
  fullName: string;
  grade: string;
  shift: string;
  allocatedLockerNumber: number | null;
}

export interface SchoolReportUnitInfo {
  id: string;
  slug: string;
  institutionName: string;
  unitName: string;
}

export interface UnitCoverageMetrics {
  allocatedCount: number;
  paidCount: number;
  coveragePct: number;
}

export interface UnitSchoolReportData {
  cycleYear: number;
  unit: SchoolReportUnitInfo;
  rows: SchoolReportRow[];
  plainText: string;
  csvContent: string;
  filename: string;
  coverage: UnitCoverageMetrics;
}

const CSV_FORMULA_PREFIX_PATTERN = /^(?:[\t\r\n]|[ \t]*[=+\-@])/;
const CSV_NEEDS_QUOTING_PATTERN = /[;"\r\n]/;

function sanitizePlainTextField(value: string): string {
  return value
    .replace(/[\r\n]+/g, ' ')
    .replace(/\|/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeCsvCell(raw: string | number): string {
  let value = String(raw);
  if (CSV_FORMULA_PREFIX_PATTERN.test(value)) {
    value = `'${value}`;
  }
  if (CSV_NEEDS_QUOTING_PATTERN.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Filtra apenas alunos com escaninho alocado e ordena alfabeticamente (pt-BR), desempatando pelo nº do escaninho.
 */
export function buildSchoolReportRows(
  students: readonly SchoolReportSourceStudent[]
): SchoolReportRow[] {
  const rows: SchoolReportRow[] = [];

  for (const student of students) {
    if (typeof student.allocatedLockerNumber === 'number') {
      rows.push({
        fullName: student.fullName,
        grade: student.grade,
        shift: student.shift,
        lockerNumber: student.allocatedLockerNumber,
      });
    }
  }

  rows.sort((a, b) => {
    const nameDiff = a.fullName.localeCompare(b.fullName, 'pt-BR', { sensitivity: 'base' });
    if (nameDiff !== 0) {
      return nameDiff;
    }
    return a.lockerNumber - b.lockerNumber;
  });

  return rows;
}

/**
 * Calcula cobertura operacional da unidade (`allocatedCount / paidCount`) para acompanhamento de OKR-1.
 */
export function computeUnitCoverage(
  allocatedCount: number,
  paidCount: number
): UnitCoverageMetrics {
  const safeAllocated = Math.max(0, Math.trunc(allocatedCount));
  const safePaid = Math.max(0, Math.trunc(paidCount));
  const rawPct = safePaid === 0 ? 0 : Math.round((safeAllocated / safePaid) * 100);
  const coveragePct = Math.min(100, Math.max(0, rawPct));

  return {
    allocatedCount: safeAllocated,
    paidCount: safePaid,
    coveragePct,
  };
}

/**
 * Formata a Lista Escolar em texto legível para cópia/WhatsApp/e-mail da secretaria.
 */
export function formatSchoolReportPlainText(
  unit: Pick<SchoolReportUnitInfo, 'institutionName' | 'unitName'>,
  rows: readonly SchoolReportRow[],
  cycleYear: number = DEFAULT_REPORT_CYCLE_YEAR
): string {
  if (rows.length === 0) {
    return '';
  }

  const header = `${sanitizePlainTextField(unit.institutionName)} — ${sanitizePlainTextField(unit.unitName)} (${cycleYear})`;
  const columns = 'Nome | Série | Turno | Nº do Escaninho';
  const body = rows.map(
    (row) =>
      `${sanitizePlainTextField(row.fullName)} | ${sanitizePlainTextField(row.grade)} | ${sanitizePlainTextField(row.shift)} | ${row.lockerNumber}`
  );

  return [header, columns, ...body].join('\n');
}

/**
 * Formata a Lista Escolar em CSV compatível com Excel `pt-BR`:
 * - BOM UTF-8 (`\uFEFF`)
 * - Separador `;`
 * - Quebra de linha `\r\n`
 * - Escape de aspas (`""`)
 * - Proteção anti-fórmula (`'` em valores iniciados por `=`, `+`, `-`, `@`, `\t` ou `\r`).
 */
export function formatSchoolReportCsv(rows: readonly SchoolReportRow[]): string {
  const header = ['Nome', 'Série', 'Turno', 'Nº do Escaninho'].map(sanitizeCsvCell).join(';');
  const lines = rows.map((row) =>
    [row.fullName, row.grade, row.shift, row.lockerNumber].map(sanitizeCsvCell).join(';')
  );
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
}

/**
 * Gera nome de arquivo seguro para download CSV da Lista Escolar.
 */
export function buildSchoolReportFilename(
  unitSlug: string,
  cycleYear: number = DEFAULT_REPORT_CYCLE_YEAR
): string {
  const sanitized = unitSlug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  const slugPart = sanitized || 'unidade';
  return `lista-escaninhos-${slugPart}-${cycleYear}.csv`;
}
