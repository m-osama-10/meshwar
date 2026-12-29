/**
 * Meshwar — Database driver.
 *
 * Production: DATABASE_URL (Supabase PostgreSQL transaction pooler)
 *   → node-postgres (pg) + @vercel/functions attachDatabasePool: Vercel
 *   Fluid Compute freezes instances between requests, which kills idle TCP
 *   sockets silently — attachDatabasePool closes idle clients BEFORE the
 *   instance suspends so no stale socket is ever reused; a query watchdog
 *   stays as a second line of defence.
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

/** Watchdog marker: a query outran its timer — the socket is presumed dead
 *  (Vercel Fluid Compute freezes instances between requests, so idle TCP
 *  sockets to the Supavisor pooler go stale WITHOUT any error, and the next
 *  query is sent into the void until the 300s function timeout). */
const STALE_SOCKET = "DB_STALE_SOCKET";

const isReadStatement = (sql: string) => /^\s*(select|with|explain|show|table)\b/i.test(sql);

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

  const { Pool } = await import("pg");
  // Serverless: many short-lived instances share ONE Supavisor pool.
  // Keep every instance's footprint tiny or the pool cap (free tier: 15)
  // is exhausted and new connections die with EMAXCONNSESSION (XX000).
  const QUERY_TIMEOUT_MS = Number(process.env.DB_QUERY_TIMEOUT_MS || 8_000);
  const EXEC_TIMEOUT_MS = Number(process.env.DB_EXEC_TIMEOUT_MS || 120_000);
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL as string,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: QUERY_TIMEOUT_MS, // server-side backstop for hung queries
    keepAlive: true,
  });
  // Official Vercel fix for Fluid Compute suspension: idle clients are
  // closed before the instance freezes, so sockets never go stale.
  try {
    const { attachDatabasePool } = await import("@vercel/functions");
    attachDatabasePool(pool);
  } catch {
    /* non-Vercel runtime — plain pool */
  }
  // Background client errors (destroyed sockets etc.) must not crash the
  // Node process — log and move on; the watchdog rebuilds on demand.
  pool.on("error", (e) => console.error("[db] idle pg client error:", e?.message));

  /** Destroy the pool: FIN frees the pinned pooler backends, and the
   *  singleton below is rebuilt on the next ensureDb() call. */
  function resetPgPool() {
    g.__tallaDb = undefined;
    g.__tallaReady = undefined;
    try {
      void pool.end();
    } catch {
      /* pool already dead */
    }
  }

  /** Race a query against a watchdog. On timeout the pool is destroyed
   *  (never reused) and the caller gets STALE_SOCKET so q() can retry. */
  function guard<T>(p: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watchdog = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(STALE_SOCKET));
        resetPgPool();
      }, ms);
    });
    return Promise.race([p, watchdog]).finally(() => clearTimeout(timer)) as Promise<T>;
  }

  const cleanParams = (params: unknown[]) => params.map((p) => (p === undefined ? null : p));

  return {
    async query<T = Record<string, unknown>>(q: string, params: unknown[] = []) {
      const res = await guard(
        pool.query(q, cleanParams(params) as any[]),
        QUERY_TIMEOUT_MS,
      );
      return res.rows as T[];
    },
    async exec(q: string) {
      // Multi-statement script (no parameters) → simple protocol →
      // pg returns one result per statement.
      const res = await guard(pool.query(q), EXEC_TIMEOUT_MS);
      return (Array.isArray(res) ? res : [res]) as unknown[];
    },
    async transaction<T>(fn: (tx: DbClient) => Promise<T>) {
      const client = await pool.connect();
      let destroyed = false;
      const guardQ = async <U>(sqlText: string, params: unknown[] = []): Promise<U[]> => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const watchdog = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              destroyed = true;
              client.release(new Error(STALE_SOCKET)); // destroy, never reuse
              reject(new Error(STALE_SOCKET));
            }, QUERY_TIMEOUT_MS);
          });
          const res = await Promise.race([
            client.query(sqlText, cleanParams(params) as any[]),
            watchdog,
          ]).finally(() => clearTimeout(timer));
          return res.rows as U[];
        } catch (e) {
          clearTimeout(timer);
          throw e;
        }
      };
      try {
        await guardQ("BEGIN");
        const result = await fn({
          query: guardQ,
          async exec(sqlText: string) {
            const res = await guardQ(sqlText);
            return (Array.isArray(res) ? res : [res]) as unknown[];
          },
          transaction<U>(innerFn: (t2: DbClient) => Promise<U>) {
            return fn(innerFn as unknown as DbClient);
          },
        } as DbClient);
        await guardQ("COMMIT");
        return result;
      } catch (e) {
        if (!destroyed) {
          try {
            await client.query("ROLLBACK");
          } catch {
            /* connection already dead */
          }
        }
        throw e;
      } finally {
        if (!destroyed) client.release();
      }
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
  try {
    return await db.query<T>(sql, params);
  } catch (e) {
    // Watchdog fired → pool destroyed and rebuilt. Transparently retry READS
    // once on the fresh client. Writes are never retried automatically (the
    // first execution may have reached the database).
    if (e instanceof Error && e.message === STALE_SOCKET && isReadStatement(sql)) {
      const fresh = await ensureDb();
      return fresh.query<T>(sql, params);
    }
    throw e;
  }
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
