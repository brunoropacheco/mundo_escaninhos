import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { getDb } from '@/db';
import * as schema from '@/db/schema';

export type SchoolsQueryableDb = PgDatabase<PgQueryResultHKT, typeof schema>;

export const DEFAULT_CYCLE_YEAR = 2027;

export interface SyncedStudentsOverview {
  countsByActiveUnitId: Record<string, number>;
  lastSyncedAt: string | null;
}

export interface ActiveSectorSummary {
  id: string;
  name: string;
  displayOrder: number;
  lockerNumberStart: number;
  lockerNumberEnd: number;
  blockCount: number;
  totalLockers: number;
}

export interface ActiveSchoolUnit {
  id: string;
  slug: string;
  institutionName: string;
  unitName: string;
  status: 'active';
  referenceAnnualPriceCents: number;
  displayOrder: number;
  sectorCount: number;
  blockCount: number;
  totalLockers: number;
  sectors: ActiveSectorSummary[];
}

/**
 * Consulta canônica de Unidades Escolares para toda a interface (AD-4, E01-REQ-06).
 * Filtra estritamente status = 'active' — nunca expõe unidades em 'pending_setup' (ex.: Unidade Buritis).
 * Nunca calcula ou soma valores financeiros (referenceAnnualPriceCents é apenas exibição).
 */
export async function getActiveSchoolUnits(
  db: SchoolsQueryableDb = getDb()
): Promise<ActiveSchoolUnit[]> {
  const unitRows = await db
    .select({
      id: schema.schoolUnits.id,
      slug: schema.schoolUnits.slug,
      institutionName: schema.schoolUnits.institutionName,
      unitName: schema.schoolUnits.unitName,
      status: schema.schoolUnits.status,
      referenceAnnualPriceCents: schema.schoolUnits.referenceAnnualPriceCents,
      displayOrder: schema.schoolUnits.displayOrder,
    })
    .from(schema.schoolUnits)
    .where(eq(schema.schoolUnits.status, 'active'))
    .orderBy(asc(schema.schoolUnits.displayOrder));

  if (unitRows.length === 0) {
    return [];
  }

  const activeIds = unitRows.map((unit) => unit.id);

  const [sectorRows, blockCounts, lockerCounts] = await Promise.all([
    db
      .select({
        id: schema.sectors.id,
        schoolUnitId: schema.sectors.schoolUnitId,
        name: schema.sectors.name,
        displayOrder: schema.sectors.displayOrder,
        lockerNumberStart: schema.sectors.lockerNumberStart,
        lockerNumberEnd: schema.sectors.lockerNumberEnd,
      })
      .from(schema.sectors)
      .where(inArray(schema.sectors.schoolUnitId, activeIds))
      .orderBy(asc(schema.sectors.displayOrder)),
    db
      .select({
        sectorId: schema.lockerBlocks.sectorId,
        blockCount: sql<number>`count(*)::int`,
      })
      .from(schema.lockerBlocks)
      .where(inArray(schema.lockerBlocks.schoolUnitId, activeIds))
      .groupBy(schema.lockerBlocks.sectorId),
    db
      .select({
        sectorId: schema.lockers.sectorId,
        lockerCount: sql<number>`count(*)::int`,
      })
      .from(schema.lockers)
      .where(inArray(schema.lockers.schoolUnitId, activeIds))
      .groupBy(schema.lockers.sectorId),
  ]);

  const blockCountBySector = new Map(blockCounts.map((row) => [row.sectorId, row.blockCount]));
  const lockerCountBySector = new Map(lockerCounts.map((row) => [row.sectorId, row.lockerCount]));

  const sectorsByUnit = new Map<string, ActiveSectorSummary[]>();
  for (const sector of sectorRows) {
    const list = sectorsByUnit.get(sector.schoolUnitId) ?? [];
    list.push({
      id: sector.id,
      name: sector.name,
      displayOrder: sector.displayOrder,
      lockerNumberStart: sector.lockerNumberStart,
      lockerNumberEnd: sector.lockerNumberEnd,
      blockCount: blockCountBySector.get(sector.id) ?? 0,
      totalLockers: lockerCountBySector.get(sector.id) ?? 0,
    });
    sectorsByUnit.set(sector.schoolUnitId, list);
  }

  return unitRows.map((unit) => {
    const unitSectors = sectorsByUnit.get(unit.id) ?? [];
    const blockCount = unitSectors.reduce((acc, s) => acc + s.blockCount, 0);
    const totalLockers = unitSectors.reduce((acc, s) => acc + s.totalLockers, 0);

    return {
      id: unit.id,
      slug: unit.slug,
      institutionName: unit.institutionName,
      unitName: unit.unitName,
      status: 'active' as const,
      referenceAnnualPriceCents: unit.referenceAnnualPriceCents,
      displayOrder: unit.displayOrder,
      sectorCount: unitSectors.length,
      blockCount,
      totalLockers,
      sectors: unitSectors,
    };
  });
}

function toIsoTimestamp(value: unknown): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

/**
 * Consulta leve de contagem de alunos sincronizados por unidade ativa e última data de sync (ciclo 2027).
 * Filtra estritamente unidades `active` em uma única consulta (nunca expõe Unidade Buritis nem PII).
 */
export async function getSyncedStudentsOverview(
  db: SchoolsQueryableDb = getDb(),
  cycleYear: number = DEFAULT_CYCLE_YEAR
): Promise<SyncedStudentsOverview> {
  const rows = await db
    .select({
      schoolUnitId: schema.schoolUnits.id,
      studentCount: sql<number>`count(${schema.students.id})::int`,
      lastSyncedAt: sql<Date | string | null>`max(${schema.students.lastSyncedAt})`,
    })
    .from(schema.schoolUnits)
    .leftJoin(
      schema.students,
      and(
        eq(schema.students.schoolUnitId, schema.schoolUnits.id),
        eq(schema.students.cycleYear, cycleYear)
      )
    )
    .where(eq(schema.schoolUnits.status, 'active'))
    .groupBy(schema.schoolUnits.id);

  const countsByActiveUnitId: Record<string, number> = {};
  let latestMs = -Infinity;
  let lastSyncedAt: string | null = null;

  for (const row of rows) {
    countsByActiveUnitId[row.schoolUnitId] = row.studentCount;
    const iso = toIsoTimestamp(row.lastSyncedAt);
    if (iso) {
      const ms = Date.parse(iso);
      if (ms > latestMs) {
        latestMs = ms;
        lastSyncedAt = iso;
      }
    }
  }

  return {
    countsByActiveUnitId,
    lastSyncedAt,
  };
}
