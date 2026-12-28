import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ShippingRatesManager } from "@/components/admin/ShippingRatesManager";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.shipping, robots: { index: false } };
}

export default async function AdminShippingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/shipping`);

  const rows = await q<Record<string, unknown>>(`SELECT * FROM shipping_rates ORDER BY sort_order`);
  const settings = await q<Record<string, unknown>>(`SELECT default_free_threshold, cod_fee FROM store_settings WHERE id = 1`).then((r) => r[0]);

  return (
    <div data-testid="admin-shipping">
      <h1 className="mb-2 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.shipping}</h1>
      <p className="mb-6 text-sm text-charcoal-500">{locale === "ar" ? "أسعار الشحن لكل محافظة + رسوم الدفع عند الاستلام + عتبة الشحن المجاني." : "Per-governorate rates, COD fee and free-shipping threshold."}</p>
      <ShippingRatesManager
        d={d}
        locale={locale}
        defaultFreeThreshold={Number(settings?.default_free_threshold ?? 0)}
        codFee={Number(settings?.cod_fee ?? 0)}
        rates={rows.map((r) => ({
          governorate: String(r.governorate),
          fee: Number(r.fee),
          free_threshold: r.free_threshold === null ? null : Number(r.free_threshold),
          cod_fee: Number(r.cod_fee),
          est_days_min: Number(r.est_days_min),
          est_days_max: Number(r.est_days_max),
          is_enabled: Boolean(r.is_enabled),
        }))}
      />
    </div>
  );
}
