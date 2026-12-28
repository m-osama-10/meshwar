-- ============================================================
-- Meshwar — Row Level Security (defense in depth for any direct
-- PostgREST access). The Next.js server uses a privileged
-- server-side connection and enforces authorization in code;
-- these policies protect client-side (anon/authenticated) access.
-- ============================================================

CREATE OR REPLACE FUNCTION auth_role() RETURNS text AS $$
  SELECT COALESCE(
    (SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1),
    'guest'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean AS $$
  SELECT auth_role() IN ('admin','superadmin');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

ALTER TABLE profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections         ENABLE ROW LEVEL SECURITY;
ALTER TABLE products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE colors              ENABLE ROW LEVEL SECURITY;
ALTER TABLE sizes               ENABLE ROW LEVEL SECURITY;
ALTER TABLE size_charts         ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images      ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants    ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory           ENABLE ROW LEVEL SECURITY;
ALTER TABLE carts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items          ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlists           ENABLE ROW LEVEL SECURITY;
ALTER TABLE wishlist_items      ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons             ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_usages       ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipping_rates      ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments            ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews             ENABLE ROW LEVEL SECURITY;
ALTER TABLE banners             ENABLE ROW LEVEL SECURITY;
ALTER TABLE homepage_sections   ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings      ENABLE ROW LEVEL SECURITY;
ALTER TABLE pages               ENABLE ROW LEVEL SECURITY;
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens  ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages    ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_outbox        ENABLE ROW LEVEL SECURITY;

-- profiles: own row only; admins read all
CREATE POLICY profiles_self_select ON profiles FOR SELECT
  USING (id = auth.uid() OR is_admin());
CREATE POLICY profiles_self_update ON profiles FOR UPDATE
  USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND role = (SELECT role FROM profiles WHERE id = auth.uid()));
CREATE POLICY profiles_admin_all ON profiles FOR ALL
  USING (is_admin()) WITH CHECK (is_admin());

-- addresses: own
CREATE POLICY addresses_own ON addresses FOR ALL
  USING (profile_id = auth.uid()) WITH CHECK (profile_id = auth.uid());

-- catalog: public read of active, admin write
CREATE POLICY categories_public_read ON categories FOR SELECT USING (is_active = true OR is_admin());
CREATE POLICY categories_admin_write ON categories FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY collections_public_read ON collections FOR SELECT USING (is_active = true OR is_admin());
CREATE POLICY collections_admin_write ON collections FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY products_public_read ON products FOR SELECT USING (status = 'active' OR is_admin());
CREATE POLICY products_admin_write ON products FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY ptrans_public_read ON product_translations FOR SELECT USING (true);
CREATE POLICY ptrans_admin_write ON product_translations FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY pc_public_read ON product_collections FOR SELECT USING (true);
CREATE POLICY pc_admin_write ON product_collections FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY colors_public_read ON colors FOR SELECT USING (true);
CREATE POLICY colors_admin_write ON colors FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY sizes_public_read ON sizes FOR SELECT USING (true);
CREATE POLICY sizes_admin_write ON sizes FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY sizecharts_public_read ON size_charts FOR SELECT USING (true);
CREATE POLICY sizecharts_admin_write ON size_charts FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY pimages_public_read ON product_images FOR SELECT USING (true);
CREATE POLICY pimages_admin_write ON product_images FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY pvariants_public_read ON product_variants FOR SELECT USING (is_active = true OR is_admin());
CREATE POLICY pvariants_admin_write ON product_variants FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY inventory_admin_all ON inventory FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- carts/wishlists: server-managed; owners read own carts
CREATE POLICY carts_owner ON carts FOR SELECT USING (profile_id = auth.uid() OR is_admin());
CREATE POLICY cart_items_owner ON cart_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM carts c WHERE c.id = cart_id AND (c.profile_id = auth.uid() OR is_admin())));

CREATE POLICY wishlists_own ON wishlists FOR ALL USING (profile_id = auth.uid()) WITH CHECK (profile_id = auth.uid());
CREATE POLICY wishlist_items_own ON wishlist_items FOR ALL
  USING (EXISTS (SELECT 1 FROM wishlists w WHERE w.profile_id = auth.uid() AND w.profile_id = wishlist_id))
  WITH CHECK (wishlist_id = auth.uid());

-- coupons: public may validate active ones (client-side check), admin writes
CREATE POLICY coupons_public_read ON coupons FOR SELECT USING (is_active = true OR is_admin());
CREATE POLICY coupons_admin_write ON coupons FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY coupon_usages_admin ON coupon_usages FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- shipping rates: public read enabled ones
CREATE POLICY shipping_public_read ON shipping_rates FOR SELECT USING (is_enabled = true OR is_admin());
CREATE POLICY shipping_admin_write ON shipping_rates FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- orders: customer sees own, admin sees all. Inserts happen via
-- place_order() SECURITY DEFINER (server-side).
CREATE POLICY orders_owner_read ON orders FOR SELECT
  USING (profile_id = auth.uid() OR (profile_id IS NULL AND false) OR is_admin());
CREATE POLICY orders_admin_all ON orders FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY order_items_owner_read ON order_items FOR SELECT
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND (o.profile_id = auth.uid() OR is_admin())));
CREATE POLICY order_items_admin ON order_items FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY order_events_read ON order_events FOR SELECT
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND (o.profile_id = auth.uid() OR is_admin())));
CREATE POLICY payments_owner_read ON payments FOR SELECT
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND (o.profile_id = auth.uid() OR is_admin())));
CREATE POLICY payments_admin ON payments FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY payment_events_admin ON payment_events FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- reviews: public reads approved; authenticated can insert pending; admin manages
CREATE POLICY reviews_public_read ON reviews FOR SELECT USING (is_approved = true OR is_admin());
CREATE POLICY reviews_insert_auth ON reviews FOR INSERT WITH CHECK (is_approved = false);
CREATE POLICY reviews_admin_all ON reviews FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- banners / homepage: public read active, admin write
CREATE POLICY banners_public_read ON banners FOR SELECT USING (is_active = true OR is_admin());
CREATE POLICY banners_admin_write ON banners FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY sections_public_read ON homepage_sections FOR SELECT USING (true);
CREATE POLICY sections_admin_write ON homepage_sections FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- store settings / pages: public read, admin write
CREATE POLICY settings_public_read ON store_settings FOR SELECT USING (true);
CREATE POLICY settings_admin_write ON store_settings FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY pages_public_read ON pages FOR SELECT USING (is_published = true OR is_admin());
CREATE POLICY pages_admin_write ON pages FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- newsletter / contact: anonymous insert only, admin read
CREATE POLICY newsletter_insert ON newsletter_subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY newsletter_admin_read ON newsletter_subscribers FOR ALL USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY contact_insert ON contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY contact_admin_all ON contact_messages FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- sensitive: server/admin only
CREATE POLICY prt_server_only ON password_reset_tokens FOR ALL USING (false) WITH CHECK (false);
CREATE POLICY outbox_admin ON email_outbox FOR ALL USING (is_admin()) WITH CHECK (is_admin());
