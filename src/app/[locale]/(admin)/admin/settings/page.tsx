import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { paymobConfigured } from "@/lib/payments/paymob";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.settings, robots: { index: false } };
}

export default async function AdminSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/settings`);

  const settings = await getStoreSettings();

  return (
    <div className="mx-auto max-w-4xl" data-testid="admin-settings">
      <h1 className="mb-2 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.settings}</h1>
      <p className="mb-6 text-sm text-charcoal-500">{locale === "ar" ? "بيانات المتجر، الإعلان العلوي، وسائل التواصل، وطرق الدفع." : "Store identity, announcement bar, socials, payment methods."}</p>
      <SettingsForm
        d={d}
        locale={locale}
        initial={{
          store_name_en: settings.store_name_en,
          store_name_ar: settings.store_name_ar,
          slogan_en: settings.slogan_en,
          slogan_ar: settings.slogan_ar,
          announcement_en: settings.announcement_en ?? "",
          announcement_ar: settings.announcement_ar ?? "",
          announcement_enabled: settings.announcement_enabled,
          support_email: settings.support_email ?? "",
          support_phone: settings.support_phone ?? "",
          whatsapp: settings.whatsapp ?? "",
          address: settings.address ?? "",
          instagram_url: settings.instagram_url ?? "",
          facebook_url: settings.facebook_url ?? "",
          tiktok_url: settings.tiktok_url ?? "",
          instagram_handle: settings.instagram_handle ?? "",
          cod_enabled: settings.cod_enabled,
          card_enabled: settings.card_enabled,
          default_free_threshold: settings.default_free_threshold,
          cod_fee: settings.cod_fee,
        }}
        paymobConfigured={paymobConfigured()}
      />
    </div>
  );
}
