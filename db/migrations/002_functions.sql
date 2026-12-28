-- ============================================================
-- Meshwar — Functions: triggers, atomic order placement, inventory ops
-- ============================================================

-- updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','addresses','categories','collections','products',
    'product_variants','inventory','carts','orders','payments','pages','store_settings']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated ON %I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_updated BEFORE UPDATE ON %I
                    FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END $$;

-- ============================================================
-- place_order: THE single entry point for creating orders.
-- Atomic: validates stock with row locks, recomputes ALL prices
-- server-side (never trusts client), applies coupon, shipping,
-- deducts inventory, clears cart. Prevents overselling.
-- ============================================================
CREATE OR REPLACE FUNCTION place_order(
  p_cart_token      text,
  p_profile_id      uuid,
  p_customer        jsonb,   -- {full_name,email,phone,governorate,city,address_line,notes,locale}
  p_payment_method  text,    -- 'cod' | 'card'
  p_coupon_code     text
) RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
  v_cart           carts%ROWTYPE;
  v_settings       store_settings%ROWTYPE;
  v_rate           shipping_rates%ROWTYPE;
  v_coupon         coupons%ROWTYPE;
  v_coupon_ok      boolean := false;
  v_free_ship_coupon boolean := false;
  v_discount       numeric(10,2) := 0;
  v_shipping_fee   numeric(10,2) := 0;
  v_cod_fee        numeric(10,2) := 0;
  v_subtotal       numeric(10,2) := 0;
  v_grand_total    numeric(10,2) := 0;
  v_order_id       uuid;
  v_order_number   text;
  v_item           record;
  v_available      integer;
  v_unit           numeric(10,2);
  v_line_total     numeric(10,2);
  v_coupon_applies boolean;
  v_rand           text;
BEGIN
  -- 1. Lock the cart
  SELECT * INTO v_cart FROM carts WHERE token = p_cart_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CART_NOT_FOUND';
  END IF;
  IF EXISTS (SELECT 1 FROM cart_items WHERE cart_id = v_cart.id) = false THEN
    RAISE EXCEPTION 'CART_EMPTY';
  END IF;

  SELECT * INTO v_settings FROM store_settings WHERE id = 1;
  IF v_settings.id IS NULL THEN
    RAISE EXCEPTION 'STORE_NOT_CONFIGURED';
  END IF;

  -- 2. Governorate shipping rate
  SELECT * INTO v_rate FROM shipping_rates
   WHERE governorate = p_customer->>'governorate' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'GOVERNORATE_UNKNOWN';
  END IF;
  IF v_rate.is_enabled = false THEN
    RAISE EXCEPTION 'GOVERNORATE_DISABLED';
  END IF;

  -- 3. Load items with locked inventory, compute prices from DB
  CREATE TEMP TABLE _order_calc ON COMMIT DROP AS
    SELECT ci.variant_id, ci.quantity,
           pv.product_id, pv.sku,
           COALESCE(pv.price_override, p.sale_price, p.regular_price) AS unit_price,
           p.name_en, p.name_ar, p.slug,
           c.name_en AS color_en, c.name_ar AS color_ar,
           s.name_en AS size_en, s.name_ar AS size_ar,
           img.path AS image_path,
           inv.on_hand, inv.reserved
    FROM cart_items ci
    JOIN product_variants pv ON pv.id = ci.variant_id
    JOIN products p ON p.id = pv.product_id
    LEFT JOIN colors c ON c.id = pv.color_id
    LEFT JOIN sizes s ON s.id = pv.size_id
    LEFT JOIN LATERAL (
      SELECT path FROM product_images
      WHERE product_images.product_id = p.id AND is_primary
      ORDER BY sort_order LIMIT 1
    ) img ON true
    JOIN inventory inv ON inv.variant_id = pv.id
    WHERE ci.cart_id = v_cart.id
    ORDER BY ci.variant_id
    FOR UPDATE OF inv;

  -- 4. Validate stock (atomic — prevents overselling under concurrency)
  FOR v_item IN SELECT * FROM _order_calc LOOP
    v_available := v_item.on_hand - v_item.reserved;
    IF v_item.quantity > v_available THEN
      RAISE EXCEPTION 'OUT_OF_STOCK:%:%', v_item.sku, v_available;
    END IF;
  END LOOP;

  -- 5. Subtotal
  SELECT COALESCE(SUM(quantity * unit_price), 0) INTO v_subtotal FROM _order_calc;

  -- 6. Coupon (server-side validation)
  IF p_coupon_code IS NOT NULL AND length(trim(p_coupon_code)) > 0 THEN
    SELECT * INTO v_coupon FROM coupons
     WHERE upper(code) = upper(trim(p_coupon_code)) AND is_active FOR UPDATE;
    IF FOUND THEN
      v_coupon_ok := true;
      IF v_coupon.starts_at IS NOT NULL AND now() < v_coupon.starts_at THEN v_coupon_ok := false; END IF;
      IF v_coupon.ends_at IS NOT NULL AND now() > v_coupon.ends_at THEN v_coupon_ok := false; END IF;
      IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN v_coupon_ok := false; END IF;
      IF v_coupon.max_uses_per_user IS NOT NULL AND p_profile_id IS NOT NULL THEN
        IF (SELECT count(*) FROM coupon_usages cu
            WHERE cu.coupon_id = v_coupon.id AND cu.profile_id = p_profile_id)
           >= v_coupon.max_uses_per_user THEN v_coupon_ok := false;
        END IF;
      END IF;
      IF v_coupon.min_order_amount > v_subtotal THEN
        RAISE EXCEPTION 'COUPON_MIN_ORDER:%', v_coupon.min_order_amount;
      END IF;
      IF v_coupon_ok THEN
        v_free_ship_coupon := (v_coupon.type = 'free_shipping');
        IF v_coupon.type = 'percent' THEN
          v_discount := round(v_subtotal * v_coupon.value / 100.0, 2);
        ELSIF v_coupon.type = 'fixed' THEN
          v_discount := LEAST(v_coupon.value, v_subtotal);
        END IF;
      ELSE
        RAISE EXCEPTION 'COUPON_INVALID';
      END IF;
    ELSE
      RAISE EXCEPTION 'COUPON_INVALID';
    END IF;
  END IF;

  -- 7. Shipping fee
  IF v_free_ship_coupon THEN
    v_shipping_fee := 0;
  ELSE
    v_shipping_fee := v_rate.fee;
    IF v_rate.free_threshold IS NOT NULL AND (v_subtotal - v_discount) >= v_rate.free_threshold THEN
      v_shipping_fee := 0;
    END IF;
    IF v_settings.default_free_threshold IS NOT NULL AND (v_subtotal - v_discount) >= v_settings.default_free_threshold THEN
      v_shipping_fee := 0;
    END IF;
  END IF;

  -- 8. COD fee
  IF p_payment_method = 'cod' THEN
    v_cod_fee := COALESCE(NULLIF(v_rate.cod_fee, 0), v_settings.cod_fee, 0);
  END IF;

  v_grand_total := v_subtotal - v_discount + v_shipping_fee + v_cod_fee;

  -- 9. Order number
  v_rand := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  v_order_number := 'TLL-' || to_char(now(), 'YYMMDD') || '-' || v_rand;

  -- 10. Insert order
  INSERT INTO orders (
    order_number, profile_id, email, customer_name, phone, governorate, city,
    address_line, notes, locale, subtotal, discount_total, shipping_fee, cod_fee,
    grand_total, coupon_id, payment_method, payment_status, status
  ) VALUES (
    v_order_number, p_profile_id,
    lower(p_customer->>'email'), p_customer->>'full_name', p_customer->>'phone',
    p_customer->>'governorate', p_customer->>'city', p_customer->>'address_line',
    p_customer->>'notes',
    COALESCE(p_customer->>'locale', 'ar'),
    v_subtotal, v_discount, v_shipping_fee, v_cod_fee, v_grand_total,
    CASE WHEN v_coupon_ok THEN v_coupon.id END,
    p_payment_method,
    CASE WHEN p_payment_method = 'cod' THEN 'unpaid' ELSE 'pending' END,
    CASE WHEN p_payment_method = 'cod' THEN 'pending' ELSE 'pending' END
  ) RETURNING id INTO v_order_id;

  -- 11. Insert items + deduct inventory atomically
  FOR v_item IN SELECT * FROM _order_calc LOOP
    INSERT INTO order_items (
      order_id, product_id, variant_id, product_name_en, product_name_ar, sku,
      color_en, color_ar, size_en, size_ar, image_path, quantity, unit_price, line_total
    ) VALUES (
      v_order_id, v_item.product_id, v_item.variant_id,
      v_item.name_en, v_item.name_ar, v_item.sku,
      v_item.color_en, v_item.color_ar, v_item.size_en, v_item.size_ar,
      v_item.image_path, v_item.quantity, v_item.unit_price,
      round(v_item.quantity * v_item.unit_price, 2)
    );

    UPDATE inventory
       SET on_hand = on_hand - v_item.quantity,
           updated_at = now()
     WHERE variant_id = v_item.variant_id;

    UPDATE products SET sales_count = sales_count + v_item.quantity
     WHERE id = v_item.product_id;
  END LOOP;

  -- 12. Coupon usage bookkeeping
  IF v_coupon_ok THEN
    INSERT INTO coupon_usages (coupon_id, order_id, profile_id)
    VALUES (v_coupon.id, v_order_id, p_profile_id);
    UPDATE coupons SET used_count = used_count + 1 WHERE id = v_coupon.id;
  END IF;

  -- 13. Clear cart
  DELETE FROM cart_items WHERE cart_id = v_cart.id;
  UPDATE carts SET coupon_id = NULL, updated_at = now() WHERE id = v_cart.id;

  -- 14. Order event
  INSERT INTO order_events (order_id, type, message)
  VALUES (v_order_id, 'created', 'Order placed (' || p_payment_method || ')');

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'grand_total', v_grand_total,
    'payment_method', p_payment_method
  );
END;
$$;

-- ============================================================
-- Order status transitions with inventory correctness
-- ============================================================
CREATE OR REPLACE FUNCTION update_order_status(
  p_order_id uuid,
  p_status   text,
  p_message  text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_order orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  IF p_status NOT IN ('pending','confirmed','processing','shipped','delivered','cancelled','returned') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;

  IF p_status IN ('cancelled','returned') AND v_order.status NOT IN ('cancelled','returned') THEN
    -- Restock every item
    UPDATE inventory inv
       SET on_hand = inv.on_hand + oi.quantity, updated_at = now()
      FROM order_items oi
     WHERE oi.order_id = p_order_id AND oi.variant_id = inv.variant_id;
    UPDATE products p
       SET sales_count = GREATEST(p.sales_count - oi.quantity, 0)
      FROM order_items oi
     WHERE oi.order_id = p_order_id AND oi.product_id = p.id;
    UPDATE payments SET status = 'refunded', updated_at = now()
     WHERE order_id = p_order_id AND status = 'paid';
    IF v_order.payment_status = 'paid' THEN
      UPDATE orders SET payment_status = 'refunded' WHERE id = p_order_id;
    END IF;
  END IF;

  UPDATE orders SET status = p_status, updated_at = now() WHERE id = p_order_id;
  INSERT INTO order_events (order_id, type, message)
  VALUES (p_order_id, 'status_' || p_status, COALESCE(p_message, 'Status → ' || p_status));
END;
$$;

-- ============================================================
-- Inventory adjustments (admin)
-- ============================================================
CREATE OR REPLACE FUNCTION admin_adjust_inventory(
  p_variant_id uuid,
  p_set        integer,
  p_reason     text DEFAULT 'manual adjustment'
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE v_new integer;
BEGIN
  IF p_set < 0 THEN RAISE EXCEPTION 'NEGATIVE_STOCK'; END IF;
  UPDATE inventory SET on_hand = p_set, updated_at = now()
   WHERE variant_id = p_variant_id RETURNING on_hand INTO v_new;
  IF NOT FOUND THEN
    INSERT INTO inventory (variant_id, on_hand) VALUES (p_variant_id, p_set)
    ON CONFLICT (variant_id) DO UPDATE SET on_hand = p_set, updated_at = now()
    RETURNING on_hand INTO v_new;
  END IF;
  RETURN v_new;
END;
$$;

-- ============================================================
-- Mark order paid (called by payment webhook handler after
-- HMAC verification and idempotency check)
-- ============================================================
CREATE OR REPLACE FUNCTION mark_order_paid(
  p_order_id        uuid,
  p_provider        text,
  p_provider_order_id text,
  p_txn_id          text,
  p_method          text DEFAULT 'card'
) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE orders
     SET payment_status = 'paid',
         status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
         updated_at = now()
   WHERE id = p_order_id;

  UPDATE payments
     SET provider_order_id = p_provider_order_id,
         provider_transaction_id = p_txn_id,
         method = p_method,
         status = 'paid',
         updated_at = now()
   WHERE order_id = p_order_id AND provider = p_provider;

  IF NOT EXISTS (SELECT 1 FROM payments WHERE order_id = p_order_id AND provider = p_provider) THEN
    INSERT INTO payments (order_id, provider, provider_order_id, provider_transaction_id, amount, method, status)
    SELECT p_order_id, p_provider, p_provider_order_id, p_txn_id, grand_total, p_method, 'paid'
      FROM orders WHERE id = p_order_id;
  END IF;

  INSERT INTO order_events (order_id, type, message)
  VALUES (p_order_id, 'payment_paid', 'Payment confirmed via ' || p_provider);
END;
$$;

-- Recompute product rating aggregates (trigger on reviews)
CREATE OR REPLACE FUNCTION refresh_product_rating() RETURNS trigger AS $$
DECLARE pid uuid;
BEGIN
  pid := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE products p
     SET rating_avg = COALESCE((SELECT round(avg(rating)::numeric, 2) FROM reviews WHERE product_id = pid AND is_approved), 0),
         rating_count = (SELECT count(*) FROM reviews WHERE product_id = pid AND is_approved)
   WHERE p.id = pid;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_rating ON reviews;
CREATE TRIGGER trg_reviews_rating
  AFTER INSERT OR UPDATE OR DELETE ON reviews
  FOR EACH ROW EXECUTE FUNCTION refresh_product_rating();
