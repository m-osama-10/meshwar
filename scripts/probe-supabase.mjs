/**
 * Probe Supabase connectivity: direct connection + session/transaction
 * pooler across regions, to find the working DATABASE_URL.
 * Usage: node scripts/probe-supabase.mjs  (env from .env/.env.local)
 */
import { readFileSync, existsSync } from "node:fs";

function loadEnv() {
  for (const [f, force] of [[".env", false], [".env.local", true]]) {
    if (!existsSync(f)) continue;
    for (const rawLine of readFileSync(f, "utf8").split("\n")) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq < 1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (force || !(key in process.env)) process.env[key] = value;
    }
  }
}
loadEnv();

const { URL } = globalThis;
// Extract password from the direct URL in env or the literal one used at creation
const PROJECT_REF = "gblxpxovdjzngftmcmcz";
const PASSWORD = process.env.SUPABASE_DB_PASSWORD || (() => {
  const m = (process.env.DATABASE_URL || "").match(/:\/\/[^:]+:([^@]+)@/);
  return m ? m[1] : null;
})();
if (!PASSWORD) { console.error("No DB password found"); process.exit(1); }

const REGIONS = [
  "eu-central-1", "eu-west-1", "eu-west-2", "eu-west-3", "eu-north-1",
  "us-east-1", "us-east-2", "us-west-1", "us-west-2",
  "ap-southeast-1", "ap-southeast-2", "ap-northeast-1", "ap-northeast-2",
  "ap-south-1", "ca-central-1", "sa-east-1",
];

const postgres = (await import("postgres")).default;

async function tryConnect(label, url, opts = {}) {
  const sql = postgres(url, { max: 1, connect_timeout: 8, idle_timeout: 1, prepare: false, ...opts });
  const started = Date.now();
  try {
    const rows = await sql`select current_database() as db, current_user as usr, version() as v`;
    const ms = Date.now() - started;
    console.log(`OK   ${label}  (${ms}ms)  db=${rows[0].db} user=${rows[0].usr}`);
    await sql.end({ timeout: 3 });
    return true;
  } catch (e) {
    const msg = String(e?.message ?? e).slice(0, 120).replace(/\n/g, " ");
    console.log(`FAIL ${label}  ${msg}`);
    try { await sql.end({ timeout: 2 }); } catch {}
    return false;
  }
}

console.log("== 1. direct connection (db.<ref>.supabase.co:5432, IPv6?) ==");
const directOk = await tryConnect(
  "direct",
  `postgresql://postgres:${PASSWORD}@db.${PROJECT_REF}.supabase.co:5432/postgres`,
  { ssl: "require" },
);

console.log("\n== 2. pooler regions (aws-0-<region>.pooler.supabase.com) ==");
let found = null;
for (const region of REGIONS) {
  const host = `aws-0-${region}.pooler.supabase.com`;
  const ok = await tryConnect(
    `session :5432 ${region}`,
    `postgresql://postgres.${PROJECT_REF}:${PASSWORD}@${host}:5432/postgres`,
    { ssl: "require" },
  );
  if (ok) { found = region; break; }
}

if (found) {
  console.log(`\n== 3. transaction pooler :6543 in ${found} ==`);
  await tryConnect(
    "transaction :6543",
    `postgresql://postgres.${PROJECT_REF}:${PASSWORD}@aws-0-${found}.pooler.supabase.com:6543/postgres`,
    { ssl: "require" },
  );
  console.log(`\nRESULT region=${found}`);
  console.log(`SESSION_URL=postgresql://postgres.${PROJECT_REF}:${PASSWORD}@aws-0-${found}.pooler.supabase.com:5432/postgres`);
  console.log(`TX_URL=postgresql://postgres.${PROJECT_REF}:${PASSWORD}@aws-0-${found}.pooler.supabase.com:6543/postgres`);
} else {
  console.log("\nRESULT region=NOT_FOUND direct=" + (directOk ? "works" : "fails"));
}
