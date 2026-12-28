/**
 * TALLA — Paymob (Egypt) card payment integration.
 *
 * Flow (Accept/Paymob v2 API):
 *   1. POST /api/auth/tokens            { apiKey }                  → auth_token
 *   2. POST /api/ecommerce/orders       { amount_cents, merchant_order_id } → paymob order id
 *   3. POST /api/acceptance/payment_keys { billing_data, order_id } → payment_key
 *   4. Redirect customer to https://accept.paymob.com/api/acceptance/iframes/{IFRAME_ID}?payment_token={payment_key}
 *   5. Paymob POSTs the transaction callback to /api/webhooks/paymob
 *      — HMAC-SHA512 verified over ordered fields, idempotent via payment_events.
 *
 * Credentials come from env vars only (never client code):
 *   PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, PAYMOB_IFRAME_ID, PAYMOB_HMAC_SECRET
 * With PAYMOB_TEST_MODE=true and no credentials, a clearly-labelled local
 * test gateway page is used (never auto-confirms; production ignores it).
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { q, one } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

const PAYMOB_BASE = process.env.PAYMOB_BASE_URL || "https://accept.paymob.com/api";

export function paymobConfigured(): boolean {
  return !!(
    process.env.PAYMOB_API_KEY &&
    process.env.PAYMOB_INTEGRATION_ID &&
    process.env.PAYMOB_IFRAME_ID
  );
}

export function paymobTestMode(): boolean {
  // Test mode only when explicitly enabled AND real credentials are absent.
  return process.env.PAYMOB_TEST_MODE === "true" && !paymobConfigured();
}

export interface PaymobInitiation {
  redirectUrl: string;
  providerOrderId?: string;
  test?: boolean;
}

export async function initiateCardPayment(
  order: { id: string; order_number: string; grand_total: number; email: string; customer_name: string; phone: string; governorate: string; city: string; address_line: string },
): Promise<PaymobInitiation> {
  if (paymobTestMode()) {
    const token = createHmac("sha256", process.env.SESSION_SECRET || "talla-dev")
      .update(order.id).digest("hex").slice(0, 32);
    return { redirectUrl: `/api/payments/test-gateway?order=${order.id}&token=${token}`, test: true };
  }
  if (!paymobConfigured()) {
    throw new Error("PAYMOB_NOT_CONFIGURED");
  }

  const apiKey = process.env.PAYMOB_API_KEY!;
  const integrationId = process.env.PAYMOB_INTEGRATION_ID!;
  const iframeId = process.env.PAYMOB_IFRAME_ID!;
  const amountCents = Math.round(order.grand_total * 100);

  // 1. Auth token
  const authRes = await fetch(`${PAYMOB_BASE}/auth/tokens`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: apiKey }),
  });
  if (!authRes.ok) throw new Error(`PAYMOB_AUTH_FAILED:${authRes.status}`);
  const { token: authToken } = (await authRes.json()) as { token: string };

  // 2. Register order (idempotent per order via merchant_order_id)
  const existing = await one<any>(
    `SELECT provider_order_id FROM payments WHERE order_id = $1 AND provider='paymob' AND provider_order_id IS NOT NULL`,
    [order.id],
  );
  let paymobOrderId: string;
  if (existing?.provider_order_id) {
    paymobOrderId = existing.provider_order_id;
  } else {
    const orderRes = await fetch(`${PAYMOB_BASE}/ecommerce/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auth_token: authToken,
        delivery_needed: false,
        amount_cents: amountCents,
        currency: "EGP",
        merchant_order_id: order.order_number,
        items: [],
      }),
    });
    if (!orderRes.ok) throw new Error(`PAYMOB_ORDER_FAILED:${orderRes.status}`);
    const od = (await orderRes.json()) as { id: number };
    paymobOrderId = String(od.id);
    await q(
      `INSERT INTO payments (order_id, provider, provider_order_id, amount, status)
       VALUES ($1,'paymob',$2,$3,'pending')
       ON CONFLICT (provider, provider_order_id) DO UPDATE SET amount = $3, updated_at = now()`,
      [order.id, paymobOrderId, order.grand_total],
    );
  }

  // 3. Payment key
  const [firstName, ...rest] = order.customer_name.split(" ");
  const keyRes = await fetch(`${PAYMOB_BASE}/acceptance/payment_keys`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      auth_token: authToken,
      amount_cents: amountCents,
      expiration: 3600,
      order_id: Number(paymobOrderId),
      currency: "EGP",
      integration_id: Number(integrationId),
      billing_data: {
        first_name: firstName || "Customer",
        last_name: rest.join(" ") || "MESHWAR",
        phone_number: order.phone,
        email: order.email,
        street: order.address_line,
        city: order.city,
        state: order.governorate,
        country: "EG",
        building: "NA", floor: "NA", apartment: "NA", postal_code: "NA",
      },
    }),
  });
  if (!keyRes.ok) throw new Error(`PAYMOB_KEY_FAILED:${keyRes.status}`);
  const { token: paymentKey } = (await keyRes.json()) as { token: string };

  await q(
    `UPDATE orders SET payment_status = 'pending' WHERE id = $1`,
    [order.id],
  );

  return {
    redirectUrl: `${PAYMOB_BASE.replace("/api", "")}/api/acceptance/iframes/${iframeId}?payment_token=${paymentKey}`,
    providerOrderId: paymobOrderId,
  };
}

/* ---------------- Webhook HMAC verification ---------------- */

/**
 * Paymob transaction callback HMAC.
 * For the "TRANSACTION" callback, concatenate these fields of obj
 * (in this exact order) and HMAC-SHA512 with the HMAC secret:
 */
const TRANSACTION_HMAC_FIELDS = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction",
  "id", "integration_id", "is_3d_secure", "is_auth", "is_capture", "is_refunded",
  "is_standalone_payment", "is_voided", "order.id", "owner", "pending",
  "source_data.pan", "source_data.sub_type", "source_data.type", "success",
];

function resolve(obj: any, path: string): string {
  const v = path.split(".").reduce((acc, k) => (acc == null ? acc : acc[k]), obj);
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "true" : "false";
  return String(v);
}

export function verifyPaymobHmac(payload: any, receivedHmac: string): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!secret) return false;
  const target = payload?.obj ?? payload;
  const concatenated = TRANSACTION_HMAC_FIELDS.map((f) => resolve(target, f)).join("");
  const computed = createHmac("sha512", secret).update(concatenated).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(computed.toLowerCase()), Buffer.from((receivedHmac || "").toLowerCase()));
  } catch {
    return false;
  }
}

/**
 * Idempotent webhook processing. Returns true if this event was
 * newly processed, false for duplicates/unprocessed.
 */
export async function recordPaymentEvent(
  provider: string,
  eventId: string,
  eventType: string,
  payload: unknown,
): Promise<{ isNew: boolean }> {
  try {
    await q(
      `INSERT INTO payment_events (provider, event_id, event_type, payload)
       VALUES ($1,$2,$3,$4)`,
      // Object param → driver JSON-encodes once for jsonb (see lib/orders.ts)
      [provider, eventId, eventType, (payload ?? {}) as unknown as Record<string, unknown>],
    );
    return { isNew: true };
  } catch {
    return { isNew: false }; // unique(provider,event_id) → duplicate
  }
}

export async function markOrderPaidFromPaymob(orderIdOrNumber: string, txn: any): Promise<boolean> {
  const isUuid = /^[0-9a-f]{8}-/i.test(orderIdOrNumber);
  const order = await one<any>(
    isUuid
      ? `SELECT id, payment_status FROM orders WHERE id = $1`
      : `SELECT id, payment_status FROM orders WHERE order_number = $1`,
    [orderIdOrNumber],
  );
  if (!order) return false;

  await q(`SELECT mark_order_paid($1,'paymob',$2,$3,$4)`, [
    order.id,
    String(txn?.order?.id ?? txn?.order_id ?? ""),
    String(txn?.id ?? ""),
    String(txn?.source_data?.type ?? "card"),
  ]);
  return true;
}

export async function markOrderPaymentFailed(orderIdOrNumber: string, txn: any): Promise<void> {
  const isUuid = /^[0-9a-f]{8}-/i.test(orderIdOrNumber);
  await q(
    `UPDATE orders SET payment_status = 'failed' WHERE ${isUuid ? "id" : "order_number"} = $1`,
    [orderIdOrNumber],
  );
  const order = await one<{ id: string }>(
    `SELECT id FROM orders WHERE ${isUuid ? "id" : "order_number"} = $1`,
    [orderIdOrNumber],
  );
  if (order) {
    await q(`INSERT INTO order_events (order_id, type, message) VALUES ($1,'payment_failed','Paymob reported failure')`, [order.id]);
  }
}
