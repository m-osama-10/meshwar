import { NextRequest, NextResponse } from "next/server";
import { verifyPaymobHmac, recordPaymentEvent, markOrderPaidFromPaymob, markOrderPaymentFailed } from "@/lib/payments/paymob";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Paymob transaction webhook.
 * 1. HMAC-SHA512 verification over ordered fields (never trust the body).
 * 2. Idempotency via payment_events unique(provider, event_id).
 * 3. Success → mark_order_paid() DB function (atomic, sets order + payment).
 * No secrets, no client involvement; responds 200 even on duplicates so
 * Paymob stops retrying, 4xx only on signature failures.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const url = new URL(req.url);
  const receivedHmac = url.searchParams.get("hmac") ?? (req.headers.get("x-paymob-hmac") ?? "");
  const txn = (body.obj ?? body) as Record<string, unknown>;
  const txnId = String(txn.id ?? body.id ?? "");
  const eventType = String(body.type ?? "TRANSACTION");

  if (!verifyPaymobHmac(body, receivedHmac)) {
    console.warn("[paymob-webhook] HMAC verification failed", { txnId, eventType });
    return NextResponse.json({ ok: false, error: "invalid_hmac" }, { status: 401 });
  }

  const { isNew } = await recordPaymentEvent("paymob", txnId || `${Date.now()}`, eventType, body);
  if (!isNew) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const success = txn.success === true || txn.success === "true";
  const merchantOrderId = String((txn.order as Record<string, unknown> | undefined)?.merchant_order_id ?? txn.merchant_order_id ?? "");
  const paymobOrderId = String((txn.order as Record<string, unknown> | undefined)?.id ?? txn.order_id ?? "");

  // Resolve the internal order: merchant_order_id = our order_number; fall
  // back to the payments table mapping via provider_order_id.
  let orderNumber = merchantOrderId;
  if (!orderNumber && paymobOrderId) {
    const rows = await q<{ order_id: string }>(
      `SELECT order_id FROM payments WHERE provider = 'paymob' AND provider_order_id = $1 LIMIT 1`,
      [paymobOrderId],
    );
    if (rows[0]) {
      const o = await q<{ order_number: string }>(`SELECT order_number FROM orders WHERE id = $1`, [rows[0].order_id]);
      orderNumber = o[0]?.order_number ?? "";
    }
  }

  if (!orderNumber) {
    console.error("[paymob-webhook] could not resolve order for txn", txnId);
    return NextResponse.json({ ok: true, resolved: false });
  }

  if (success) {
    await markOrderPaidFromPaymob(orderNumber, txn);
    console.info("[paymob-webhook] order paid", { orderNumber, txnId });
  } else {
    await markOrderPaymentFailed(orderNumber, txn);
    console.info("[paymob-webhook] payment failed", { orderNumber, txnId });
  }

  return NextResponse.json({ ok: true });
}
