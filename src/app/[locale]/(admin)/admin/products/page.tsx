import Link from "next/link";
import Image from "next/image";
import { isAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatEGP } from "@/lib/format";
import { storageUrl } from "@/lib/storage-url";
import { ProductStatusButtons } from "@/components/admin/ProductStatusButtons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.products.title, robots: { index: false } };
}

export default async function AdminProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string; status?: string; category?: string }>;
}) {
  const { locale: raw } = await params;
  const { q: search, status, category } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/products`);

  const rows = await q<Record<string, unknown>>(
    `SELECT p.id, p.slug, p.sku_base, p.name_en, p.name_ar, p.regular_price, p.sale_price, p.status,
            p.is_featured, p.is_bestseller, p.is_new_arrival,
            c.name_en AS cat_en, c.name_ar AS cat_ar,
            (SELECT path FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_path,
            (SELECT COALESCE(sum(i.on_hand - i.reserved), 0) FROM product_variants pv JOIN inventory i ON i.variant_id = pv.id WHERE pv.product_id = p.id) AS stock
     FROM products p LEFT JOIN categories c ON c.id = p.category_id
     WHERE ($1 = '' OR p.name_en ILIKE '%' || $1 || '%' OR p.name_ar ILIKE '%' || $1 || '%' OR p.sku_base ILIKE '%' || $1 || '%')
       AND ($2 = '' OR p.status = $2)
       AND ($3::uuid IS NULL OR p.category_id = $3::uuid)
     ORDER BY p.created_at DESC LIMIT 200`,
    [search ?? "", status ?? "", category || null],
  );

  const cats = await q<Record<string, unknown>>(`SELECT id, name_en, name_ar FROM categories ORDER BY sort_order`);
  const statusLabel = (s: string) =>
    s === "active" ? d.admin.products.statusActive : s === "inactive" ? d.admin.products.statusInactive : d.admin.products.statusArchived;
  const statusClass = (s: string) =>
    s === "active" ? "badge-lime" : s === "inactive" ? "badge-sand" : "badge-neutral";

  return (
    <div data-testid="admin-products">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.products.title}</h1>
        <Link href={`/${locale}/admin/products/new`} className="btn-primary !py-2.5 text-sm" data-testid="add-product">
          + {d.admin.products.add}
        </Link>
      </div>

      {/* Filters */}
      <form method="get" className="card mb-5 flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1 min-w-48">
          <label className="label">{d.common.search}</label>
          <input name="q" defaultValue={search ?? ""} className="input !h-10" placeholder={d.admin.products.searchPlaceholder} />
        </div>
        <div>
          <label className="label">{d.admin.products.filterStatus}</label>
          <select name="status" defaultValue={status ?? ""} className="input !h-10 w-40">
            <option value="">{d.common.all}</option>
            <option value="active">{d.admin.products.statusActive}</option>
            <option value="inactive">{d.admin.products.statusInactive}</option>
            <option value="archived">{d.admin.products.statusArchived}</option>
          </select>
        </div>
        <div>
          <label className="label">{d.admin.products.filterCategory}</label>
          <select name="category" defaultValue={category ?? ""} className="input !h-10 w-48">
            <option value="">{d.common.all}</option>
            {cats.map((c) => (
              <option key={String(c.id)} value={String(c.id)}>{String(locale === "ar" ? c.name_ar : c.name_en)}</option>
            ))}
          </select>
        </div>
        <button className="btn-dark !py-2.5 text-sm">{d.common.apply}</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr className="border-b border-charcoal-100">
              <th className="table-th">{d.admin.products.name}</th>
              <th className="table-th">{d.admin.products.sku}</th>
              <th className="table-th">{d.admin.products.price}</th>
              <th className="table-th">{d.admin.products.stock}</th>
              <th className="table-th">{d.admin.products.status}</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)} className="border-b border-charcoal-50 last:border-0 hover:bg-sand-50/50" data-testid="product-row">
                <td className="table-td">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-sand-100">
                      {r.image_path ? <Image src={storageUrl(String(r.image_path)) ?? ""} alt="" fill sizes="40px" className="object-cover" /> : null}
                    </div>
                    <div>
                      <Link href={`/${locale}/admin/products/${r.id}`} className="text-sm font-semibold text-charcoal-900 hover:text-brand-600">
                        {String(locale === "ar" ? r.name_ar : r.name_en)}
                      </Link>
                      <p className="text-[11px] text-charcoal-400">{String(locale === "ar" ? r.cat_ar : r.cat_en)}</p>
                    </div>
                  </div>
                </td>
                <td className="table-td font-mono text-xs">{String(r.sku_base ?? "")}</td>
                <td className="table-td price-num">
                  {r.sale_price ? (
                    <span>
                      <span className="font-semibold text-coral-600">{formatEGP(Number(r.sale_price), locale)}</span>
                      <span className="ms-1.5 text-xs text-charcoal-400 line-through">{formatEGP(Number(r.regular_price), locale)}</span>
                    </span>
                  ) : (
                    formatEGP(Number(r.regular_price), locale)
                  )}
                </td>
                <td className="table-td">
                  <span className={`price-num ${Number(r.stock) === 0 ? "font-bold text-coral-600" : Number(r.stock) <= 5 ? "font-bold text-sand-700" : ""}`}>
                    {Number(r.stock)}
                  </span>
                </td>
                <td className="table-td"><span className={statusClass(String(r.status))}>{statusLabel(String(r.status))}</span></td>
                <td className="table-td">
                  <div className="flex items-center justify-end gap-2">
                    <ProductStatusButtons
                      productId={String(r.id)}
                      status={String(r.status)}
                      labels={{
                        activate: d.admin.products.statusActive,
                        deactivate: d.admin.products.statusInactive,
                        archive: d.admin.products.archive,
                        unarchive: d.admin.products.unarchive,
                      }}
                    />
                    <Link href={`/${locale}/admin/products/${r.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">{d.common.edit}</Link>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="table-td py-10 text-center text-charcoal-400">—</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
