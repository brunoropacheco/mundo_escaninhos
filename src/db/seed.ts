import { and, eq, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { extractSafeErrorCode, logger } from '@/lib/logger';
import { CATALOG_2027, type SchoolUnitCatalogSpec } from './catalog-2027';
import { closeDb, getDb } from './index';
import * as schema from './schema';

export type SeedableDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface SeedSummary {
  schoolUnits: number;
  activeSchoolUnits: number;
  pendingSetupSchoolUnits: number;
  sectors: number;
  lockerBlocks: number;
  lockers: number;
}

export async function seedCatalog2027(
  db: SeedableDatabase,
  catalog: readonly SchoolUnitCatalogSpec[] = CATALOG_2027
): Promise<SeedSummary> {
  const startedAt = Date.now();

  await db.transaction(async (tx) => {
    for (const unitSpec of catalog) {
      const [unitRow] = await tx
        .insert(schema.schoolUnits)
        .values({
          slug: unitSpec.slug,
          institutionName: unitSpec.institutionName,
          unitName: unitSpec.unitName,
          status: unitSpec.status,
          referenceAnnualPriceCents: unitSpec.referenceAnnualPriceCents,
          displayOrder: unitSpec.displayOrder,
        })
        .onConflictDoUpdate({
          target: schema.schoolUnits.slug,
          set: {
            institutionName: sql`excluded.institution_name`,
            unitName: sql`excluded.unit_name`,
            status: sql`excluded.status`,
            referenceAnnualPriceCents: sql`excluded.reference_annual_price_cents`,
            displayOrder: sql`excluded.display_order`,
            updatedAt: sql`now()`,
          },
        })
        .returning({ id: schema.schoolUnits.id });

      let unitBlockNumber = 0;

      for (const sectorSpec of unitSpec.sectors) {
        const [existingSector] = await tx
          .select({ id: schema.sectors.id })
          .from(schema.sectors)
          .where(
            and(
              eq(schema.sectors.schoolUnitId, unitRow.id),
              eq(schema.sectors.name, sectorSpec.name)
            )
          )
          .limit(1);

        let sectorRow: { id: string };
        if (existingSector) {
          const [updated] = await tx
            .update(schema.sectors)
            .set({
              displayOrder: sectorSpec.displayOrder,
              lockerNumberStart: sectorSpec.lockerNumberStart,
              lockerNumberEnd: sectorSpec.lockerNumberEnd,
              updatedAt: sql`now()`,
            })
            .where(eq(schema.sectors.id, existingSector.id))
            .returning({ id: schema.sectors.id });
          sectorRow = updated;
        } else {
          const [inserted] = await tx
            .insert(schema.sectors)
            .values({
              schoolUnitId: unitRow.id,
              name: sectorSpec.name,
              displayOrder: sectorSpec.displayOrder,
              lockerNumberStart: sectorSpec.lockerNumberStart,
              lockerNumberEnd: sectorSpec.lockerNumberEnd,
            })
            .returning({ id: schema.sectors.id });
          sectorRow = inserted;
        }

        let cursorNumber = sectorSpec.lockerNumberStart;

        for (let idx = 0; idx < sectorSpec.blocks.length; idx += 1) {
          const blockSpec = sectorSpec.blocks[idx];
          unitBlockNumber += 1;
          const capacity = blockSpec.count ?? blockSpec.rows * blockSpec.cols;
          const blockStart = cursorNumber;
          const blockEnd = Math.min(blockStart + capacity - 1, sectorSpec.lockerNumberEnd);

          const [blockRow] = await tx
            .insert(schema.lockerBlocks)
            .values({
              schoolUnitId: unitRow.id,
              sectorId: sectorRow.id,
              blockNumber: unitBlockNumber,
              displayOrder: idx + 1,
              rows: blockSpec.rows,
              cols: blockSpec.cols,
              lockerNumberStart: blockStart,
              lockerNumberEnd: blockEnd,
            })
            .onConflictDoUpdate({
              target: [schema.lockerBlocks.schoolUnitId, schema.lockerBlocks.blockNumber],
              set: {
                sectorId: sql`excluded.sector_id`,
                displayOrder: sql`excluded.display_order`,
                rows: sql`excluded.rows`,
                cols: sql`excluded.cols`,
                lockerNumberStart: sql`excluded.locker_number_start`,
                lockerNumberEnd: sql`excluded.locker_number_end`,
                updatedAt: sql`now()`,
              },
            })
            .returning({ id: schema.lockerBlocks.id });

          const lockerValues: Array<typeof schema.lockers.$inferInsert> = [];
          for (let lockerNumber = blockStart; lockerNumber <= blockEnd; lockerNumber += 1) {
            const offset = lockerNumber - blockStart;
            const rowIndex = Math.floor(offset / blockSpec.cols);
            const colIndex = offset % blockSpec.cols;

            lockerValues.push({
              schoolUnitId: unitRow.id,
              sectorId: sectorRow.id,
              lockerBlockId: blockRow.id,
              lockerNumber,
              rowIndex,
              colIndex,
            });
          }

          if (lockerValues.length > 0) {
            // INV-10: onConflictDoNothing garante que padlock_pin e in_maintenance nunca sejam sobrescritos.
            await tx
              .insert(schema.lockers)
              .values(lockerValues)
              .onConflictDoNothing({
                target: [schema.lockers.schoolUnitId, schema.lockers.lockerNumber],
              });
          }

          cursorNumber = blockEnd + 1;
        }
      }
    }
  });

  const [unitStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${schema.schoolUnits.status} = 'active')::int`,
      pendingSetup: sql<number>`count(*) filter (where ${schema.schoolUnits.status} = 'pending_setup')::int`,
    })
    .from(schema.schoolUnits);

  const [sectorStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schema.sectors);

  const [blockStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schema.lockerBlocks);

  const [lockerStats] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(schema.lockers);

  const summary: SeedSummary = {
    schoolUnits: unitStats?.total ?? 0,
    activeSchoolUnits: unitStats?.active ?? 0,
    pendingSetupSchoolUnits: unitStats?.pendingSetup ?? 0,
    sectors: sectorStats?.total ?? 0,
    lockerBlocks: blockStats?.total ?? 0,
    lockers: lockerStats?.total ?? 0,
  };

  logger.info({
    action: 'db.seed_catalog_2027',
    durationMs: Date.now() - startedAt,
    counts: {
      schoolUnits: summary.schoolUnits,
      activeSchoolUnits: summary.activeSchoolUnits,
      pendingSetupSchoolUnits: summary.pendingSetupSchoolUnits,
      sectors: summary.sectors,
      lockerBlocks: summary.lockerBlocks,
      lockers: summary.lockers,
    },
  });

  return summary;
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  (process.argv[1].endsWith('/seed.ts') || process.argv[1].endsWith('/seed.mjs'));

if (isDirectExecution) {
  seedCatalog2027(getDb())
    .then(() => closeDb())
    .catch(async (error) => {
      logger.error({
        action: 'db.seed_catalog_2027.failed',
        errorCode: extractSafeErrorCode(error, 'SEED_ERROR'),
      });
      await closeDb().catch(() => {});
      process.exit(1);
    });
}
