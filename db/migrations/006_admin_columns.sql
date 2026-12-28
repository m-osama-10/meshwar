-- ============================================================
-- Meshwar — 006: add missing audit columns used by the admin panel.
--
-- Several admin UPDATE statements stamp `updated_at = now()` on
-- tables that lacked the column, which made these features fail
-- with "column ... does not exist":
--   • coupon edit / deactivate
--   • shipping-rate save
--   • banner save
--   • homepage-section enable/sort
--   • review moderation
--   • product variant update (product editor)
-- Idempotent: safe to run on any existing database.
-- ============================================================

ALTER TABLE coupons           ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE shipping_rates    ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE banners           ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE homepage_sections ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE reviews           ADD COLUMN IF NOT EXISTS updated_at timestamptz;
ALTER TABLE product_variants  ADD COLUMN IF NOT EXISTS updated_at timestamptz;
