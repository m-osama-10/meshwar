import { getDictionary } from "@/lib/i18n/dictionaries";
import { getStoreSettings } from "@/lib/settings";
import { getSession } from "@/lib/auth";
import { getCategories } from "@/lib/catalog";
import { q } from "@/lib/db";
import { getCartState, readCartToken } from "@/lib/cart";
import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { LocaleProvider } from "@/components/store/LocaleProvider";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const settings = await getStoreSettings();

  const [session, categories, collections] = await Promise.all([
    getSession(),
    getCategories(),
    q<{ slug: string; name_en: string; name_ar: string }>(
      `SELECT slug, name_en, name_ar FROM collections WHERE is_active = true ORDER BY sort_order`,
    ),
  ]);

  let cartCount = 0;
  const token = await readCartToken();
  if (token) {
    const state = await getCartState(session?.id ?? null);
    cartCount = state.items.reduce((s, i) => s + i.quantity, 0);
  }
  let wishlistCount = 0;
  if (session) {
    const rows = await q<{ c: string }>(`SELECT count(*) AS c FROM wishlist_items WHERE wishlist_id = $1`, [session.id]);
    wishlistCount = Number(rows[0]?.c ?? 0);
  }

  const announcement =
    settings.announcement_enabled
      ? (locale === "ar" ? settings.announcement_ar : settings.announcement_en)
      : null;

  return (
    <LocaleProvider locale={locale}>
      <div className="flex min-h-screen flex-col">
        <Header
          locale={locale}
          d={d}
          announcement={announcement}
          categories={categories.map((c) => ({
            id: c.id, slug: c.slug, name_en: c.name_en, name_ar: c.name_ar,
            parent_id: c.parent_id, parent_slug: null,
          }))}
          collections={collections}
          cartCount={cartCount}
          wishlistCount={wishlistCount}
          userName={session?.fullName ?? null}
          isAdmin={session?.role === "admin" || session?.role === "superadmin"}
        />
        <main id="main" className="flex-1">{children}</main>
        <Footer locale={locale} d={d} settings={settings} />
      </div>
    </LocaleProvider>
  );
}
