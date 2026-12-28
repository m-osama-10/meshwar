import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locales, defaultLocale, dir, isValidLocale, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getStoreSettings } from "@/lib/settings";
import "../globals.css";
import { Toaster } from "@/components/ui/Toaster";
import { Analytics } from "@/components/store/Analytics";

/* IBM Plex Sans / IBM Plex Sans Arabic are self-hosted via @fontsource
   (imported in globals.css) — see --font-plex-ar / --font-plex-en there. */

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

const SITE_URL = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: d.meta.titleSuffix,
      template: `%s | ${d.common.brandAr}`,
    },
    description: d.meta.description,
    openGraph: {
      type: "website",
      siteName: "مشوار | Meshwar",
      title: d.meta.titleSuffix,
      description: d.meta.description,
      locale: locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: locale === "ar" ? "en_US" : "ar_EG",
    },
    alternates: {
      canonical: `${SITE_URL}/${locale}`,
      languages: { ar: `${SITE_URL}/ar`, en: `${SITE_URL}/en`, "x-default": `${SITE_URL}/ar` },
    },
    icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isValidLocale(raw)) notFound();
  const locale: Locale = raw;
  const settings = await getStoreSettings();

  return (
    <html lang={locale} dir={dir(locale)}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[200] focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white">
          {locale === "ar" ? "تخطَّ إلى المحتوى" : "Skip to content"}
        </a>
        {children}
        <Toaster />
        <Analytics
          locale={locale}
          metaPixelId={settings.meta_pixel_id}
          gaId={settings.ga_id}
        />
      </body>
    </html>
  );
}
