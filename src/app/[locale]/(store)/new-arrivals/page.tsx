import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ShopListView, type ShopSearchParams } from "@/components/store/ShopListView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  return { title: d.nav.newArrivals };
}

export default async function NewArrivalsPage({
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
  return <ShopListView locale={safe} searchParams={{ ...sp, sort: sp.sort ?? "newest" }} title={d.nav.newArrivals} />;
}
