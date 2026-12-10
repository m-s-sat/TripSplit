import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import pg from 'pg';
import { z } from 'zod';
import * as schema from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface Database {
  db: Db;
  driver: 'pglite' | 'postgres';
  close: () => Promise<void>;
}

export interface DatabaseOptions {
  databaseUrl: string | null;
  pgliteDir: string | null;
}

interface Migration {
  tag: string;
  sql: string;
}

const journalSchema = z.object({
  entries: z.array(z.object({ tag: z.string().min(1) })),
});

const MIGRATIONS_TABLE =
  'CREATE TABLE IF NOT EXISTS "__migrations" ("tag" text PRIMARY KEY, "applied_at" timestamptz NOT NULL DEFAULT now())';
const MIGRATION_LOCK = 727274;
const VERIFY_FULL_ALIASES = /([?&]sslmode=)(prefer|require|verify-ca)(?=&|#|$)/i;

export function explicitSslMode(databaseUrl: string): string {
  if (/[?&]uselibpqcompat=true(?=&|#|$)/i.test(databaseUrl)) return databaseUrl;
  return databaseUrl.replace(VERIFY_FULL_ALIASES, '$1verify-full');
}

export function findMigrationsDir(): string {
  const fromEnv = process.env.MIGRATIONS_DIR;
  if (fromEnv && existsSync(path.join(fromEnv, 'meta', '_journal.json'))) return fromEnv;
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let depth = 0; depth < 6; depth++) {
    const candidate = path.join(dir, 'drizzle');
    if (existsSync(path.join(candidate, 'meta', '_journal.json'))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Could not find the drizzle migrations folder');
}

export function readMigrations(dir: string = findMigrationsDir()): Migration[] {
  const journal = journalSchema.parse(JSON.parse(readFileSync(path.join(dir, 'meta', '_journal.json'), 'utf8')));
  return journal.entries.map((entry) => ({
    tag: entry.tag,
    sql: readFileSync(path.join(dir, `${entry.tag}.sql`), 'utf8'),
  }));
}

async function migratePglite(client: PGlite, migrations: Migration[]): Promise<void> {
  await client.exec(MIGRATIONS_TABLE);
  const done = await client.query<{ tag: string }>('SELECT "tag" FROM "__migrations"');
  const applied = new Set(done.rows.map((row) => row.tag));
  for (const migration of migrations) {
    if (applied.has(migration.tag)) continue;
    await client.transaction(async (tx) => {
      await tx.exec(migration.sql);
      await tx.query('INSERT INTO "__migrations" ("tag") VALUES ($1)', [migration.tag]);
    });
  }
}

async function migratePostgres(pool: pg.Pool, migrations: Migration[]): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK]);
    await client.query(MIGRATIONS_TABLE);
    const done = await client.query<{ tag: string }>('SELECT "tag" FROM "__migrations"');
    const applied = new Set(done.rows.map((row) => row.tag));
    for (const migration of migrations) {
      if (applied.has(migration.tag)) continue;
      await client.query('BEGIN');
      try {
        await client.query(migration.sql);
        await client.query('INSERT INTO "__migrations" ("tag") VALUES ($1)', [migration.tag]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK]).catch(() => undefined);
    client.release();
  }
}

export async function openDatabase(options: DatabaseOptions): Promise<Database> {
  const migrations = readMigrations();
  if (options.databaseUrl) {
    const pool = new pg.Pool({ connectionString: explicitSslMode(options.databaseUrl), max: 8, idleTimeoutMillis: 30_000 });
    await migratePostgres(pool, migrations);
    const db: Db = drizzlePg({ client: pool, schema });
    return { db, driver: 'postgres', close: () => pool.end() };
  }
  if (options.pgliteDir) mkdirSync(options.pgliteDir, { recursive: true });
  const client = options.pgliteDir ? new PGlite(options.pgliteDir) : new PGlite();
  await client.waitReady;
  await migratePglite(client, migrations);
  const db: Db = drizzlePglite({ client, schema });
  return { db, driver: 'pglite', close: () => client.close() };
}
