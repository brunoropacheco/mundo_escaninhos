import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { parseDatabaseEnv } from '@/lib/env';
import { extractSafeErrorCode, logger } from '@/lib/logger';
import * as schema from './schema';

export type AppDatabase = NodePgDatabase<typeof schema>;

declare global {
  var __mundoEscaninhosPool: Pool | undefined;
  var __mundoEscaninhosDb: AppDatabase | undefined;
}

export function createPool(connectionString?: string): Pool {
  const url = connectionString ?? parseDatabaseEnv().DATABASE_URL;
  const pool = new Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  pool.on('error', (err) => {
    logger.error({
      action: 'db.pool.error',
      errorCode: extractSafeErrorCode(err, 'DB_POOL_ERROR'),
    });
  });

  return pool;
}

export function getPool(): Pool {
  if (!globalThis.__mundoEscaninhosPool) {
    globalThis.__mundoEscaninhosPool = createPool();
  }
  return globalThis.__mundoEscaninhosPool;
}

export function getDb(): AppDatabase {
  if (!globalThis.__mundoEscaninhosDb) {
    globalThis.__mundoEscaninhosDb = drizzle(getPool(), { schema });
  }
  return globalThis.__mundoEscaninhosDb;
}

export async function closeDb(): Promise<void> {
  const pool = globalThis.__mundoEscaninhosPool;
  globalThis.__mundoEscaninhosPool = undefined;
  globalThis.__mundoEscaninhosDb = undefined;
  if (pool) {
    await pool.end();
  }
}

export { schema };
