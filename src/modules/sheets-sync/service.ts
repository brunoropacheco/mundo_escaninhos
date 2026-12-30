import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import {
  GoogleSheetsClientError,
  readGoogleSheetRows,
  type ReadGoogleSheetResult,
} from '@/integrations/google-sheets/client';
import { createLogger, extractSafeErrorCode, logger } from '@/lib/logger';
import { DEFAULT_CYCLE_YEAR, getSyncedStudentsOverview } from '@/modules/schools/queries';
import { resolveDesiredSector, resolveSchoolUnitAlias } from './aliases';
import { parseHeaderRow, type HeaderColumnMap, type SheetColumnKey } from './headers';
import {
  buildSourceRowKey,
  cleanCellText,
  isBlankSheetRow,
  normalizeHeightLabel,
  normalizePhoneDigits,
  parseFormTimestampSp,
  parseTermsAccepted,
  resolveGuardianWhatsapp,
  resolveStudentWhatsapp,
} from './normalizers';

export type SyncDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

export const SYNC_FAILURE_USER_MESSAGE =
  'Não foi possível atualizar a planilha. Dados anteriores preservados.';

const parsedStudentRowSchema = z.object({
  cycleYear: z.number().int().min(2026),
  schoolUnitId: z.string().uuid(),
  desiredSectorId: z.string().uuid().nullable(),
  sourceRowKey: z.string().min(1),
  submittedAt: z.date().nullable(),
  rawInstitutionName: z.string().nullable(),
  rawUnitName: z.string().nullable(),
  desiredSectorName: z.string().nullable(),
  fullName: z.string().min(1),
  heightLabel: z.string().min(1),
  grade: z.string().min(1),
  shift: z.string().min(1),
  guardianName: z.string().min(1),
  guardianPhone: z.string().regex(/^\d{11,}$/),
  guardianWhatsappOption: z.string().nullable(),
  guardianWhatsappOther: z.string().nullable(),
  guardianWhatsapp: z.string().nullable(),
  studentWhatsappOption: z.string().nullable(),
  studentWhatsappNumber: z.string().nullable(),
  studentWhatsapp: z.string().nullable(),
  paymentMethod: z.string().min(1),
  termsAccepted: z.boolean(),
});

export type ParsedStudentRow = z.infer<typeof parsedStudentRowSchema>;

export type ParseSheetRowOutcome =
  | { status: 'blank' }
  | { status: 'unmatched_unit' }
  | { status: 'invalid_row' }
  | { status: 'valid'; record: ParsedStudentRow };

export interface SyncSheetsSummary {
  cycleYear: number;
  syncedAt: string;
  totalRowsRead: number;
  importedCount: number;
  insertedCount: number;
  updatedCount: number;
  unmatchedCount: number;
  invalidRowCount: number;
  activeUnitCounts: Record<string, number>;
}

export type SyncSheetsResult =
  | {
      ok: true;
      data: SyncSheetsSummary;
    }
  | {
      ok: false;
      code: string;
      message: string;
    };

export interface SyncStudentsOptions {
  cycleYear?: number;
  db?: SyncDatabase;
  readSheet?: () => Promise<ReadGoogleSheetResult>;
  now?: () => Date;
  log?: ReturnType<typeof createLogger>;
}

function getCell(
  row: readonly string[],
  columnIndex: HeaderColumnMap,
  key: SheetColumnKey
): string {
  const index = columnIndex[key];
  return index >= 0 && index < row.length ? row[index] ?? '' : '';
}

/**
 * Converte uma linha da planilha 2027 em registro validado para `students`,
 * sem expor PII nos motivos de rejeição.
 */
export function parseStudentSheetRow(input: {
  row: readonly string[];
  sheetRowNumber: number;
  columnIndex: HeaderColumnMap;
  unitBySlug: ReadonlyMap<string, Pick<schema.SchoolUnitRow, 'id' | 'slug'>>;
  sectorsByUnitId: ReadonlyMap<string, readonly Pick<schema.SectorRow, 'id' | 'name'>[]>;
  cycleYear: number;
}): ParseSheetRowOutcome {
  const { row, sheetRowNumber, columnIndex, unitBySlug, sectorsByUnitId, cycleYear } = input;

  if (isBlankSheetRow(row)) {
    return { status: 'blank' };
  }

  const rawInstitution = cleanCellText(getCell(row, columnIndex, 'institution'));
  const rawUnitBatista = cleanCellText(getCell(row, columnIndex, 'unitBatista'));
  const rawUnitSesi = cleanCellText(getCell(row, columnIndex, 'unitSesi'));

  const unitAlias = resolveSchoolUnitAlias({
    rawInstitution,
    rawUnitBatista,
    rawUnitSesi,
  });

  if (!unitAlias) {
    return { status: 'unmatched_unit' };
  }

  const unit = unitBySlug.get(unitAlias.schoolUnitSlug);
  if (!unit) {
    return { status: 'unmatched_unit' };
  }

  const rawSectorText = unitAlias.sectorColumnKey
    ? cleanCellText(getCell(row, columnIndex, unitAlias.sectorColumnKey))
    : '';
  const unitSectors = sectorsByUnitId.get(unit.id) ?? [];
  const { desiredSectorId, desiredSectorName } = resolveDesiredSector(rawSectorText, unitSectors);

  const timestampCell = getCell(row, columnIndex, 'timestamp');
  const submittedAt = parseFormTimestampSp(timestampCell);
  const sourceRowKey = buildSourceRowKey(cycleYear, timestampCell, sheetRowNumber);

  const guardianPhoneRaw = getCell(row, columnIndex, 'guardianPhone');
  const guardianPhoneDigits = normalizePhoneDigits(guardianPhoneRaw);

  const guardianWhatsappOption = cleanCellText(
    getCell(row, columnIndex, 'guardianWhatsappOption')
  );
  const guardianWhatsappOtherRaw = cleanCellText(
    getCell(row, columnIndex, 'guardianWhatsappOther')
  );
  const guardianWhatsappOtherNormalized =
    normalizePhoneDigits(guardianWhatsappOtherRaw) ?? (guardianWhatsappOtherRaw || null);
  const guardianWhatsapp = resolveGuardianWhatsapp(
    guardianPhoneDigits,
    guardianWhatsappOption,
    guardianWhatsappOtherRaw
  );

  const studentWhatsappOption = cleanCellText(
    getCell(row, columnIndex, 'studentWhatsappOption')
  );
  const studentWhatsappNumberRaw = cleanCellText(
    getCell(row, columnIndex, 'studentWhatsappNumber')
  );
  const studentWhatsappNumberNormalized =
    normalizePhoneDigits(studentWhatsappNumberRaw) ?? (studentWhatsappNumberRaw || null);
  const studentWhatsapp = resolveStudentWhatsapp(
    guardianWhatsapp,
    guardianPhoneDigits,
    studentWhatsappOption,
    studentWhatsappNumberRaw
  );

  const heightLabel = normalizeHeightLabel(getCell(row, columnIndex, 'studentHeight'));
  const termsAccepted = parseTermsAccepted(getCell(row, columnIndex, 'termsAccepted'));

  const validation = parsedStudentRowSchema.safeParse({
    cycleYear,
    schoolUnitId: unit.id,
    desiredSectorId,
    sourceRowKey,
    submittedAt,
    rawInstitutionName: rawInstitution || null,
    rawUnitName: unitAlias.rawUnitName || null,
    desiredSectorName,
    fullName: cleanCellText(getCell(row, columnIndex, 'studentName')),
    heightLabel: heightLabel ?? '',
    grade: cleanCellText(getCell(row, columnIndex, 'grade')),
    shift: cleanCellText(getCell(row, columnIndex, 'shift')),
    guardianName: cleanCellText(getCell(row, columnIndex, 'guardianName')),
    guardianPhone: guardianPhoneDigits ?? '',
    guardianWhatsappOption: guardianWhatsappOption || null,
    guardianWhatsappOther: guardianWhatsappOtherNormalized,
    guardianWhatsapp,
    studentWhatsappOption: studentWhatsappOption || null,
    studentWhatsappNumber: studentWhatsappNumberNormalized,
    studentWhatsapp,
    paymentMethod: cleanCellText(getCell(row, columnIndex, 'paymentMethod')),
    termsAccepted,
  });

  if (!validation.success) {
    return { status: 'invalid_row' };
  }

  return {
    status: 'valid',
    record: validation.data,
  };
}

/**
 * Sincroniza alunos do ciclo 2027 a partir do Google Sheets (somente leitura, INV-4):
 * - Valida os 21 cabeçalhos oficiais antes de qualquer escrita no banco (E01-REQ-14);
 * - Faz upsert transacional idempotente em `students` preservando `payment_status`, `paid_at` e `allocations` (E01-REQ-12);
 * - Persiste silenciosamente cadastros válidos de `pending_setup` (Unidade Buritis) mantendo-a oculta na UI (AD-3, AD-4);
 * - Contabiliza linhas com `Colégio + Unidade` inválidos sem abortar linhas válidas nem logar PII (E01-REQ-13, INV-2);
 * - Jamais altera `school_units`, `sectors`, `locker_blocks` ou `lockers` (INV-10).
 */
export async function syncStudentsFromGoogleSheets(
  options: SyncStudentsOptions = {}
): Promise<SyncSheetsResult> {
  const startedAt = Date.now();
  const cycleYear = options.cycleYear ?? DEFAULT_CYCLE_YEAR;
  const readSheet = options.readSheet ?? (() => readGoogleSheetRows());
  const syncedAt = (options.now ?? (() => new Date()))();
  const log = options.log ?? logger;

  // 1. Leitura somente leitura da planilha (nenhuma escrita no banco se falhar)
  let sheetData: ReadGoogleSheetResult;
  try {
    sheetData = await readSheet();
  } catch (error) {
    const isClientError = error instanceof GoogleSheetsClientError;
    const safeCode = isClientError
      ? error.code
      : extractSafeErrorCode(error, 'SHEETS_READ_FAILED');

    log.error({
      action: 'sheets_sync.read_failed',
      durationMs: Date.now() - startedAt,
      errorCode: safeCode,
    });

    return {
      ok: false,
      code: isClientError ? error.code : 'SHEETS_READ_FAILED',
      message: SYNC_FAILURE_USER_MESSAGE,
    };
  }

  // 2. Validação prévia obrigatória dos 21 cabeçalhos antes de qualquer escrita no banco
  const headerRow = sheetData.rows[0] ?? [];
  const headerValidation = parseHeaderRow(headerRow);
  if (!headerValidation.ok) {
    log.error({
      action: 'sheets_sync.incompatible_headers',
      durationMs: Date.now() - startedAt,
      counts: {
        missingHeaders: headerValidation.missingHeaders.length,
        duplicateHeaders: headerValidation.duplicateHeaders.length,
      },
      errorCode: 'INCOMPATIBLE_HEADERS',
    });

    return {
      ok: false,
      code: 'INCOMPATIBLE_HEADERS',
      message: SYNC_FAILURE_USER_MESSAGE,
    };
  }

  try {
    const db = options.db ?? getDb();

    // 3. Carrega todas as unidades (incluindo pending_setup como Buritis) e setores para resolução
    const [allUnits, allSectors] = await Promise.all([
      db
        .select({
          id: schema.schoolUnits.id,
          slug: schema.schoolUnits.slug,
        })
        .from(schema.schoolUnits),
      db
        .select({
          id: schema.sectors.id,
          schoolUnitId: schema.sectors.schoolUnitId,
          name: schema.sectors.name,
        })
        .from(schema.sectors),
    ]);

    const unitBySlug = new Map(allUnits.map((unit) => [unit.slug, unit]));
    const sectorsByUnitId = new Map<string, Array<{ id: string; name: string }>>();
    for (const sector of allSectors) {
      const list = sectorsByUnitId.get(sector.schoolUnitId) ?? [];
      list.push({ id: sector.id, name: sector.name });
      sectorsByUnitId.set(sector.schoolUnitId, list);
    }

    // 4. Parseia linhas de dados (linha 2+ da planilha)
    const dataRows = sheetData.rows.slice(1);
    const validRecords: ParsedStudentRow[] = [];
    let totalRowsRead = 0;
    let unmatchedCount = 0;
    let invalidRowCount = 0;
    let blankRowCount = 0;

    for (let index = 0; index < dataRows.length; index += 1) {
      const sheetRowNumber = index + 2;
      const outcome = parseStudentSheetRow({
        row: dataRows[index] ?? [],
        sheetRowNumber,
        columnIndex: headerValidation.columnIndex,
        unitBySlug,
        sectorsByUnitId,
        cycleYear,
      });

      if (outcome.status === 'blank') {
        blankRowCount += 1;
        continue;
      }

      totalRowsRead += 1;

      if (outcome.status === 'unmatched_unit') {
        unmatchedCount += 1;
        continue;
      }

      if (outcome.status === 'invalid_row') {
        invalidRowCount += 1;
        continue;
      }

      validRecords.push(outcome.record);
    }

    // 5. Upsert transacional idempotente exclusivamente em `students` (preserva payment_status, paid_at, allocations e school_unit_id de aluno alocado)
    const txSummary = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(20270102, ${cycleYear})`);

      let insertedCount = 0;
      let updatedCount = 0;

      for (const record of validRecords) {
        const [upsertMeta] = await tx
          .insert(schema.students)
          .values({
            cycleYear: record.cycleYear,
            schoolUnitId: record.schoolUnitId,
            desiredSectorId: record.desiredSectorId,
            sourceRowKey: record.sourceRowKey,
            submittedAt: record.submittedAt,
            rawInstitutionName: record.rawInstitutionName,
            rawUnitName: record.rawUnitName,
            desiredSectorName: record.desiredSectorName,
            fullName: record.fullName,
            heightLabel: record.heightLabel,
            grade: record.grade,
            shift: record.shift,
            guardianName: record.guardianName,
            guardianPhone: record.guardianPhone,
            guardianWhatsappOption: record.guardianWhatsappOption,
            guardianWhatsappOther: record.guardianWhatsappOther,
            guardianWhatsapp: record.guardianWhatsapp,
            studentWhatsappOption: record.studentWhatsappOption,
            studentWhatsappNumber: record.studentWhatsappNumber,
            studentWhatsapp: record.studentWhatsapp,
            paymentMethod: record.paymentMethod,
            termsAccepted: record.termsAccepted,
            lastSyncedAt: syncedAt,
            updatedAt: syncedAt,
          })
          .onConflictDoUpdate({
            target: [schema.students.cycleYear, schema.students.sourceRowKey],
            set: {
              schoolUnitId: sql`CASE WHEN EXISTS (SELECT 1 FROM allocations a WHERE a.student_id = ${schema.students.id} AND a.status = 'active') THEN ${schema.students.schoolUnitId} ELSE excluded.school_unit_id END`,
              desiredSectorId: record.desiredSectorId,
              submittedAt: record.submittedAt,
              rawInstitutionName: record.rawInstitutionName,
              rawUnitName: record.rawUnitName,
              desiredSectorName: record.desiredSectorName,
              fullName: record.fullName,
              heightLabel: record.heightLabel,
              grade: record.grade,
              shift: record.shift,
              guardianName: record.guardianName,
              guardianPhone: record.guardianPhone,
              guardianWhatsappOption: record.guardianWhatsappOption,
              guardianWhatsappOther: record.guardianWhatsappOther,
              guardianWhatsapp: record.guardianWhatsapp,
              studentWhatsappOption: record.studentWhatsappOption,
              studentWhatsappNumber: record.studentWhatsappNumber,
              studentWhatsapp: record.studentWhatsapp,
              paymentMethod: record.paymentMethod,
              termsAccepted: record.termsAccepted,
              lastSyncedAt: syncedAt,
              updatedAt: syncedAt,
            },
          })
          .returning({
            inserted: sql<boolean>`(xmax = 0)`,
          });

        if (upsertMeta?.inserted) {
          insertedCount += 1;
        } else {
          updatedCount += 1;
        }
      }

      const overview = await getSyncedStudentsOverview(tx as unknown as SyncDatabase, cycleYear);

      return {
        insertedCount,
        updatedCount,
        activeUnitCounts: overview.countsByActiveUnitId,
      };
    });

    const summary: SyncSheetsSummary = {
      cycleYear,
      syncedAt: syncedAt.toISOString(),
      totalRowsRead,
      importedCount: txSummary.insertedCount + txSummary.updatedCount,
      insertedCount: txSummary.insertedCount,
      updatedCount: txSummary.updatedCount,
      unmatchedCount,
      invalidRowCount,
      activeUnitCounts: txSummary.activeUnitCounts,
    };

    const logPayload = {
      action: 'sheets_sync.completed',
      durationMs: Date.now() - startedAt,
      counts: {
        totalRowsRead,
        importedCount: summary.importedCount,
        insertedCount: summary.insertedCount,
        updatedCount: summary.updatedCount,
        unmatchedCount,
        invalidRowCount,
        blankRowCount,
      },
      ...(unmatchedCount > 0 ? { errorCode: 'PARTIAL_UNMATCHED_UNITS' } : {}),
    };

    if (unmatchedCount > 0 || invalidRowCount > 0) {
      log.warn(logPayload);
    } else {
      log.info(logPayload);
    }

    return {
      ok: true,
      data: summary,
    };
  } catch (error) {
    const safeCode = extractSafeErrorCode(error, 'SHEETS_SYNC_DB_ERROR');
    log.error({
      action: 'sheets_sync.db_failed',
      durationMs: Date.now() - startedAt,
      errorCode: safeCode,
    });

    return {
      ok: false,
      code: 'SHEETS_SYNC_DB_ERROR',
      message: SYNC_FAILURE_USER_MESSAGE,
    };
  }
}
