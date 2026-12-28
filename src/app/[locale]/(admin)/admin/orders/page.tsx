import { isAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { q, num } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatEGP, formatDateTime } from "@/lib/format";
import { OrdersToolbar } from "@/components/admin/OrdersToolbar";
import { OrderRowActions } from "@/components/admin/OrderRowActions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.orders.title, robots: { index: false } };
}

export default async function AdminOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; payment?: string }>;
}) {
  const { locale: raw } = await params;
  const { q: search, status, payment } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/orders`);

  const rows = await q<Record<string, unknown>>(
    `SELECT o.id, o.order_number, o.customer_name, o.phone, o.email, o.governorate, o.city,
            o.grand_total, o.status, o.payment_method, o.payment_status, o.placed_at,
            (SELECT count(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
     FROM orders o
     WHERE ($1 = '' OR o.order_number ILIKE '%' || $1 || '%' OR o.customer_name ILIKE '%' || $1 || '%' OR o.phone ILIKE '%' || $1 || '%' OR o.email ILIKE '%' || $1 || '%')
       AND ($2 = '' OR o.status = $2)
       AND ($3 = '' OR o.payment_status = $3)
     ORDER BY o.placed_at DESC LIMIT 200`,
    [search ?? "", status ?? "", payment ?? ""],
  );

  const payLabel = (s: string) => d.orders.paymentStatusFlow[s as keyof typeof d.orders.paymentStatusFlow] ?? s;

  return (
    <div data-testid="admin-orders">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.orders.title}</h1>
        <a href={`/api/admin/orders/export?locale=${locale}`} className="btn-outline !py-2.5 text-sm" download>
          {d.admin.orders.exportCsv}
        </a>
      </div>

      <OrdersToolbar
        d={d}
        locale={locale}
        defaults={{ q: search ?? "", status: status ?? "", payment: payment ?? "" }}
      />

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr className="border-b border-charcoal-100">
              <th className="table-th">{d.orders.number}</th>
              <th className="table-th">{d.admin.orders.customer}</th>
              <th className="table-th">{d.checkout.governorate}</th>
              <th className="table-th">{d.common.status}</th>
              <th className="table-th">{d.orders.paymentStatus}</th>
              <th className="table-th">{d.common.date}</th>
              <th className="table-th">{d.common.total}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className="border-b border-charcoal-50 last:border-0 hover:bg-sand-50/50" data-testid="order-row">
                <td className="table-td">
                  <Link href={`/${locale}/admin/orders/${r.id}`} className="font-mono text-xs font-bold text-brand-600 hover:text-brand-700">
                    {String(r.order_number)}
                  </Link>
                  <p className="text-[11px] text-charcoal-400">{Number(r.item_count)} × {d.cart.items}</p>
                </td>
                <td className="table-td">
                  <p className="text-sm font-semibold">{String(r.customer_name ?? "—")}</p>
                  <p className="font-mono text-[11px] text-charcoal-400" dir="ltr">{String(r.phone ?? "—")}</p>
                </td>
                <td className="table-td text-xs">{String(r.city ?? "")} · {String(r.governorate ?? "")}</td>
                <td className="table-td">
                  <OrderRowActions
                    d={d}
                    orderId={String(r.id)}
                    status={String(r.status)}
                    paymentStatus={String(r.payment_status)}
                    paymentMethod={String(r.payment_method)}
                  />
                </td>
                <td className="table-td">
                  <span className={r.payment_status === "paid" ? "badge-lime" : r.payment_status === "failed" ? "badge-coral" : "badge-neutral"}>
                    {payLabel(String(r.payment_status))}
                  </span>
                  <p className="mt-1 text-[11px] text-charcoal-400">{r.payment_method === "cod" ? d.orders.cod : d.orders.card}</p>
                </td>
                <td className="table-td text-xs text-charcoal-500">{formatDateTime(String(r.placed_at), locale)}</td>
                <td className="table-td price-num font-bold">{formatEGP(num(r.grand_total), locale)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="table-td py-10 text-center text-charcoal-400">{d.admin.orders.noResults}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
