# TALLA | طَلّة — Fashion E-commerce Platform

**إطلالة تشبهك — A Look That Feels Like You**

Production-ready e-commerce platform for the Egyptian fashion brand TALLA.
Next.js 15 (App Router, TypeScript) + PostgreSQL (Supabase in production) +
Paymob card payments + Cash on Delivery. Full Arabic (RTL) / English (LTR)
localization with Arabic as the default language.

---

## Quick start (local development)

```bash
npm install
cp .env.example .env      # local defaults already work out of the box
npm run dev               # http://localhost:3000 → /ar
```

With **no** `DATABASE_URL`, the app boots an embedded PostgreSQL
([PGlite](https://github.com/electric-sql/pglite)) persisted under `.db-data/`
and auto-applies all migrations + demo seed on the first request:

- 16 bilingual products, color/size variants with per-combination inventory
- 27 Egyptian governorate shipping rates
- Legal/content pages, banners, homepage sections, coupons (`WELCOME10`, `SUMMER15`)
- 30 days of demo orders for the dashboard
- Dev accounts (seed): **admin@talla.eg / Talla2026!** (superadmin) and **sara@example.com / Customer2026!**

Images are served through `/api/files/*` from `.dev-uploads/` in dev;
in production they live in **Supabase Storage** (see below).

## Production (Supabase)

1. Create a Supabase project.
2. In the SQL editor run, in order: `db/migrations/001_schema.sql`,
   `002_functions.sql`, `003_rls.sql`, `004_storage.sql`,
   `005_reference_seed.sql` (or `DATABASE_URL=... npm run db:migrate`).
3. Set env vars (see `.env.example`):
   - `DATABASE_URL` — Supabase **transaction pooler** connection string
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` — server only; uploads + admin storage ops
4. Seed the catalog into Supabase: `DATABASE_URL=... npm run db:seed`
   (this re-runs `seedCatalog` — product images should then be uploaded to
   the `products` bucket; the seed inserts rows only on the local driver and
   skips image conversion in production).
5. Create an admin user: sign up through the UI, then in Supabase SQL:
   `UPDATE profiles SET role='superadmin' WHERE email='you@...'`.

### Storage buckets

`004_storage.sql` creates `products`, `banners`, `avatars`, `site` with
public read + admin-only write policies. Uploads go exclusively through the
server (`src/lib/storage.ts`, service-role client); the browser never talks
to Storage directly and never sees the service key.

## Payments (Paymob)

- `PAYMOB_API_KEY`, `PAYMOB_INTEGRATION_ID`, `PAYMOB_IFRAME_ID`,
  `PAYMOB_HMAC_SECRET` from the Paymob dashboard.
- Flow: server initiates auth → order → payment key → Paymob iframe redirect.
  The webhook `POST /api/webhooks/paymob` verifies HMAC-SHA512 over the
  documented field order, deduplicates via `payment_events`, and marks orders
  paid through the `mark_order_paid()` DB function. **Client payment success
  messages are never trusted.**
- With `PAYMOB_TEST_MODE=true` and no credentials, checkout card option
  routes to a clearly-labelled local sandbox page (`/api/payments/test-gateway`)
  that exercises the same paid-path. It is disabled whenever real credentials
  exist. COD is always available and production-safe.

## Deploy

### Vercel (recommended)

1. Push the repo to GitHub. Do **not** commit `.env` (gitignored).
2. Import to Vercel, add all env vars from `.env.example`.
3. Build command `npm run build`, no extra config needed
   (`serverExternalPackages` already handles PGlite; in production
   DATABASE_URL is set so PGlite is never loaded).
4. Point `NEXT_PUBLIC_SITE_URL` to the domain. Paymob dashboard:
   set the transaction callback to `https://<domain>/api/webhooks/paymob`.

### VPS + Docker

```bash
docker build -t talla .
docker run -d --env-file .env.production -p 3000:3000 talla
```

Use a reverse proxy (nginx/Caddy) for TLS. Run migrations once against
Supabase before the first deploy.

## Security model

- **RLS everywhere** (`003_rls.sql`): customers see only their own rows;
  anonymous users see only active catalog; only admins manage content.
  Service-side code runs as `service_role`; user-facing queries use the
  anon/authenticated roles or explicit server checks.
- Admin UI is protected by middleware (cookie presence) **plus** a server
  layout check **plus** per-action `requireAdmin()` — never by routing alone.
- Prices, stock and totals are recomputed server-side/DB-side
  (`place_order()` locks inventory rows with `FOR UPDATE`; overselling is
  impossible even under concurrent checkouts).
- Egypt phone validation (`010/011/012/015`) on every entry point.
- Rate limits on login/register/checkout/contact/newsletter/reviews.
- Sessions: HttpOnly SameSite cookie, JWT (HS256) via `jose`; passwords
  hashed with scrypt (dev provider) or Supabase Auth (production provider).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:migrate` | Apply SQL migrations to `DATABASE_URL` (Supabase) |
| `npm run db:seed` | Seed catalog into `DATABASE_URL` (Supabase) |

## Project structure

```
db/migrations/          SQL migrations (schema, functions, RLS, storage, seed)
db/seed-images/         Dev seed images (converted to webp on boot)
src/app/[locale]/(store)/   Storefront: home, shop, product, cart, checkout,
                            account, wishlist, orders, content pages
src/app/[locale]/(admin)/admin/  Admin panel (dashboard, products, orders,
                            customers, coupons, shipping, content, reviews, settings)
src/app/actions/        Server actions (auth, cart, checkout, admin, engagement)
src/app/api/            Files, search, Paymob webhook, CSV export, test gateway
src/components/         UI components (store, admin, auth, brand, ui)
src/lib/                db, catalog, cart, orders, payments, storage, i18n, auth
src/messages/           ar.ts / en.ts dictionaries (must mirror each other)
```

## Testing checklist (pre-launch)

See `docs/testing.md` for the 24-point acceptance checklist — browse/search,
filters, variant selection blocking, cart mutations, coupons, guest checkout,
inventory decrement, oversell prevention, COD + card (test mode), webhook
signature verification, admin CRUD, image upload/replace/delete, unauthorized
access prevention, RTL/LTR, mobile.
