import path from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { extractSafeErrorCode, logger } from '@/lib/logger';
import { closeDb, getDb } from './index';
import { seedCatalog2027, type SeedSummary } from './seed';

export async function runDbDeploy(migrationsFolder?: string): Promise<SeedSummary> {
  const startedAt = Date.now();
  const folder = migrationsFolder ?? path.resolve(process.cwd(), 'drizzle');
  const db = getDb();

  await migrate(db, { migrationsFolder: folder });
  const summary = await seedCatalog2027(db);

  logger.info({
    action: 'db.deploy.complete',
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
  (process.argv[1].endsWith('/deploy.ts') || process.argv[1].endsWith('/db-deploy.mjs'));

if (isDirectExecution) {
  runDbDeploy()
    .then(() => closeDb())
    .catch(async (error) => {
      logger.error({
        action: 'db.deploy.failed',
        errorCode: extractSafeErrorCode(error, 'DEPLOY_ERROR'),
      });
      await closeDb().catch(() => {});
      process.exit(1);
    });
}
