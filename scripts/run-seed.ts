/**
 * TALLA — seed the catalog into a remote DATABASE_URL (Supabase).
 * Local dev seeds automatically on first request.
 *
 * Usage: DATABASE_URL="postgres://…" npm run db:seed
 */
import * as path from "node:path";
import postgres from "postgres";
import { loadEnv } from "./lib-env";

async function main() {
  loadEnv();
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required (load .env first). Locally the app auto-seeds.");
    process.exit(1);
  }
  process.chdir(path.resolve(process.cwd())); // ensure relative paths resolve
  const sql = postgres(process.env.DATABASE_URL, { prepare: false });
  const { seedCatalog } = await import("../src/lib/db/seed");
  await seedCatalog({
    query: async (q2: string, p: unknown[] = []) => (await sql.unsafe(q2, p as any[])) as any[],
    transaction: async <T,>(fn: (tx: any) => Promise<T>): Promise<T> =>
      (sql.begin(async (tx) =>
        fn({
          query: async (q2: string, p: unknown[] = []) => (await tx.unsafe(q2, p as any[])) as any[],
          transaction: (inner: (t2: any) => Promise<any>) => fn(inner),
        }),
      ) as unknown) as Promise<T>,
  } as any);
  await sql.end();
  console.log("catalog seeded");
}

main().catch((e) => { console.error(e); process.exit(1); });
