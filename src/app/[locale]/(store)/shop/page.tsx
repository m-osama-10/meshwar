import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ShopListView, type ShopSearchParams } from "@/components/store/ShopListView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  return { title: d.shop.title };
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<ShopSearchParams>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const safe = isValidLocale(locale) ? locale : defaultLocale;
  const d = getDictionary(safe);
  const title = sp.q ? `${d.common.search}: “${sp.q}”` : d.shop.title;
  return <ShopListView locale={safe} searchParams={sp} title={title} />;
}
