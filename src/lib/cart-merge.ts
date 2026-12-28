/**
 * TALLA — Merge guest cart into the user's cart after login.
 */
import { cookies } from "next/headers";
import { q, one } from "@/lib/db";
import { CART_COOKIE } from "@/lib/cart";
import { getSession } from "@/lib/auth";

export async function mergeGuestCart(): Promise<void> {
  const session = await getSession();
  if (!session) return;
  const store = await cookies();
  const guestToken = store.get(CART_COOKIE)?.value;
  if (!guestToken) return;

  const guestCart = await one<{ id: string }>(`SELECT id FROM carts WHERE token = $1`, [guestToken]);
  if (!guestCart) return;

  // Find or create the user's persistent cart
  let userCart = await one<{ id: string }>(
    `SELECT id FROM carts WHERE profile_id = $1 ORDER BY updated_at DESC LIMIT 1`,
    [session.id],
  );
  if (!userCart) {
    const created = await one<{ id: string }>(
      `INSERT INTO carts (profile_id, token) VALUES ($1, $2)
       ON CONFLICT (token) DO UPDATE SET profile_id = $1
       RETURNING id`,
      [session.id, `user-${session.id}`],
    );
    userCart = created;
  }
  if (!userCart || userCart.id === guestCart.id) return;

  // Move items (skip duplicates by variant)
  await q(
    `INSERT INTO cart_items (cart_id, product_id, variant_id, quantity)
     SELECT $2, ci.product_id, ci.variant_id, ci.quantity
     FROM cart_items ci WHERE ci.cart_id = $1
     ON CONFLICT (cart_id, variant_id) DO UPDATE
       SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, 20)`,
    [guestCart.id, userCart.id],
  );
  // Carry coupon if user cart has none
  await q(
    `UPDATE carts SET coupon_id = COALESCE(carts.coupon_id, g.coupon_id)
     FROM (SELECT coupon_id FROM carts WHERE id = $1) g WHERE carts.id = $2`,
    [guestCart.id, userCart.id],
  );
  // Point the guest token at the user cart so the cookie keeps working
  await q(`DELETE FROM cart_items WHERE cart_id = $1`, [guestCart.id]);
  await q(`UPDATE carts SET token = token || '-merged-' || floor(random()*100000)::text WHERE id = $1`, [guestCart.id]);
  await q(`UPDATE carts SET coupon_id = NULL WHERE id = $1`, [guestCart.id]);

  // Attach current cookie token to user profile going forward
  const currentToken = store.get(CART_COOKIE)?.value;
  if (currentToken) {
    await q(`UPDATE carts SET profile_id = $2 WHERE token = $1`, [currentToken, session.id]);
  }
}
