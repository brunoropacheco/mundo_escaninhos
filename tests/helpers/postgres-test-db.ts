import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { eq, sql } from 'drizzle-orm';
import { drizzle as drizzleNodePg } from 'drizzle-orm/node-postgres';
import { migrate as migrateNodePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';
import * as schema from '@/db/schema';
import type { SeedableDatabase } from '@/db/seed';

export interface TestPostgresContext {
  db: SeedableDatabase;
  driver: 'pg' | 'pglite';
  migrate: () => Promise<void>;
  cleanup: () => Promise<void>;
}

const MIGRATIONS_FOLDER = path.resolve(process.cwd(), 'drizzle');

async function canConnectToPg(url: string): Promise<boolean> {
  const probe = new Pool({ connectionString: url, connectionTimeoutMillis: 1500 });
  try {
    await probe.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    await probe.end().catch(() => {});
  }
}

/**
 * Cria um banco PostgreSQL isolado para testes:
 * usa DATABASE_URL via `pg` quando disponível (com schema temporário isolado) e cai automaticamente
 * para PGlite (PostgreSQL real em WASM aplicando a mesma `drizzle/0000_initial.sql`) quando não há daemon local.
 */
export async function createTestPostgres(): Promise<TestPostgresContext> {
  const envUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

  if (envUrl && (await canConnectToPg(envUrl))) {
    const schemaName = `test_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
    const adminPool = new Pool({ connectionString: envUrl });
    await adminPool.query(`CREATE SCHEMA "${schemaName}"`);

    const scopedPool = new Pool({
      connectionString: envUrl,
      options: `-c search_path=${schemaName},public`,
    });
    const db = drizzleNodePg(scopedPool, { schema }) as unknown as SeedableDatabase;

    return {
      db,
      driver: 'pg',
      migrate: async () => {
        await migrateNodePg(db as never, {
          migrationsFolder: MIGRATIONS_FOLDER,
          migrationsSchema: schemaName,
        });
      },
      cleanup: async () => {
        await scopedPool.end();
        await adminPool.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
        await adminPool.end();
      },
    };
  }

  const pglite = new PGlite();
  const db = drizzlePglite(pglite, { schema }) as unknown as SeedableDatabase;

  return {
    db,
    driver: 'pglite',
    migrate: async () => {
      await migratePglite(db as never, { migrationsFolder: MIGRATIONS_FOLDER });
    },
    cleanup: async () => {
      await pglite.close();
    },
  };
}

export async function getColumnNames(
  db: SeedableDatabase,
  tableName: string
): Promise<string[]> {
  const result = (await db.execute(sql`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_name = ${tableName}
      AND table_schema = current_schema()
    ORDER BY ordinal_position
  `)) as unknown as { rows: Array<{ column_name: string }> };
  return result.rows.map((row) => row.column_name);
}

export { eq };
