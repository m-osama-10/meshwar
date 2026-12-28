import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ContentManager } from "@/components/admin/ContentManager";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.banners, robots: { index: false } };
}

export default async function AdminContentPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/content`);

  const [banners, sections] = await Promise.all([
    q<Record<string, unknown>>(`SELECT * FROM banners ORDER BY placement, sort_order`),
    q<Record<string, unknown>>(`SELECT key, is_enabled, sort_order, config FROM homepage_sections ORDER BY sort_order`),
  ]);

  return (
    <div data-testid="admin-content">
      <h1 className="mb-2 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.banners}</h1>
      <p className="mb-6 text-sm text-charcoal-500">{locale === "ar" ? "تحكم في بانرات المتجر وترتيب وإظهار أقسام الصفحة الرئيسية." : "Control store banners and homepage section order/visibility."}</p>
      <ContentManager
        d={d}
        locale={locale}
        banners={banners.map((b) => ({
          id: String(b.id),
          placement: String(b.placement),
          title_en: String(b.title_en ?? ""),
          title_ar: String(b.title_ar ?? ""),
          subtitle_en: (b.subtitle_en as string) ?? "",
          subtitle_ar: (b.subtitle_ar as string) ?? "",
          cta_label_en: (b.cta_label_en as string) ?? "",
          cta_label_ar: (b.cta_label_ar as string) ?? "",
          cta_url: (b.cta_url as string) ?? "",
          image_path: (b.image_path as string) ?? null,
          is_active: Boolean(b.is_active),
          sort_order: Number(b.sort_order ?? 0),
        }))}
        sections={sections.map((s) => ({
          key: String(s.key),
          is_enabled: Boolean(s.is_enabled),
          sort_order: Number(s.sort_order ?? 0),
        }))}
      />
    </div>
  );
}
