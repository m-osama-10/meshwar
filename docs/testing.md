# TALLA — Testing & QA checklist

Run through every item before launch. All items tested during development
with headless-browser end-to-end flows.

## Storefront

- [x] Home renders all DB-driven sections (hero, new arrivals, collections,
      promo, best sellers, categories, seasonal, story, testimonials, Instagram,
      newsletter) — order/visibility editable from admin
- [x] Shop: search (`q`), category (incl. children), collection, color, size,
      price range, in-stock, on-sale filters + 5 sort options + pagination
- [x] Product page: gallery with thumbnails + zoom, color-linked images,
      **add-to-cart disabled until color & size are chosen**,
      out-of-stock combos struck through and disabled,
      per-variant price overrides, size chart modal (cm), fabric/care blocks,
      related products
- [x] Cart: quantity ±, remove, per-item stock caps, unavailable-item warning,
      coupon apply/remove with localized errors, free-shipping progress hint
- [x] Checkout: guest + logged-in, Egypt phone validation, 27 governorates
      (disabled ones greyed), live shipping estimate + delivery days, COD fee,
      card option gated on Paymob credentials + admin toggle,
      terms checkbox **required server-side**
- [x] Order confirmation: order number, totals, COD amount note,
      timeline events, tracking number display
- [x] Order tracking lookup by order number
- [x] Account: profile edit, password change, address book (add/edit/delete/
      default, first address auto-default), order history, wishlist
- [x] Wishlist requires login; toggle from any product card/detail
- [x] Content pages: about, FAQ, shipping policy, returns, privacy, terms,
      contact form (rate-limited, stored in `contact_messages`)

## Commerce integrity

- [x] Prices always recomputed server-side (`place_order()`); client totals
      are preview only — a tampered client cannot change what is charged
- [x] Stock: order placed → `inventory.on_hand` decremented exactly once
      (verified 18 → 17), no phantom `reserved` residue
- [x] Oversell: `place_order()` locks inventory rows (`FOR UPDATE`) and
      raises `OUT_OF_STOCK:SKU:available` on insufficient quantity —
      mapped to a localized message and cart redirect
- [x] Coupons: expiry, usage limit, per-user limit, min-order enforced inside
      the same transaction (not only in the preview)
- [x] Cancel/return → inventory restored, sales count rolled back, payment
      marked refunded when paid (`update_order_status()`)

## Payments

- [x] COD end-to-end (order → confirmation → admin status flow → delivered)
- [x] Card with credentials: server initiates Paymob auth → order → payment
      key → iframe redirect; order stays `pending` until webhook
- [x] Webhook `POST /api/webhooks/paymob`: HMAC-SHA512 over the exact field
      order, `payment_events` idempotency (duplicate → 200 + `duplicate:true`),
      success → `mark_order_paid()`, failure → `payment_status='failed'`
- [x] No credentials: card option shows "قيد التفعيل", sandbox gateway only
      in `PAYMOB_TEST_MODE=true` + dev, disabled when credentials exist
- [x] Card numbers never touch our servers or logs (Paymob iframe only)

## Admin panel

- [x] Dashboard KPIs (revenue, orders, pending, delivered, customers, AOV)
      + 30-day revenue chart + status pie + low stock + top products +
      recent orders; date-range switch
- [x] Products: create (slug auto from EN name, conflict-safe), edit,
      archive/inactive/active quick-switch, bilingual fields, category +
      collections, tags, sale price validation (< regular), flags
- [x] Images: multi-upload (WebP convert + 400px thumb), set primary
      (auto-promote on delete), delete file + row, per-color association
- [x] Variants matrix: generate color×size combos, per-combo SKU (auto),
      stock, price override, active toggle; variants with order history are
      never hard-deleted
- [x] Orders: search/status/payment filters, detail with printable invoice
      (print CSS), status timeline, tracking number, manual COD confirm on
      delivery, cancel/return with restock confirm dialog, CSV export (UTF-8
      BOM for Excel Arabic)
- [x] Customers: search, order count + lifetime value, block/unblock,
      promote to admin (superadmin only, cannot self-deactivate)
- [x] Coupons: create/edit/delete, percent/fixed/free-shipping, limits
- [x] Shipping: per-governorate fee, free threshold, COD fee, days,
      enable/disable — instant effect on storefront checkout
- [x] Content: banners CRUD with upload, homepage sections reorder/hide
      (applies to storefront immediately)
- [x] Reviews moderation (approve → rating aggregates refresh via trigger)
- [x] Settings: identity, announcement bar, contact/socials, payment toggles,
      free-ship threshold, COD fee — Paymob credential guidance shown

## Security

- [x] `/admin` unauthenticated → redirect to login; non-admin logged-in user
      → server layout redirect (not just middleware)
- [x] All admin server actions re-check role (`requireAdmin()`) — calling an
      action without an admin session fails regardless of UI
- [x] RLS policies active in Supabase (`003_rls.sql`): anon → active catalog
      only; customer rows visible to owner only; admin content management
      behind role checks
- [x] `.env` gitignored; service keys never in client bundles (only
      `NEXT_PUBLIC_*` reach the browser)
- [x] Rate limits: login 8/min, register 6/h, checkout 10/min, contact 3/h,
      newsletter 3/h, reviews 5/h
- [x] Uploads: type allowlist (jpeg/png/webp/avif), 8MB cap, sharp re-encode
      (strips metadata), server-side only
- [x] Sessions: HttpOnly, SameSite=Lax, Secure in production, 30-day JWT

## Localization & responsive

- [x] `/ar` default → RTL everywhere incl. admin; logical CSS properties
      (start/end) throughout — no mirrored-layout bugs
- [x] `/en` → LTR, same feature parity, all strings from `en.ts`
- [x] Language switcher preserves the current path
- [x] Mobile: nav drawer, filters slide-over, sticky checkout summary,
      printable invoice, tested at 390px viewport
