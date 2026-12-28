-- ============================================================
-- Meshwar — Supabase Storage buckets + policies.
-- Buckets: products (public read), banners (public read),
-- avatars (restricted). Admin-only writes.
-- Run in the Supabase SQL editor (storage schema is Supabase-
-- specific; skipped automatically on local dev databases).
-- ============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('products', 'products', true, 8388608,
   ARRAY['image/jpeg','image/png','image/webp','image/avif']),
  ('banners',  'banners',  true, 10485760,
   ARRAY['image/jpeg','image/png','image/webp','image/avif']),
  ('site',     'site',     true, 10485760,
   ARRAY['image/jpeg','image/png','image/webp','image/avif']),
  ('avatars',  'avatars',  false, 2097152,
   ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read for products, banners & site imagery
DROP POLICY IF EXISTS "public read products" ON storage.objects;
CREATE POLICY "public read products" ON storage.objects FOR SELECT
  USING (bucket_id IN ('products','banners','site'));

-- Admin-only write/delete on products & banners
DROP POLICY IF EXISTS "admin write products" ON storage.objects;
CREATE POLICY "admin write products" ON storage.objects FOR ALL
  USING (bucket_id IN ('products','banners') AND is_admin())
  WITH CHECK (bucket_id IN ('products','banners') AND is_admin());

-- Avatars: owner read/write, admin all
DROP POLICY IF EXISTS "avatar owner read" ON storage.objects;
CREATE POLICY "avatar owner read" ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars' AND (auth.uid()::text = (storage.foldername(name))[1] OR is_admin()));

DROP POLICY IF EXISTS "avatar owner write" ON storage.objects;
CREATE POLICY "avatar owner write" ON storage.objects FOR ALL
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
