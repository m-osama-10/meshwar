import Link from "next/link";
import Image from "next/image";
import {
  BanknoteIcon, ShoppingCart, Clock, PackageCheck, Users, TrendingDown, ArrowLeft,
} from "lucide-react";
import { isAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { q, num } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatEGP, formatDate } from "@/lib/format";
import { storageUrl } from "@/lib/storage-url";
import { SalesChart } from "@/components/admin/SalesChart";
import { StatusPie } from "@/components/admin/StatusPie";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.overview.title, robots: { index: false } };
}

export default async function AdminDashboard({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const { locale: raw } = await params;
  const { range: rangeParam } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);

  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin`);

  const range = ["today", "week", "month", "quarter", "all"].includes(rangeParam ?? "") ? rangeParam! : "month";
  const interval = range === "today" ? "1 day" : range === "week" ? "7 days" : range === "quarter" ? "90 days" : range === "all" ? "3650 days" : "30 days";

  const [kpi, salesSeries, statusRows, topProducts, lowStock, recentOrders] = await Promise.all([
    q<Record<string, unknown>>(
      `SELECT
         COALESCE(sum(grand_total) FILTER (WHERE status NOT IN ('cancelled','returned')),0) AS revenue,
         count(*) AS orders,
         count(*) FILTER (WHERE status = 'pending') AS pending,
         count(*) FILTER (WHERE status = 'delivered') AS delivered,
         count(DISTINCT COALESCE(profile_id::text, email)) AS customers,
         COALESCE(avg(grand_total) FILTER (WHERE status NOT IN ('cancelled','returned')),0) AS avg_order
       FROM orders WHERE placed_at >= now() - ($1)::interval`,
      [interval],
    ).then((r) => r[0]),
    q<Record<string, unknown>>(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
              COALESCE(sum(o.grand_total) FILTER (WHERE o.status NOT IN ('cancelled','returned')), 0) AS revenue,
              count(o.id) AS orders
       FROM generate_series((now() - interval '29 days')::date, now()::date, '1 day') d(day)
       LEFT JOIN orders o ON o.placed_at::date = d.day::date
       GROUP BY d.day ORDER BY d.day`,
    ),
    q<Record<string, unknown>>(
      `SELECT status, count(*) AS count FROM orders
        WHERE placed_at >= now() - ($1)::interval GROUP BY status`,
      [interval],
    ),
    q<Record<string, unknown>>(
      `SELECT p.id, p.slug, p.name_en, p.name_ar, p.sales_count,
              (SELECT path FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_path
       FROM products p WHERE p.sales_count > 0 ORDER BY p.sales_count DESC LIMIT 5`,
    ),
    q<Record<string, unknown>>(
      `SELECT pv.id AS variant_id, pv.sku, i.on_hand, i.reserved, i.low_stock_threshold,
              p.name_en, p.name_ar, p.slug,
              c.name_ar AS color_ar, c.name_en AS color_en, s.name_ar AS size_ar, s.name_en AS size_en
       FROM inventory i
       JOIN product_variants pv ON pv.id = i.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN colors c ON c.id = pv.color_id
       LEFT JOIN sizes s ON s.id = pv.size_id
       WHERE pv.is_active AND (i.on_hand - i.reserved) <= i.low_stock_threshold
       ORDER BY (i.on_hand - i.reserved) ASC LIMIT 10`,
    ),
    q<Record<string, unknown>>(
      `SELECT id, order_number, customer_name, grand_total, status, payment_method, placed_at
       FROM orders ORDER BY placed_at DESC LIMIT 8`,
    ),
  ]);

  const revenue = num(kpi.revenue);
  const ordersCount = Number(kpi.orders ?? 0);

  const tiles = [
    { label: d.admin.overview.revenue, value: formatEGP(revenue, locale), icon: BanknoteIcon, tone: "bg-brand-50 text-brand-700" },
    { label: d.admin.overview.orders, value: String(ordersCount), icon: ShoppingCart, tone: "bg-sand-100 text-sand-700" },
    { label: d.admin.overview.pendingOrders, value: String(kpi.pending ?? 0), icon: Clock, tone: "bg-coral-50 text-coral-700" },
    { label: d.admin.overview.deliveredOrders, value: String(kpi.delivered ?? 0), icon: PackageCheck, tone: "bg-lime-100 text-lime-700" },
    { label: d.admin.overview.customers, value: String(kpi.customers ?? 0), icon: Users, tone: "bg-brand-50 text-brand-700" },
    { label: d.admin.overview.avgOrder, value: formatEGP(num(kpi.avg_order), locale), icon: TrendingDown, tone: "bg-sand-100 text-sand-700" },
  ];

  const ranges = [
    { key: "today", label: d.admin.overview.dateRange.today },
    { key: "week", label: d.admin.overview.dateRange.week },
    { key: "month", label: d.admin.overview.dateRange.month },
    { key: "quarter", label: d.admin.overview.dateRange.quarter },
    { key: "all", label: d.admin.overview.dateRange.all },
  ];

  return (
    <div data-testid="admin-dashboard">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.overview.title}</h1>
          <p className="mt-1 text-sm text-charcoal-500">{d.admin.overview.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ranges.map((r) => (
            <Link
              key={r.key}
              href={`/${locale}/admin?range=${r.key}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                range === r.key ? "bg-charcoal-900 text-ivory" : "bg-white text-charcoal-600 hover:bg-charcoal-100"
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6" data-testid="kpi-tiles">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4">
            <span className={`grid size-9 place-items-center rounded-lg ${t.tone}`}>
              <t.icon className="size-4.5" />
            </span>
            <p className="mt-3 text-lg font-bold text-charcoal-900 price-num">{t.value}</p>
            <p className="text-[11px] font-medium text-charcoal-500">{t.label}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold text-charcoal-800">{d.admin.overview.revenueChart}</h2>
          <SalesChart
            data={salesSeries.map((r) => ({
              day: String(r.day),
              revenue: num(r.revenue),
              orders: Number(r.orders ?? 0),
            }))}
            locale={locale}
          />
        </div>
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-bold text-charcoal-800">{d.admin.overview.ordersChart}</h2>
          <StatusPie
            data={statusRows.map((r) => ({
              status: String(r.status),
              count: Number(r.count ?? 0),
              label: d.orders.statusFlow[String(r.status) as keyof typeof d.orders.statusFlow] ?? String(r.status),
            }))}
          />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Low stock */}
        <div className="card p-5" data-testid="low-stock">
          <h2 className="mb-3 text-sm font-bold text-charcoal-800">{d.admin.overview.lowStock}</h2>
          {lowStock.length === 0 ? (
            <p className="text-sm text-charcoal-500">{d.admin.overview.noLowStock}</p>
          ) : (
            <ul className="divide-y divide-charcoal-100">
              {lowStock.map((r) => (
                <li key={String(r.variant_id)} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-charcoal-800">{String(locale === "ar" ? r.name_ar : r.name_en)}</p>
                    <p className="text-[11px] text-charcoal-500">
                      {[locale === "ar" ? r.color_ar : r.color_en, locale === "ar" ? r.size_ar : r.size_en].filter(Boolean).join(" · ")}
                      {" — "}
                      <span className="font-mono">{String(r.sku ?? "")}</span>
                    </p>
                  </div>
                  <span className={`badge ${Number(r.on_hand) - Number(r.reserved) === 0 ? "bg-coral-100 text-coral-700" : "bg-sand-200 text-sand-700"}`}>
                    <span className="price-num">{Number(r.on_hand) - Number(r.reserved)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Top products */}
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-bold text-charcoal-800">{d.admin.overview.topProducts}</h2>
          {topProducts.length === 0 ? (
            <p className="text-sm text-charcoal-500">—</p>
          ) : (
            <ul className="divide-y divide-charcoal-100">
              {topProducts.map((r) => (
                <li key={String(r.id)} className="flex items-center gap-3 py-2.5">
                  <div className="relative h-11 w-9 shrink-0 overflow-hidden rounded-md bg-sand-100">
                    {r.image_path ? <Image src={storageUrl(String(r.image_path)) ?? ""} alt="" fill sizes="36px" className="object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-charcoal-800">{String(locale === "ar" ? r.name_ar : r.name_en)}</p>
                    <p className="text-[11px] text-charcoal-500">{d.admin.overview.topProducts}</p>
                  </div>
                  <span className="price-num badge-sand">{Number(r.sales_count)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent orders */}
      <div className="card mt-6 overflow-hidden p-0" data-testid="recent-orders">
        <div className="flex items-center justify-between border-b border-charcoal-100 px-5 py-4">
          <h2 className="text-sm font-bold text-charcoal-800">{d.admin.overview.recentOrders}</h2>
          <Link href={`/${locale}/admin/orders`} className="text-xs font-semibold text-brand-600 hover:text-brand-700">
            {d.common.viewAll}
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-charcoal-100">
                <th className="table-th">{d.orders.number}</th>
                <th className="table-th">{d.admin.orders.customer}</th>
                <th className="table-th">{d.common.status}</th>
                <th className="table-th">{d.common.date}</th>
                <th className="table-th">{d.common.total}</th>
                <th className="table-th"></th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.map((r) => (
                <tr key={String(r.id)} className="border-b border-charcoal-50 last:border-0">
                  <td className="table-td font-mono text-xs font-bold">{String(r.order_number)}</td>
                  <td className="table-td">{String(r.customer_name ?? "—")}</td>
                  <td className="table-td"><span className="badge-neutral">{d.orders.statusFlow[String(r.status) as keyof typeof d.orders.statusFlow] ?? String(r.status)}</span></td>
                  <td className="table-td text-xs text-charcoal-500">{formatDate(String(r.placed_at), locale)}</td>
                  <td className="table-td price-num font-semibold">{formatEGP(num(r.grand_total), locale)}</td>
                  <td className="table-td">
                    <Link href={`/${locale}/admin/orders/${r.id}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700">
                      {d.admin.overview.viewOrder}
                      <ArrowLeft className="size-3 rtl:rotate-180" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
