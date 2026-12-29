# Deploy Meshwar to Vercel + Supabase

The database is already live on Supabase (migrated + seeded, images in
Storage). What remains is pointing Vercel at it.

## 1. Import the repo

1. https://vercel.com → **Add New… → Project**
2. Import `m-osama-10/meshwar` (main branch)
3. Framework Preset: **Next.js** (auto-detected) — build command/defaults stay as-is
4. **Do NOT deploy yet** — first add the environment variables below.

## 2. Environment variables

Set these in **Project → Settings → Environment Variables** (Production +
Preview). Copy the values from your local `.env.local` — they are NOT in
git.

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres.<ref>:<password>@aws-1-eu-west-1.pooler.supabase.com:6543/postgres` | Supabase **transaction pooler** (project region: eu-west-1) |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | public, safe in browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_…` | public key |
| `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_…` | **server-only** — uploads to Storage |
| `SESSION_SECRET` | 64 hex chars | admin/customer session signing |
| `SITE_URL` | `https://<your-domain>` | canonical URLs, sitemap, emails |
| `NEXT_PUBLIC_SITE_URL` | `https://<your-domain>` | same value |
| `PAYMOB_TEST_MODE` | `true` | until real Paymob credentials are set |
| `PAYMOB_API_KEY` / `PAYMOB_INTEGRATION_ID` / `PAYMOB_IFRAME_ID` / `PAYMOB_HMAC_SECRET` | (later) | enables real card payments; then toggle "Card" in admin settings |

Optional: `RESEND_API_KEY` + `EMAIL_FROM` for transactional email;
`NEXT_PUBLIC_META_PIXEL_ID` / `NEXT_PUBLIC_GA_ID` for analytics.

## 3. Region (recommended)

Supabase project runs in **AWS eu-west-1 (Ireland)**. In
Project → Settings → Functions → Function Region pick **dub1 (Dublin)**
for the lowest DB latency.

## 4. Deploy

Deploy, then open the preview URL — `/ar` (default, RTL) and `/en`.

## 5. First verification checklist

- [ ] Home renders with images (they load from `…supabase.co/storage/v1/object/public/…`)
- [ ] Product → choose color + size → add to cart
- [ ] Checkout (COD) → order confirmation with order number
- [ ] Admin (`/{locale}/admin`, seeded account) → Orders → change status,
      mark paid, revert paid → unpaid (confirm dialog appears)
- [ ] Admin → Settings → edit address/phone → save → success toast

## 6. Admin account

Seeded on the Supabase DB during migration: `admin@meshwar.eg` with the
password from `SEED_ADMIN_PASSWORD` (the one used when seeding — not
stored in the repo). Change it from Admin → Account after go-live.

## 7. Custom domain

Project → Settings → Domains → add your domain, then point DNS:
- apex: `A 76.76.21.21`
- www: `CNAME cname.vercel-dns.com`
Set `SITE_URL`/`NEXT_PUBLIC_SITE_URL` to the final domain and redeploy.

## Notes

- **Supabase free tier pauses after ~1 week of inactivity** — a store
  with regular traffic stays awake; if paused, restore from the Supabase
  dashboard.
- Migrations are **not** run at runtime. After changing
  `db/migrations/*.sql`, apply them with:
  `DATABASE_URL="…" npm run db:migrate`
- Re-seed the catalog anytime (idempotent): `DATABASE_URL="…" npm run db:seed`
  (add `SEED_DEMO_ORDERS=true` only for demo data).

## 8. Database driver notes (Vercel Fluid Compute)

- Production uses **node-postgres (pg)** over the Supabase **transaction
  pooler** (`:6543`) with `@vercel/functions` **attachDatabasePool**.
- Why: Fluid Compute freezes instances between requests and idle TCP
  sockets to the pooler die **silently** — the next query then hangs until
  the 300s function timeout. postgres.js is **not** supported by
  attachDatabasePool and exhibited exactly those hangs; pg closes idle
  clients before suspension, so stale sockets never happen.
- Second line of defence: every query races an 8s watchdog
  (`DB_QUERY_TIMEOUT_MS`); on timeout the pool is destroyed and rebuilt,
  and read statements are retried once on the fresh client.
