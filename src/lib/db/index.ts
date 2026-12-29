/**
 * Meshwar — Database driver.
 *
 * Production: DATABASE_URL (Supabase PostgreSQL transaction pooler)
 *   → postgres.js driver, full SQL incl. transactions & row locks.
 * Dev/preview: no DATABASE_URL
 *   → PGlite (embedded Postgres) persisted under ./.db-data.
 *
 * Both drivers expose the same interface; the application always
 * writes plain parameterized SQL ($1, $2 …) so the exact same
 * migrations (db/migrations/*.sql) run on Supabase and locally.
 */
import type { PGlite } from "@electric-sql/pglite";

export interface DbClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Multi-statement raw SQL script (no parameters). */
  exec(sql: string): Promise<unknown[]>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
}

type Driver = "pglite" | "postgres";

function getDriver(): Driver {
  const url = process.env.DATABASE_URL ?? "";
  // Only real PostgreSQL URLs select the postgres driver; some hosts export
  // unrelated DATABASE_URL values (e.g. sqlite "file:…" for other tooling).
  return /^postgres(ql)?:\/\//.test(url) ? "postgres" : "pglite";
}

export const isLocalDb = () => getDriver() === "pglite";

/* eslint-disable @typescript-eslint/no-explicit-any */
let creating: Promise<DbClient> | null = null;

/** PGlite aborts if the data dir is briefly locked (e.g. hot-reload race);
 *  retry a few times before giving up. */
async function createClientWithRetry(): Promise<DbClient> {
  if (creating) return creating;
  creating = (async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        return await createClient();
      } catch (e) {
        lastErr = e;
        const msg = String((e as Error)?.message ?? e);
        if (!/Aborted|lock/i.test(msg)) throw e;
        (globalThis as any).__tallaDb = undefined;
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    throw lastErr;
  })().finally(() => { creating = null; });
  return creating;
}

async function createClient(): Promise<DbClient> {
  const driver = getDriver();

  if (driver === "pglite") {
    const { PGlite } = await import("@electric-sql/pglite");
    const path = await import("node:path");
    // TALLA_DB_DIR: writable data dir override (e.g. $DATA_DIR on ZCode Sites).
    const dataDir = path.default.resolve(
      process.env.TALLA_DB_DIR || path.default.join(process.cwd(), ".db-data"),
    );
    const db = new PGlite(dataDir);
    await db.waitReady;
    return {
      async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
        const res = await db.query(sql, params as any[]);
        return res.rows as T[];
      },
      async exec(sql: string) {
        return (await db.exec(sql)) as unknown[];
      },
      async transaction<T>(fn: (tx: DbClient) => Promise<T>) {
        return db.transaction(async (tx) =>
          fn({
            async query<U = Record<string, unknown>>(sql: string, params: unknown[] = []) {
              const res = await tx.query(sql, params as any[]);
              return res.rows as U[];
            },
            async exec(sql: string) {
              return (await tx.exec(sql)) as unknown[];
            },
            transaction<U>(innerFn: (t2: DbClient) => Promise<U>) {
              return fn(innerFn as unknown as DbClient);
            },
          } as DbClient),
        );
      },
    };
  }

  const postgres = (await import("postgres")).default;
  // Serverless: many short-lived instances share ONE Supavisor pool.
  // Keep every instance's footprint tiny or the pool cap (free tier: 15)
  // is exhausted and new connections die with EMAXCONNSESSION (XX000).
  const sql = postgres(process.env.DATABASE_URL as string, {
    max: 5,
    idle_timeout: 10,
    connect_timeout: 10,
    prepare: false, // required by Supavisor/PgBouncer (transaction mode)
  });
  return {
    async query<T = Record<string, unknown>>(q: string, params: unknown[] = []) {
      return (await sql.unsafe(q, params as any[])) as T[];
    },
    async exec(q: string) {
      return (await sql.unsafe(q)) as unknown[];
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>) {
      return sql.begin(async (tx) =>
        fn({
          async query<U = Record<string, unknown>>(q: string, params: unknown[] = []) {
            return (await tx.unsafe(q, params as any[])) as U[];
          },
          async exec(q: string) {
            return (await tx.unsafe(q)) as unknown[];
          },
          transaction<U>(innerFn: (t2: DbClient) => Promise<U>) {
            return fn(innerFn as unknown as DbClient);
          },
        } as DbClient),
      ) as unknown as Promise<T>;
    },
  };
}

/* ------------------------------------------------------------------ */
/* Singleton + dev auto-migration                                       */
/* ------------------------------------------------------------------ */

const g = globalThis as unknown as {
  __tallaDb?: Promise<DbClient>;
  __tallaReady?: Promise<DbClient>;
};

export function getDb(): Promise<DbClient> {
  if (!g.__tallaDb) g.__tallaDb = createClientWithRetry();
  return g.__tallaDb;
}

/** Ensures the database is migrated (and seeded in dev) before first use. */
export function ensureDb(): Promise<DbClient> {
  if (!g.__tallaReady) {
    g.__tallaReady = (async () => {
      const db = await getDb();
      if (isLocalDb()) {
        const { runLocalMigrations } = await import("./migrate");
        await runLocalMigrations(db);
      }
      return db;
    })().catch((e) => {
      console.error("[db] init failed:", e);
      g.__tallaReady = undefined;
      return Promise.reject(e);
    });
  }
  return g.__tallaReady;
}

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = await ensureDb();
  return db.query<T>(sql, params);
}

export async function one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(sql, params);
  return rows[0] ?? null;
}

export async function txn<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
  const db = await ensureDb();
  return db.transaction(fn);
}

/** numeric(10,2) arrives as string from pg drivers */
export function num(v: unknown, fallback = 0): number {
  if (v === null || v === undefined) return fallback;
  const n = typeof v === "number" ? v : parseFloat(v as string);
  return Number.isFinite(n) ? n : fallback;
}

export function toNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : parseFloat(v as string);
  return Number.isFinite(n) ? n : null;
}
