import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { q, num } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatDate, formatEGP } from "@/lib/format";
import { CouponsManager } from "@/components/admin/CouponsManager";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.coupons, robots: { index: false } };
}

export default async function AdminCouponsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/coupons`);

  const rows = await q<Record<string, unknown>>(`SELECT * FROM coupons ORDER BY created_at DESC LIMIT 100`);

  return (
    <div data-testid="admin-coupons">
      <h1 className="mb-6 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.coupons}</h1>
      <CouponsManager
        d={d}
        locale={locale}
        coupons={rows.map((r) => ({
          id: String(r.id),
          code: String(r.code),
          type: String(r.type),
          value: num(r.value),
          min_order_amount: num(r.min_order_amount),
          max_uses: r.max_uses === null ? null : Number(r.max_uses),
          max_uses_per_user: r.max_uses_per_user === null ? null : Number(r.max_uses_per_user),
          used_count: Number(r.used_count ?? 0),
          starts_at: r.starts_at ? formatDate(String(r.starts_at), locale) : null,
          ends_at: r.ends_at ? formatDate(String(r.ends_at), locale) : null,
          is_active: Boolean(r.is_active),
        }))}
      />
    </div>
  );
}
