/**
 * TALLA — one-off migration runner against DATABASE_URL (production
 * Supabase). Locally the app auto-migrates its embedded database on
 * first request; this script exists for Supabase SQL parity testing.
 *
 * Usage: DATABASE_URL="postgres://…" npm run db:migrate
 */
import * as fs from "node:fs";
import * as path from "node:path";
import postgres from "postgres";
import { loadEnv } from "./lib-env";

const FILES = [
  "001_schema.sql", "002_functions.sql", "003_rls.sql", "004_storage.sql",
  "005_reference_seed.sql", "006_admin_columns.sql", "007_admin_payment_status.sql",
  "008_supabase_grants.sql",
];

async function main() {
  loadEnv();
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required (load .env first). Locally the app auto-migrates.");
    process.exit(1);
  }
  const sql = postgres(process.env.DATABASE_URL, { prepare: false });
  const dir = path.resolve(process.cwd(), "db/migrations");
  await sql`CREATE TABLE IF NOT EXISTS _migrations (
    name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  for (const file of FILES) {
    const done = await sql`SELECT name FROM _migrations WHERE name = ${file}`;
    if (done.length > 0) { console.log(`= ${file} already applied`); continue; }
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    await sql.unsafe(text);
    await sql`INSERT INTO _migrations (name) VALUES (${file})`;
    console.log(`+ applied ${file}`);
  }
  await sql.end();
  console.log("done");
}

main().catch((e) => { console.error(e); process.exit(1); });
