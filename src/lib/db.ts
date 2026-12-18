import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { runSeed } from './seed';

/**
 * Database access layer.
 *
 * - Production / Supabase: set DATABASE_URL to the Supabase Postgres connection string
 *   (Project Settings → Database). Uses the `postgres` driver.
 * - Local development without DATABASE_URL: an embedded PostgreSQL (PGlite) persisted in ./.data/pglite.
 *
 * Both run the same SQL (db/schema.sql), so behaviour is identical.
 */

export type Row = Record<string, any>;
export interface Queryable {
  query<T extends Row = Row>(text: string, params?: unknown[]): Promise<T[]>;
}
interface Driver extends Queryable {
  exec(text: string): Promise<void>;
  transaction<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

async function createPostgresDriver(url: string): Promise<Driver> {
  const { default: postgres } = await import('postgres');
  const sql = postgres(url, {
    prepare: false, // required for Supabase transaction pooler (port 6543)
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    ssl: url.includes('localhost') || url.includes('127.0.0.1') ? false : 'require',
    types: {
      bigint: postgres.BigInt,
      // JSON passed as an already-stringified string must not be encoded twice.
      json: {
        to: 114,
        from: [114, 3802],
        serialize: (x: unknown) => (typeof x === 'string' ? x : JSON.stringify(x)),
        parse: (x: string) => JSON.parse(x),
      },
    },
  });
  const wrap = (s: any): Queryable => ({
    async query(text, params = []) {
      return (await s.unsafe(text, params as any[])) as any;
    },
  });
  return {
    ...wrap(sql),
    async exec(text) {
      await sql.unsafe(text);
    },
    async transaction(fn) {
      return (await sql.begin((tx: any) => fn(wrap(tx)))) as any;
    },
  };
}

async function createPgliteDriver(): Promise<Driver> {
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = path.join(process.cwd(), '.data', 'pglite');
  fs.mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  // PGlite is a single connection: serialise transactions so they never interleave.
  let chain: Promise<unknown> = Promise.resolve();
  const wrap = (s: any): Queryable => ({
    async query(text, params = []) {
      const res = await s.query(text, params);
      return res.rows as any;
    },
  });
  const base = wrap(db);
  return {
    async query(text, params) {
      await chain.catch(() => undefined);
      return base.query(text, params);
    },
    async exec(text) {
      await db.exec(text);
    },
    transaction(fn) {
      const run = chain.catch(() => undefined).then(() => db.transaction((tx: any) => fn(wrap(tx))));
      chain = run;
      return run as any;
    },
  };
}

type G = { __gdDb?: Promise<Driver> };
const g = globalThis as unknown as G;

async function init(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.NODE_ENV === 'production' && !process.env.ALLOW_EMBEDDED_DB) {
    throw new Error('DATABASE_URL is required in production. See .env.example.');
  }
  const driver = url ? await createPostgresDriver(url) : await createPgliteDriver();
  const schema = fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf8');
  await driver.exec(schema);
  await runSeed(driver);
  return driver;
}

function driver(): Promise<Driver> {
  if (!g.__gdDb) {
    g.__gdDb = init().catch((e) => {
      g.__gdDb = undefined;
      throw e;
    });
  }
  return g.__gdDb;
}

export async function query<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await driver()).query<T>(text, params);
}

export async function one<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T> {
  return (await driver()).transaction(fn);
}
