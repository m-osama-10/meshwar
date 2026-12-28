/**
 * TALLA — Order operations. Order creation is executed by the
 * place_order() PostgreSQL function (atomic, locks inventory rows,
 * recomputes all prices server-side). This module wraps it and
 * maps SQL errors to localized reasons.
 */
import { q, one, num } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface PlaceOrderInput {
  cartToken: string;
  profileId: string | null;
  customer: {
    full_name: string; email: string; phone: string;
    governorate: string; city: string; address_line: string;
    notes?: string; locale: string;
  };
  paymentMethod: "cod" | "card";
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: string; grandTotal: number; paymentMethod: string }
  | { ok: false; reason: string; sku?: string; available?: number; minOrder?: number };

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  try {
    const rows = await q<any>(
      `SELECT place_order($1,$2,$3::jsonb,$4,$5) AS result`,
      [
        input.cartToken,
        input.profileId,
        // NOTE: pass the object itself — postgres.js JSON-serializes it once.
        // JSON.stringify() here would arrive double-encoded on real Postgres
        // (jsonb string) and break place_order's ->>'governorate' lookups.
        input.customer as unknown as Record<string, unknown>,
        input.paymentMethod,
        input.couponCode ?? null,
      ],
    );
    const r = rows[0].result;
    return {
      ok: true,
      orderId: String(r.order_id),
      orderNumber: String(r.order_number),
      grandTotal: Number(r.grand_total),
      paymentMethod: String(r.payment_method),
    };
  } catch (e: any) {
    const msg = String(e?.message ?? e);
    // PGlite raises as "OUT_OF_STOCK:SKU:5"; postgres.js adds context prefix
    const stock = msg.match(/OUT_OF_STOCK:([^:]+):(\d+)/);
    if (stock) return { ok: false, reason: "outOfStock", sku: stock[1], available: Number(stock[2]) };
    const min = msg.match(/COUPON_MIN_ORDER:([\d.]+)/);
    if (min) return { ok: false, reason: "couponMinOrder", minOrder: Number(min[1]) };
    if (msg.includes("COUPON_INVALID")) return { ok: false, reason: "couponInvalid" };
    if (msg.includes("COUPON_EXPIRED")) return { ok: false, reason: "couponExpired" };
    if (msg.includes("COUPON_USAGE")) return { ok: false, reason: "couponUsageLimit" };
    if (msg.includes("GOVERNORATE_DISABLED")) return { ok: false, reason: "governorateDisabled" };
    if (msg.includes("GOVERNORATE_UNKNOWN")) return { ok: false, reason: "governorateUnknown" };
    if (msg.includes("CART_EMPTY")) return { ok: false, reason: "cartEmpty" };
    if (msg.includes("CART_NOT_FOUND")) return { ok: false, reason: "cartEmpty" };
    console.error("[orders] placeOrder failed:", msg);
    return { ok: false, reason: "error" };
  }
}

export interface OrderView {
  id: string;
  order_number: string;
  profile_id: string | null;
  email: string;
  customer_name: string;
  phone: string;
  governorate: string;
  city: string;
  address_line: string;
  notes: string | null;
  locale: string;
  subtotal: number;
  discount_total: number;
  shipping_fee: number;
  cod_fee: number;
  grand_total: number;
  payment_method: string;
  payment_status: string;
  status: string;
  tracking_number: string | null;
  placed_at: string;
  items: OrderItemView[];
  events: { type: string; message: string | null; created_at: string }[];
}

export interface OrderItemView {
  id: string;
  product_id: string | null;
  slug?: string;
  product_name_en: string;
  product_name_ar: string;
  sku: string;
  color_en: string | null; color_ar: string | null;
  size_en: string | null; size_ar: string | null;
  image_path: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

function mapOrder(r: any, items: any[], events: any[]): OrderView {
  return {
    id: String(r.id),
    order_number: r.order_number,
    profile_id: r.profile_id ?? null,
    email: r.email,
    customer_name: r.customer_name,
    phone: r.phone,
    governorate: r.governorate,
    city: r.city,
    address_line: r.address_line,
    notes: r.notes ?? null,
    locale: r.locale,
    subtotal: num(r.subtotal),
    discount_total: num(r.discount_total),
    shipping_fee: num(r.shipping_fee),
    cod_fee: num(r.cod_fee),
    grand_total: num(r.grand_total),
    payment_method: r.payment_method,
    payment_status: r.payment_status,
    status: r.status,
    tracking_number: r.tracking_number ?? null,
    placed_at: String(r.placed_at),
    items: items.map((i) => ({
      id: String(i.id),
      product_id: i.product_id ?? null,
      slug: i.slug ?? undefined,
      product_name_en: i.product_name_en,
      product_name_ar: i.product_name_ar,
      sku: i.sku,
      color_en: i.color_en ?? null, color_ar: i.color_ar ?? null,
      size_en: i.size_en ?? null, size_ar: i.size_ar ?? null,
      image_path: i.image_path ?? null,
      quantity: Number(i.quantity),
      unit_price: num(i.unit_price),
      line_total: num(i.line_total),
    })),
    events: events.map((e) => ({ type: e.type, message: e.message ?? null, created_at: String(e.created_at) })),
  };
}

export async function getOrderByNumber(orderNumber: string): Promise<OrderView | null> {
  const r = await one<any>(`SELECT * FROM orders WHERE order_number = $1`, [orderNumber]);
  if (!r) return null;
  const items = await q<any>(
    `SELECT oi.*, p.slug FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1 ORDER BY oi.id`,
    [r.id],
  );
  const events = await q<any>(`SELECT type, message, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at`, [r.id]);
  return mapOrder(r, items, events);
}

export async function getOrderById(id: string): Promise<OrderView | null> {
  const r = await one<any>(`SELECT * FROM orders WHERE id = $1`, [id]);
  if (!r) return null;
  const items = await q<any>(
    `SELECT oi.*, p.slug FROM order_items oi
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1 ORDER BY oi.id`,
    [r.id],
  );
  const events = await q<any>(`SELECT type, message, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at`, [r.id]);
  return mapOrder(r, items, events);
}

export async function getUserOrders(profileId: string): Promise<OrderView[]> {
  const orders = await q<any>(
    `SELECT * FROM orders WHERE profile_id = $1 ORDER BY placed_at DESC LIMIT 100`,
    [profileId],
  );
  const result: OrderView[] = [];
  for (const r of orders) {
    const items = await q<any>(`SELECT oi.*, p.slug FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id WHERE oi.order_id = $1`, [r.id]);
    result.push(mapOrder(r, items, []));
  }
  return result;
}

export async function getWishlist(profileId: string): Promise<string[]> {
  const rows = await q<{ product_id: string }>(
    `SELECT product_id FROM wishlist_items WHERE wishlist_id = $1`,
    [profileId],
  );
  return rows.map((r) => r.product_id);
}
