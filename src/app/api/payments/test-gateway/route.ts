import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { one, q } from "@/lib/db";
import { num } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * LOCAL TEST GATEWAY (dev only).
 *
 * Enabled only when PAYMOB_TEST_MODE=true AND real Paymob credentials are
 * absent. It is a clearly-labelled sandbox page that lets the developer
 * exercise the full card flow (initiation → redirect → webhook-ish
 * callback → order marked paid through the same mark_order_paid() path
 * used by the real Paymob webhook). It can never be triggered in
 * production (credentials present ⇒ route disabled) and it never touches
 * real card data. This is NOT a fake success for real payments — it is a
 * documented test harness for the integration.
 */
function signedToken(orderId: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET || "talla-dev")
    .update(orderId).digest("hex").slice(0, 32);
}

function enabled(): boolean {
  return (
    process.env.PAYMOB_TEST_MODE === "true" &&
    !process.env.PAYMOB_API_KEY &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL
  );
}

export async function GET(req: NextRequest) {
  if (!enabled()) return new NextResponse("Not available", { status: 404 });
  const url = new URL(req.url);
  const orderId = url.searchParams.get("order") ?? "";
  const token = url.searchParams.get("token") ?? "";
  const expected = signedToken(orderId);
  try {
    if (!orderId || !token || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
      return new NextResponse("Invalid token", { status: 403 });
    }
  } catch {
    return new NextResponse("Invalid token", { status: 403 });
  }

  const order = await one<{ order_number: string; grand_total: unknown; payment_method: string }>(
    `SELECT order_number, grand_total, payment_method FROM orders WHERE id = $1`,
    [orderId],
  );
  if (!order) return new NextResponse("Order not found", { status: 404 });

  const base = url.origin;
  const html = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>مشوار — Sandbox Payment Gateway</title>
<style>
  body { font-family: ui-sans-serif, system-ui, sans-serif; background: #f7f5f0; margin: 0; display: grid; place-items: center; min-height: 100vh; }
  .card { background: #fff; border-radius: 16px; padding: 32px; width: min(420px, 92vw); box-shadow: 0 8px 30px rgba(32,33,36,.12); }
  .banner { background: #f0f2fe; color: #3b4bc7; border-radius: 10px; padding: 10px 14px; font-size: 12px; font-weight: 600; margin-bottom: 20px; }
  h1 { font-size: 18px; margin: 0 0 4px; color: #202124; }
  p { color: #6b6c71; font-size: 13px; margin: 0 0 20px; }
  .amount { font-size: 26px; font-weight: 700; color: #202124; margin-bottom: 18px; }
  button { width: 100%; padding: 12px; border-radius: 999px; border: 0; font-weight: 600; font-size: 14px; cursor: pointer; margin-top: 8px; }
  .pay { background: #4759e0; color: #fff; }
  .fail { background: #fff; color: #cc563b; border: 1px solid #cc563b; }
  code { background: #f7f5f0; padding: 2px 6px; border-radius: 6px; font-size: 12px; }
</style>
</head>
<body>
  <div class="card">
    <div class="banner">⚠️ SANDBOX TEST GATEWAY — Not a real payment. Order <code>${order.order_number}</code></div>
    <h1>Mock card checkout</h1>
    <p>This page stands in for the Paymob iframe while credentials are not configured.</p>
    <div class="amount">${Number(order.grand_total).toLocaleString("en-US")} EGP</div>
    <form method="post" action="${base}/api/payments/test-gateway?order=${orderId}&amp;token=${token}&amp;result=success">
      <button class="pay" type="submit">Simulate successful payment</button>
    </form>
    <form method="post" action="${base}/api/payments/test-gateway?order=${orderId}&amp;token=${token}&amp;result=failed">
      <button class="fail" type="submit">Simulate failed payment</button>
    </form>
  </div>
</body>
</html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function POST(req: NextRequest) {
  if (!enabled()) return new NextResponse("Not available", { status: 404 });
  const url = new URL(req.url);
  const orderId = url.searchParams.get("order") ?? "";
  const token = url.searchParams.get("token") ?? "";
  const result = url.searchParams.get("result");
  const expected = signedToken(orderId);
  try {
    if (!orderId || !token || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
      return new NextResponse("Invalid token", { status: 403 });
    }
  } catch {
    return new NextResponse("Invalid token", { status: 403 });
  }

  const order = await one<{ order_number: string }>(`SELECT order_number FROM orders WHERE id = $1`, [orderId]);
  if (!order) return new NextResponse("Order not found", { status: 404 });

  // Route through the exact same payment_event + mark_order_paid() path
  // the real Paymob webhook uses (minus HMAC, which guards Paymob only).
  const success = result === "success";
  await q(
    `INSERT INTO payment_events (provider, event_id, event_type, payload)
     VALUES ('test-gateway', $1, $2, $3) ON CONFLICT (provider, event_id) DO NOTHING`,
    [`${order.order_number}-${result}-${Date.now()}`, success ? "TRANSACTION_SUCCESS" : "TRANSACTION_FAILED", { order: orderId, result }],
  );

  if (success) {
    await q(`SELECT mark_order_paid($1,'test-gateway',$2,$3,'card')`, [orderId, `TEST-${Date.now()}`, `TEST-TXN-${Date.now()}`]);
    return NextResponse.redirect(new URL(`/ar/order-confirmation/${order.order_number}`, url.origin));
  }
  await q(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [orderId]);
  await q(`INSERT INTO order_events (order_id, type, message) VALUES ($1,'payment_failed','Test gateway reported failure')`, [orderId]);
  return NextResponse.redirect(new URL(`/ar/order-confirmation/${order.order_number}`, url.origin));
}
