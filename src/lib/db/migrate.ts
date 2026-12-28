/**
 * Local (PGlite) migration runner.
 * Applies 001_schema, 002_functions, 005_reference_seed.
 * (003_rls + 004_storage are Supabase-specific and run in the
 * Supabase SQL editor — see docs/supabase-setup.md.)
 */
import { promises as fs } from "node:fs";
import * as path from "node:path";
import type { DbClient } from "./index";

const MIGRATION_FILES = ["001_schema.sql", "002_functions.sql", "005_reference_seed.sql", "006_admin_columns.sql", "007_admin_payment_status.sql"];
const SEED_MARKER = "seed:catalog-v1";

async function migrationDir(): Promise<string> {
  const candidates = [
    path.resolve(process.cwd(), "db/migrations"),
    path.resolve(process.cwd(), "../db/migrations"),
    path.resolve(process.cwd(), "../../db/migrations"),
  ];
  for (const c of candidates) {
    try {
      await fs.access(c);
      return c;
    } catch {
      /* try next */
    }
  }
  throw new Error("db/migrations directory not found");
}

export async function runLocalMigrations(db: DbClient, { seed = true } = {}): Promise<void> {
  const dir = await migrationDir();

  await db.query(`CREATE TABLE IF NOT EXISTS _migrations (
    name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);

  for (const file of MIGRATION_FILES) {
    const done = await db.query<{ name: string }>(`SELECT name FROM _migrations WHERE name = $1`, [file]);
    if (done.length > 0) continue;
    const sqlText = await fs.readFile(path.join(dir, file), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(sqlText);
      await tx.query(`INSERT INTO _migrations (name) VALUES ($1)`, [file]);
    });
    console.log(`[db] applied migration ${file}`);
  }

  if (seed) {
    const done = await db.query<{ name: string }>(`SELECT name FROM _migrations WHERE name = $1`, [SEED_MARKER]);
    if (done.length === 0) {
      const { seedCatalog } = await import("./seed");
      await seedCatalog(db);
      await db.query(`INSERT INTO _migrations (name) VALUES ($1)`, [SEED_MARKER]);
      console.log(`[db] catalog seeded`);
    }
  }
}
