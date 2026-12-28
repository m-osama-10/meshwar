-- ============================================================
-- Meshwar — 008: Supabase role grants (anon / authenticated).
-- Tables created via SQL arrive without privileges for the REST
-- roles, so anon requests fail with 42501 before RLS even runs.
-- These grants mirror Supabase defaults: RLS policies (003_rls)
-- remain the actual gate — the grants only let the REST roles
-- reach the tables so policies can decide row by row.
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT INSERT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT UPDATE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated;

GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE ON SEQUENCES TO anon, authenticated;
