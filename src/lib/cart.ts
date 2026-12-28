/**
 * TALLA — Commerce: cart, coupons, shipping, order preview.
 * All totals are re-validated server-side at placement time by the
 * place_order() database function — these helpers only *preview*.
 */
import { cookies } from "next/headers";
import { q, one, num } from "@/lib/db";

export const CART_COOKIE = "cart_token";

export interface CartItemRow {
  item_id: string;
  variant_id: string;
  product_id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  sku: string;
  color_en: string | null;
  color_ar: string | null;
  size_en: string | null;
  size_ar: string | null;
  image_path: string | null;
  unit_price: number;
  quantity: number;
  on_hand: number;
  reserved: number;
  variant_is_active: boolean;
  product_status: string;
}

export interface CartState {
  cartId: string;
  token: string;
  items: CartItemRow[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  couponError: string | null;
}

/** Read cart token cookie (may be absent for fresh guests). */
export async function readCartToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CART_COOKIE)?.value ?? null;
}

/** Get-or-create the cart row + set cookie. Call from server actions / routes only. */
export async function ensureCart(profileId: string | null): Promise<{ cartId: string; token: string }> {
  const store = await cookies();
  let token = store.get(CART_COOKIE)?.value ?? null;

  const ensureRow = async (t: string) => {
    const existing = await one<{ id: string }>(`SELECT id FROM carts WHERE token = $1`, [t]);
    if (existing) return existing.id;
    const created = await one<{ id: string }>(
      `INSERT INTO carts (token, profile_id) VALUES ($1,$2)
       ON CONFLICT (token) DO UPDATE SET profile_id = COALESCE($2, carts.profile_id)
       RETURNING id`,
      [t, profileId],
    );
    return created!.id;
  };

  if (!token) {
    token = crypto.randomUUID();
    const id = await ensureRow(token);
    store.set(CART_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 60,
    });
    return { cartId: id, token };
  }

  const id = await ensureRow(token);
  return { cartId: id, token };
}

export async function getCartItems(token: string): Promise<CartItemRow[]> {
  const rows = await q<Record<string, unknown>>(
    `SELECT ci.id AS item_id, ci.variant_id, ci.quantity, ci.product_id,
            p.slug, p.name_en, p.name_ar, p.status AS product_status,
            pv.sku, pv.is_active AS variant_is_active,
            c.name_en AS color_en, c.name_ar AS color_ar,
            s.name_en AS size_en, s.name_ar AS size_ar,
            COALESCE(pv.price_override, p.sale_price, p.regular_price) AS unit_price,
            i.on_hand, i.reserved,
            (SELECT path FROM product_images pi WHERE pi.product_id = p.id
               AND (pi.color_id = pv.color_id OR pi.color_id IS NULL)
             ORDER BY (pi.color_id = pv.color_id) DESC, pi.is_primary DESC, pi.sort_order
             LIMIT 1) AS image_path
     FROM carts ct
     JOIN cart_items ci ON ci.cart_id = ct.id
     JOIN product_variants pv ON pv.id = ci.variant_id
     JOIN products p ON p.id = ci.product_id
     LEFT JOIN colors c ON c.id = pv.color_id
     LEFT JOIN sizes s ON s.id = pv.size_id
     JOIN inventory i ON i.variant_id = pv.id
     WHERE ct.token = $1
     ORDER BY ci.added_at DESC`,
    [token],
  );
  return rows.map((r) => ({
    item_id: String(r.item_id),
    variant_id: String(r.variant_id),
    product_id: String(r.product_id),
    slug: String(r.slug),
    name_en: String(r.name_en),
    name_ar: String(r.name_ar),
    sku: String(r.sku),
    color_en: (r.color_en as string) ?? null,
    color_ar: (r.color_ar as string) ?? null,
    size_en: (r.size_en as string) ?? null,
    size_ar: (r.size_ar as string) ?? null,
    image_path: (r.image_path as string) ?? null,
    unit_price: num(r.unit_price),
    quantity: Number(r.quantity),
    on_hand: Number(r.on_hand),
    reserved: Number(r.reserved),
    variant_is_active: Boolean(r.variant_is_active),
    product_status: String(r.product_status),
  }));
}

export async function getCartState(profileId: string | null): Promise<CartState> {
  const { cartId, token } = await ensureCart(profileId);
  const items = await getCartItems(token);
  const subtotal = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);

  const cartRow = await one<{ coupon_id: string | null }>(`SELECT coupon_id FROM carts WHERE id = $1`, [cartId]);
  let couponCode: string | null = null;
  let couponError: string | null = null;
  let discount = 0;

  if (cartRow?.coupon_id) {
    const cp = await one<Record<string, unknown>>(
      `SELECT code, type, value, min_order_amount, max_uses, used_count, starts_at, ends_at, is_active
       FROM coupons WHERE id = $1`,
      [cartRow.coupon_id],
    );
    if (cp) {
      couponCode = String(cp.code);
      const r = evaluateCoupon(cp, subtotal);
      if (r.ok) discount = r.discount;
      else couponError = r.reason;
    }
  }

  return { cartId, token, items, subtotal, discount, couponCode, couponError };
}

export type CouponEval =
  | { ok: true; discount: number; freeShipping: boolean; couponId: string; code: string }
  | { ok: false; reason: "invalid" | "expired" | "usageLimit" | "minOrder" };

export function evaluateCoupon(
  cp: Record<string, unknown>,
  subtotal: number,
): CouponEval {
  if (!cp.is_active) return { ok: false, reason: "invalid" };
  const now = new Date();
  if (cp.starts_at && new Date(cp.starts_at as string) > now) return { ok: false, reason: "invalid" };
  if (cp.ends_at && new Date(cp.ends_at as string) < now) return { ok: false, reason: "expired" };
  if (cp.max_uses != null && Number(cp.used_count) >= Number(cp.max_uses)) {
    return { ok: false, reason: "usageLimit" };
  }
  if (num(cp.min_order_amount) > subtotal) return { ok: false, reason: "minOrder" };

  let discount = 0;
  let freeShipping = false;
  const type = String(cp.type);
  if (type === "percent") discount = Math.round(subtotal * num(cp.value)) / 100;
  else if (type === "fixed") discount = Math.min(num(cp.value), subtotal);
  else if (type === "free_shipping") freeShipping = true;
  return { ok: true, discount, freeShipping, couponId: String(cp.id), code: String(cp.code) };
}

/* ---------------- shipping ---------------- */

export interface ShippingRate {
  governorate: string;
  fee: number;
  free_threshold: number | null;
  cod_fee: number;
  est_days_min: number;
  est_days_max: number;
  is_enabled: boolean;
}

export async function getShippingRate(governorate: string): Promise<ShippingRate | null> {
  const r = await one<Record<string, unknown>>(
    `SELECT * FROM shipping_rates WHERE governorate = $1`,
    [governorate],
  );
  if (!r) return null;
  return {
    governorate: String(r.governorate),
    fee: num(r.fee),
    free_threshold: r.free_threshold === null ? null : num(r.free_threshold),
    cod_fee: num(r.cod_fee),
    est_days_min: Number(r.est_days_min),
    est_days_max: Number(r.est_days_max),
    is_enabled: Boolean(r.is_enabled),
  };
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  shipping: number;
  codFee: number;
  grandTotal: number;
  freeShippingUnlocked: boolean;
}

export function computeTotals(
  subtotal: number,
  discount: number,
  rate: ShippingRate | null,
  settings: { default_free_threshold: number | null; cod_fee: number },
  freeShippingCoupon: boolean,
  paymentMethod: "cod" | "card",
): OrderTotals {
  let shipping = 0;
  if (rate) {
    shipping = rate.fee;
    if (freeShippingCoupon) shipping = 0;
    else if (rate.free_threshold != null && subtotal - discount >= rate.free_threshold) shipping = 0;
    else if (settings.default_free_threshold != null && subtotal - discount >= settings.default_free_threshold) shipping = 0;
  }
  const codFee = paymentMethod === "cod" ? (rate && rate.cod_fee > 0 ? rate.cod_fee : settings.cod_fee) : 0;
  return {
    subtotal,
    discount,
    shipping,
    codFee,
    grandTotal: Math.max(subtotal - discount + shipping + codFee, 0),
    freeShippingUnlocked: shipping === 0 && subtotal > 0,
  };
}
