"use server";
/**
 * TALLA — Cart server actions. All mutations validate server-side;
 * prices always come from the database.
 */
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { q, one, num } from "@/lib/db";
import { ensureCart, readCartToken, getCartState, evaluateCoupon } from "@/lib/cart";
import { getSession } from "@/lib/auth";

export async function getCartStateAction() {
  const session = await getSession();
  const token = await readCartToken();
  if (!token) return { items: [], subtotal: 0, discount: 0, couponCode: null, couponError: null, count: 0 };
  const state = await getCartState(session?.id ?? null);
  return {
    items: state.items.map((i) => ({
      item_id: i.item_id, variant_id: i.variant_id, product_id: i.product_id,
      slug: i.slug, name_en: i.name_en, name_ar: i.name_ar, sku: i.sku,
      color_en: i.color_en, color_ar: i.color_ar, size_en: i.size_en, size_ar: i.size_ar,
      image_path: i.image_path, unit_price: i.unit_price, quantity: i.quantity,
      maxAvailable: Math.max(i.on_hand - i.reserved, 0),
      variant_is_active: i.variant_is_active, product_status: i.product_status,
    })),
    subtotal: state.subtotal,
    discount: state.discount,
    couponCode: state.couponCode,
    couponError: state.couponError,
    count: state.items.reduce((s, i) => s + i.quantity, 0),
  };
}

export async function addToCart(variantId: string, quantity: number): Promise<{ ok: boolean; error?: string; count?: number }> {
  const session = await getSession();
  const { cartId } = await ensureCart(session?.id ?? null);

  const v = await one<Record<string, unknown>>(
    `SELECT pv.id, pv.is_active, p.status AS product_status, i.on_hand, i.reserved
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     JOIN inventory i ON i.variant_id = pv.id
     WHERE pv.id = $1`,
    [variantId],
  );
  if (!v || !v.is_active || v.product_status !== "active") return { ok: false, error: "unavailable" };
  const available = num(v.on_hand) - num(v.reserved);
  if (available <= 0) return { ok: false, error: "outOfStock" };

  const existing = await one<{ id: string; quantity: number }>(
    `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND variant_id = $2`,
    [cartId, variantId],
  );
  const desired = (existing?.quantity ?? 0) + Math.max(1, Math.min(quantity, 20));
  if (desired > available) return { ok: false, error: "insufficientStock", count: available };

  if (existing) {
    await q(`UPDATE cart_items SET quantity = $2 WHERE id = $1`, [existing.id, desired]);
  } else {
    await q(
      `INSERT INTO cart_items (cart_id, variant_id, product_id, quantity)
       VALUES ($1,$2, (SELECT product_id FROM product_variants WHERE id = $2), $3)`,
      [cartId, variantId, desired],
    );
  }
  const state = await getCartState(session?.id ?? null);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true, count: state.items.reduce((s, i) => s + i.quantity, 0) };
}

export async function updateCartItem(itemId: string, quantity: number): Promise<{ ok: boolean; error?: string }> {
  const token = await readCartToken();
  if (!token) return { ok: false, error: "noCart" };

  if (quantity <= 0) {
    await q(`DELETE FROM cart_items ci USING carts ct WHERE ci.cart_id = ct.id AND ci.id = $1 AND ct.token = $2`, [itemId, token]);
  } else {
    const row = await one<Record<string, unknown>>(
      `SELECT ci.id, i.on_hand, i.reserved FROM cart_items ci
       JOIN carts ct ON ct.id = ci.cart_id
       JOIN inventory i ON i.variant_id = ci.variant_id
       WHERE ci.id = $1 AND ct.token = $2`,
      [itemId, token],
    );
    if (!row) return { ok: false, error: "notFound" };
    const available = num(row.on_hand) - num(row.reserved);
    if (quantity > available) return { ok: false, error: "insufficientStock" };
    await q(`UPDATE cart_items SET quantity = $2 WHERE id = $1`, [itemId, Math.min(quantity, 20)]);
  }
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function changeCartVariant(itemId: string, newVariantId: string): Promise<{ ok: boolean; error?: string }> {
  const token = await readCartToken();
  if (!token) return { ok: false, error: "noCart" };

  const row = await one<Record<string, unknown>>(
    `SELECT ci.id, ci.cart_id FROM cart_items ci JOIN carts ct ON ct.id = ci.cart_id
     WHERE ci.id = $1 AND ct.token = $2`,
    [itemId, token],
  );
  if (!row) return { ok: false, error: "notFound" };

  const v = await one<Record<string, unknown>>(
    `SELECT pv.is_active, p.status, i.on_hand, i.reserved FROM product_variants pv
     JOIN products p ON p.id = pv.product_id JOIN inventory i ON i.variant_id = pv.id
     WHERE pv.id = $1`,
    [newVariantId],
  );
  if (!v || !v.is_active || v.product_status !== "active") return { ok: false, error: "unavailable" };
  const available = num(v.on_hand) - num(v.reserved);
  if (available <= 0) return { ok: false, error: "outOfStock" };

  const dup = await one<{ id: string }>(
    `SELECT id FROM cart_items WHERE cart_id = $1 AND variant_id = $2`,
    [row.cart_id, newVariantId],
  );
  if (dup) {
    await q(`DELETE FROM cart_items WHERE id = $1`, [itemId]);
  } else {
    await q(`UPDATE cart_items SET variant_id = $2 WHERE id = $1`, [itemId, newVariantId]);
  }
  revalidatePath("/cart");
  return { ok: true };
}

export async function removeCartItem(itemId: string): Promise<{ ok: boolean }> {
  const token = await readCartToken();
  if (!token) return { ok: false };
  await q(`DELETE FROM cart_items ci USING carts ct WHERE ci.cart_id = ct.id AND ci.id = $1 AND ct.token = $2`, [itemId, token]);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function applyCoupon(code: string): Promise<{ ok: boolean; error?: string; code?: string }> {
  const session = await getSession();
  const { cartId } = await ensureCart(session?.id ?? null);
  const state = await getCartState(session?.id ?? null);
  const subtotal = state.subtotal;

  const cp = await one<Record<string, unknown>>(
    `SELECT * FROM coupons WHERE upper(code) = upper($1)`,
    [code.trim()],
  );
  if (!cp) return { ok: false, error: "invalid" };
  const result = evaluateCoupon(cp, subtotal);
  if (!result.ok) return { ok: false, error: result.reason };

  await q(`UPDATE carts SET coupon_id = $2, updated_at = now() WHERE id = $1`, [cartId, result.couponId]);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true, code: result.code };
}

export async function removeCoupon(): Promise<{ ok: boolean }> {
  const session = await getSession();
  const { cartId } = await ensureCart(session?.id ?? null);
  await q(`UPDATE carts SET coupon_id = NULL WHERE id = $1`, [cartId]);
  revalidatePath("/cart");
  revalidatePath("/checkout");
  return { ok: true };
}
