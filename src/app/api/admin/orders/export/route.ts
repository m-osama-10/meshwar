import { NextRequest, NextResponse } from "next/server";
import { getSession, isAdmin } from "@/lib/auth";
import { q, num } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Orders CSV export (admin only). Streams with BOM so Excel opens Arabic correctly. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || !(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 403 });
  }

  const rows = await q<Record<string, unknown>>(
    `SELECT o.order_number, o.placed_at, o.customer_name, o.email, o.phone, o.governorate, o.city,
            o.address_line, o.subtotal, o.discount_total, o.shipping_fee, o.cod_fee, o.grand_total,
            o.status, o.payment_method, o.payment_status, o.tracking_number,
            (SELECT string_agg(pv.sku, ' | ') FROM order_items oi LEFT JOIN product_variants pv ON pv.id = oi.variant_id WHERE oi.order_id = o.id) AS skus
     FROM orders o ORDER BY o.placed_at DESC LIMIT 5000`,
  );

  const headers = [
    "order_number", "placed_at", "customer_name", "email", "phone", "governorate", "city",
    "address_line", "subtotal", "discount", "shipping", "cod_fee", "grand_total",
    "status", "payment_method", "payment_status", "tracking_number", "skus",
  ];

  const esc = (v: unknown): string => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.order_number, r.placed_at, r.customer_name, r.email, r.phone, r.governorate, r.city,
        r.address_line, num(r.subtotal), num(r.discount_total), num(r.shipping_fee), num(r.cod_fee), num(r.grand_total),
        r.status, r.payment_method, r.payment_status, r.tracking_number, r.skus,
      ].map(esc).join(","),
    ),
  ];

  const csv = "\uFEFF" + lines.join("\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="talla-orders-${stamp}.csv"`,
    },
  });
}
