import { notFound } from "next/navigation";
import { one } from "@/lib/db";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ShopListView, type ShopSearchParams } from "@/components/store/ShopListView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; category: string }> }) {
  const { locale: raw, category } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const cat = await one<{ name_en: string; name_ar: string }>(`SELECT name_en, name_ar FROM categories WHERE slug = $1`, [category]);
  if (!cat) return { title: "404" };
  return { title: locale === "ar" ? cat.name_ar : cat.name_en };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; category: string }>;
  searchParams: Promise<ShopSearchParams>;
}) {
  const { locale: raw, category } = await params;
  const sp = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;

  const cat = await one<Record<string, unknown>>(`SELECT * FROM categories WHERE slug = $1 AND is_active = true`, [category]);
  if (!cat) notFound();

  return (
    <ShopListView
      locale={locale}
      searchParams={sp}
      lockedCategory={category}
      title={locale === "ar" ? String(cat.name_ar) : String(cat.name_en)}
    />
  );
}
