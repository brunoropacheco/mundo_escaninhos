import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import { createLogger, extractSafeErrorCode, logger } from '@/lib/logger';
import { DEFAULT_CYCLE_YEAR } from '@/modules/schools/queries';
import type { StudentsQueryableDb } from './queries';
import {
  buildSchoolReportFilename,
  buildSchoolReportRows,
  computeUnitCoverage,
  formatSchoolReportCsv,
  formatSchoolReportPlainText,
  type SchoolReportRow,
  type SchoolReportSourceStudent,
  type SchoolReportUnitInfo,
  type UnitCoverageMetrics,
  type UnitSchoolReportData,
} from './report-format';

export {
  buildSchoolReportFilename,
  buildSchoolReportRows,
  computeUnitCoverage,
  formatSchoolReportCsv,
  formatSchoolReportPlainText,
  type SchoolReportRow,
  type SchoolReportSourceStudent,
  type SchoolReportUnitInfo,
  type UnitCoverageMetrics,
  type UnitSchoolReportData,
};

export type GenerateUnitSchoolReportResult =
  | {
      ok: true;
      data: UnitSchoolReportData;
    }
  | {
      ok: false;
      code: 'UNAUTHORIZED' | 'INVALID_QUERY' | 'NOT_FOUND' | 'INTERNAL_ERROR';
      message: string;
    };

export const schoolReportQuerySchema = z
  .object({
    unitId: z.string().uuid().optional(),
    unitSlug: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    format: z.enum(['json', 'csv']).default('json'),
  })
  .strict()
  .refine((value) => Boolean(value.unitId || value.unitSlug), {
    message: 'Informe unitId ou unitSlug.',
  });

export type SchoolReportQueryInput = z.infer<typeof schoolReportQuerySchema>;

export interface GenerateUnitSchoolReportOptions {
  db?: StudentsQueryableDb;
  cycleYear?: number;
  log?: ReturnType<typeof createLogger>;
}

/**
 * Gera a Lista Escolar de uma unidade escolar ativa (`status = 'active'`) no PostgreSQL
 * e registra métricas de cobertura (`allocatedCount`, `paidCount`) sem PII (E02-REQ-09, OKR-1, INV-2).
 * Unidades inexistentes ou `pending_setup` (ex.: Unidade Buritis) retornam `NOT_FOUND`.
 */
export async function generateUnitSchoolReport(
  rawInput: unknown,
  options: GenerateUnitSchoolReportOptions = {}
): Promise<GenerateUnitSchoolReportResult> {
  const startedAt = Date.now();
  const log = options.log ?? logger;

  const parsed = schoolReportQuerySchema.safeParse(rawInput);
  if (!parsed.success) {
    log.warn({
      action: 'students.report.invalid_query',
      durationMs: Date.now() - startedAt,
      errorCode: 'INVALID_QUERY',
    });
    return {
      ok: false,
      code: 'INVALID_QUERY',
      message: 'Selecione uma unidade escolar válida para gerar a lista.',
    };
  }

  const { unitId, unitSlug } = parsed.data;
  const db = options.db ?? getDb();
  const cycleYear = options.cycleYear ?? DEFAULT_CYCLE_YEAR;

  try {
    const unitConditions = [eq(schema.schoolUnits.status, 'active')];
    if (unitId) {
      unitConditions.push(eq(schema.schoolUnits.id, unitId));
    }
    if (unitSlug) {
      unitConditions.push(eq(schema.schoolUnits.slug, unitSlug));
    }

    const [unit] = await db
      .select({
        id: schema.schoolUnits.id,
        slug: schema.schoolUnits.slug,
        institutionName: schema.schoolUnits.institutionName,
        unitName: schema.schoolUnits.unitName,
      })
      .from(schema.schoolUnits)
      .where(and(...unitConditions))
      .limit(1);

    if (!unit) {
      log.warn({
        action: 'students.report.not_found',
        entityIds: unitId ? { schoolUnitId: unitId } : undefined,
        durationMs: Date.now() - startedAt,
        errorCode: 'NOT_FOUND',
      });
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Unidade escolar não encontrada.',
      };
    }

    const studentRows = await db
      .select({
        fullName: schema.students.fullName,
        grade: schema.students.grade,
        shift: schema.students.shift,
        paymentStatus: schema.students.paymentStatus,
        allocatedLockerNumber: schema.lockers.lockerNumber,
      })
      .from(schema.students)
      .leftJoin(
        schema.allocations,
        and(
          eq(schema.allocations.studentId, schema.students.id),
          eq(schema.allocations.cycleYear, cycleYear),
          eq(schema.allocations.status, 'active')
        )
      )
      .leftJoin(schema.lockers, eq(schema.lockers.id, schema.allocations.lockerId))
      .where(
        and(
          eq(schema.students.schoolUnitId, unit.id),
          eq(schema.students.cycleYear, cycleYear)
        )
      )
      .orderBy(asc(schema.students.fullName));

    const rows = buildSchoolReportRows(studentRows);
    const paidCount = studentRows.filter((s) => s.paymentStatus === 'paid').length;
    const coverage = computeUnitCoverage(rows.length, paidCount);
    const plainText = formatSchoolReportPlainText(unit, rows, cycleYear);
    const csvContent = formatSchoolReportCsv(rows);
    const filename = buildSchoolReportFilename(unit.slug, cycleYear);

    log.info({
      action: 'students.report.generated',
      entityIds: { schoolUnitId: unit.id },
      durationMs: Date.now() - startedAt,
      counts: {
        allocatedCount: coverage.allocatedCount,
        paidCount: coverage.paidCount,
        coveragePct: coverage.coveragePct,
      },
    });

    return {
      ok: true,
      data: {
        cycleYear,
        unit,
        rows,
        plainText,
        csvContent,
        filename,
        coverage,
      },
    };
  } catch (error) {
    log.error({
      action: 'students.report.error',
      entityIds: unitId ? { schoolUnitId: unitId } : undefined,
      durationMs: Date.now() - startedAt,
      errorCode: extractSafeErrorCode(error, 'SCHOOL_REPORT_FAILED'),
    });
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível gerar a lista escolar.',
    };
  }
}
