import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { getDb } from '@/db';
import * as schema from '@/db/schema';
import { DEFAULT_CYCLE_YEAR } from '@/modules/schools/queries';
import {
  computeDuplicateStudentIds,
  filterStudents,
  type AllocationFilter,
  type PaymentFilter,
} from './filters';
import { buildStudentWhatsappLinks, type StudentWhatsappLinks } from './whatsapp';

export type StudentsQueryableDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface UnitKpis {
  schoolUnitId: string;
  freeLockersCount: number;
  paidUnallocatedCount: number;
  pendingPaymentCount: number;
}

export interface StudentListItem {
  id: string;
  cycleYear: number;
  schoolUnitId: string;
  schoolUnitSlug: string;
  institutionName: string;
  unitName: string;
  referenceAnnualPriceCents: number;
  fullName: string;
  grade: string;
  shift: string;
  guardianName: string;
  desiredSectorId: string | null;
  desiredSectorName: string | null;
  heightLabel: string;
  paymentStatus: schema.PaymentStatus;
  paidAt: string | null;
  allocatedLockerId: string | null;
  allocatedLockerNumber: number | null;
  possibleDuplicate: boolean;
  submittedAt: string | null;
  whatsapp: StudentWhatsappLinks;
}

export interface ListActiveUnitStudentsOptions {
  cycleYear?: number;
  unitId?: string;
  unitSlug?: string;
  payment?: PaymentFilter;
  allocation?: AllocationFilter;
  search?: string;
}

function toIsoTimestamp(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * Calcula os 3 indicadores prioritários por unidade escolar ativa (E02-REQ-01, AD-4):
 * - freeLockersCount: escaninhos com in_maintenance = false e sem alocação ativa no cycleYear;
 * - paidUnallocatedCount: alunos payment_status = 'paid' sem alocação ativa no cycleYear;
 * - pendingPaymentCount: alunos payment_status = 'pending' no cycleYear.
 *
 * Executa consultas sequencialmente (sem Promise.all) para ser seguro também dentro de transações SQL.
 * Nunca inclui unidades com status = 'pending_setup' (ex.: Unidade Buritis).
 */
export async function getActiveUnitsKpis(
  db: StudentsQueryableDb = getDb(),
  cycleYear: number = DEFAULT_CYCLE_YEAR
): Promise<Record<string, UnitKpis>> {
  const activeUnits = await db
    .select({
      id: schema.schoolUnits.id,
    })
    .from(schema.schoolUnits)
    .where(eq(schema.schoolUnits.status, 'active'))
    .orderBy(asc(schema.schoolUnits.displayOrder));

  const kpisByUnitId: Record<string, UnitKpis> = {};
  for (const unit of activeUnits) {
    kpisByUnitId[unit.id] = {
      schoolUnitId: unit.id,
      freeLockersCount: 0,
      paidUnallocatedCount: 0,
      pendingPaymentCount: 0,
    };
  }

  if (activeUnits.length === 0) {
    return kpisByUnitId;
  }

  const freeLockerRows = await db
    .select({
      schoolUnitId: schema.lockers.schoolUnitId,
      freeLockersCount: sql<number>`count(${schema.lockers.id})::int`,
    })
    .from(schema.lockers)
    .innerJoin(
      schema.schoolUnits,
      and(
        eq(schema.schoolUnits.id, schema.lockers.schoolUnitId),
        eq(schema.schoolUnits.status, 'active')
      )
    )
    .leftJoin(
      schema.allocations,
      and(
        eq(schema.allocations.lockerId, schema.lockers.id),
        eq(schema.allocations.cycleYear, cycleYear),
        eq(schema.allocations.status, 'active')
      )
    )
    .where(and(eq(schema.lockers.inMaintenance, false), isNull(schema.allocations.id)))
    .groupBy(schema.lockers.schoolUnitId);

  for (const row of freeLockerRows) {
    const entry = kpisByUnitId[row.schoolUnitId];
    if (entry) {
      entry.freeLockersCount = row.freeLockersCount;
    }
  }

  const studentKpiRows = await db
    .select({
      schoolUnitId: schema.students.schoolUnitId,
      paidUnallocatedCount: sql<number>`count(*) filter (where ${schema.students.paymentStatus} = 'paid' and ${schema.allocations.id} is null)::int`,
      pendingPaymentCount: sql<number>`count(*) filter (where ${schema.students.paymentStatus} = 'pending')::int`,
    })
    .from(schema.students)
    .innerJoin(
      schema.schoolUnits,
      and(
        eq(schema.schoolUnits.id, schema.students.schoolUnitId),
        eq(schema.schoolUnits.status, 'active')
      )
    )
    .leftJoin(
      schema.allocations,
      and(
        eq(schema.allocations.studentId, schema.students.id),
        eq(schema.allocations.cycleYear, cycleYear),
        eq(schema.allocations.status, 'active')
      )
    )
    .where(eq(schema.students.cycleYear, cycleYear))
    .groupBy(schema.students.schoolUnitId);

  for (const row of studentKpiRows) {
    const entry = kpisByUnitId[row.schoolUnitId];
    if (entry) {
      entry.paidUnallocatedCount = row.paidUnallocatedCount;
      entry.pendingPaymentCount = row.pendingPaymentCount;
    }
  }

  return kpisByUnitId;
}

/**
 * Lista alunos do ciclo anual exclusivamente de unidades escolares ativas (`status = 'active'`).
 * - Deriva `allocatedLockerNumber` via LEFT JOIN allocations (`status = 'active'`) + lockers (AD-5).
 * - Deriva `whatsapp` (`wa.me`) no servidor sem expor colunas cruas de telefone ou `sourceRowKey` (INV-2).
 * - Calcula `possibleDuplicate` por unidade (homônimos normalizados) ANTES de aplicar sub-filtros.
 * - Nunca expõe registros de unidades `pending_setup` (ex.: Unidade Buritis).
 */
export async function listActiveUnitStudents(
  db: StudentsQueryableDb = getDb(),
  options: ListActiveUnitStudentsOptions = {}
): Promise<StudentListItem[]> {
  const cycleYear = options.cycleYear ?? DEFAULT_CYCLE_YEAR;

  const conditions = [
    eq(schema.schoolUnits.status, 'active'),
    eq(schema.students.cycleYear, cycleYear),
  ];

  if (options.unitId) {
    conditions.push(eq(schema.schoolUnits.id, options.unitId));
  }
  if (options.unitSlug) {
    conditions.push(eq(schema.schoolUnits.slug, options.unitSlug));
  }

  const rows = await db
    .select({
      id: schema.students.id,
      cycleYear: schema.students.cycleYear,
      schoolUnitId: schema.students.schoolUnitId,
      schoolUnitSlug: schema.schoolUnits.slug,
      schoolUnitDisplayOrder: schema.schoolUnits.displayOrder,
      institutionName: schema.schoolUnits.institutionName,
      unitName: schema.schoolUnits.unitName,
      referenceAnnualPriceCents: schema.schoolUnits.referenceAnnualPriceCents,
      fullName: schema.students.fullName,
      grade: schema.students.grade,
      shift: schema.students.shift,
      guardianName: schema.students.guardianName,
      guardianPhone: schema.students.guardianPhone,
      guardianWhatsapp: schema.students.guardianWhatsapp,
      studentWhatsapp: schema.students.studentWhatsapp,
      desiredSectorId: schema.students.desiredSectorId,
      desiredSectorName: schema.students.desiredSectorName,
      resolvedSectorName: schema.sectors.name,
      heightLabel: schema.students.heightLabel,
      paymentStatus: schema.students.paymentStatus,
      paidAt: schema.students.paidAt,
      allocatedLockerId: schema.allocations.lockerId,
      allocatedLockerNumber: schema.lockers.lockerNumber,
      submittedAt: schema.students.submittedAt,
      createdAt: schema.students.createdAt,
    })
    .from(schema.students)
    .innerJoin(
      schema.schoolUnits,
      and(
        eq(schema.schoolUnits.id, schema.students.schoolUnitId),
        eq(schema.schoolUnits.status, 'active')
      )
    )
    .leftJoin(schema.sectors, eq(schema.sectors.id, schema.students.desiredSectorId))
    .leftJoin(
      schema.allocations,
      and(
        eq(schema.allocations.studentId, schema.students.id),
        eq(schema.allocations.cycleYear, cycleYear),
        eq(schema.allocations.status, 'active')
      )
    )
    .leftJoin(schema.lockers, eq(schema.lockers.id, schema.allocations.lockerId))
    .where(and(...conditions))
    .orderBy(
      asc(schema.schoolUnits.displayOrder),
      asc(schema.students.fullName),
      asc(schema.students.createdAt)
    );

  // Calcula homônimos normalizados dentro de cada unidade ANTES dos filtros de pagamento/alocação/busca
  const duplicateIds = computeDuplicateStudentIds(rows);

  const items: Array<{ order: number; item: StudentListItem }> = rows.map((row) => {
    const trimmedDesiredSector =
      row.desiredSectorName?.trim() || row.resolvedSectorName?.trim() || null;

    return {
      order: row.schoolUnitDisplayOrder,
      item: {
        id: row.id,
        cycleYear: row.cycleYear,
        schoolUnitId: row.schoolUnitId,
        schoolUnitSlug: row.schoolUnitSlug,
        institutionName: row.institutionName,
        unitName: row.unitName,
        referenceAnnualPriceCents: row.referenceAnnualPriceCents,
        fullName: row.fullName,
        grade: row.grade,
        shift: row.shift,
        guardianName: row.guardianName,
        desiredSectorId: row.desiredSectorId,
        desiredSectorName: trimmedDesiredSector,
        heightLabel: row.heightLabel,
        paymentStatus: row.paymentStatus,
        paidAt: toIsoTimestamp(row.paidAt),
        allocatedLockerId: row.allocatedLockerId ?? null,
        allocatedLockerNumber: row.allocatedLockerNumber ?? null,
        possibleDuplicate: duplicateIds.has(row.id),
        submittedAt: toIsoTimestamp(row.submittedAt),
        whatsapp: buildStudentWhatsappLinks({
          guardianWhatsapp: row.guardianWhatsapp,
          guardianPhone: row.guardianPhone,
          studentWhatsapp: row.studentWhatsapp,
        }),
      },
    };
  });

  items.sort((a, b) => {
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    const nameDiff = a.item.fullName.localeCompare(b.item.fullName, 'pt-BR', {
      sensitivity: 'base',
    });
    if (nameDiff !== 0) {
      return nameDiff;
    }
    return a.item.id.localeCompare(b.item.id);
  });

  return filterStudents(
    items.map((entry) => entry.item),
    {
      payment: options.payment,
      allocation: options.allocation,
      search: options.search,
    }
  );
}
