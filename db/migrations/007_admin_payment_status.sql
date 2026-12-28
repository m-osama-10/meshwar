-- ============================================================
-- 007: Admin payment-status override
-- Lets an admin correct a wrong payment status (e.g. undo an
-- accidental "mark paid") while keeping orders, payments and
-- the audit trail consistent.
-- ============================================================

CREATE OR REPLACE FUNCTION admin_set_payment_status(
  p_order_id uuid,
  p_status   text,
  p_note     text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_current    text;
  v_pay_status text;
BEGIN
  IF p_status NOT IN ('unpaid','pending','paid','failed','refunded') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_STATUS';
  END IF;

  SELECT payment_status INTO v_current FROM orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  IF v_current = p_status THEN RETURN; END IF;

  -- payments.status CHECK allows ('pending','paid','failed','refunded'):
  -- 'unpaid' on the order maps to 'failed' on the payment record.
  v_pay_status := CASE
    WHEN p_status IN ('unpaid','failed') THEN 'failed'
    WHEN p_status = 'refunded'  THEN 'refunded'
    WHEN p_status = 'pending'   THEN 'pending'
    ELSE 'paid'
  END;

  UPDATE orders SET payment_status = p_status, updated_at = now() WHERE id = p_order_id;

  -- Leaving "paid": void/refund the matching payment records.
  IF v_current = 'paid' AND p_status <> 'paid' THEN
    UPDATE payments SET status = v_pay_status, updated_at = now()
     WHERE order_id = p_order_id AND status = 'paid';
  END IF;

  -- Entering "paid": confirm any still-pending payment records.
  IF p_status = 'paid' AND v_current <> 'paid' THEN
    UPDATE payments SET status = 'paid', updated_at = now()
     WHERE order_id = p_order_id AND status = 'pending';
  END IF;

  INSERT INTO order_events (order_id, type, message)
  VALUES (p_order_id, 'payment_' || p_status,
          COALESCE(p_note, 'Payment status changed: ' || v_current || ' → ' || p_status));
END;
$$;
