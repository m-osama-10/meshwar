import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { ShopListView, type ShopSearchParams } from "@/components/store/ShopListView";
import { BannersStrip } from "@/components/store/BannersStrip";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  return { title: d.nav.offers };
}

export default async function OffersPage({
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
  return (
    <>
      <BannersStrip placement="mid" locale={safe} />
      <ShopListView locale={safe} searchParams={{ ...sp, sale: "1" }} title={d.nav.offers} />
    </>
  );
}
