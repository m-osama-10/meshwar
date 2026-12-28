import { notFound } from "next/navigation";
import Link from "next/link";
import { getContentPage } from "@/lib/settings";
import { RichText } from "@/components/ui/RichText";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

const KNOWN = new Set(["faq", "shipping-policy", "returns", "privacy", "terms"]);

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  if (!KNOWN.has(slug)) return { title: "404" };
  const page = await getContentPage(slug);
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  if (!page) return { title: "404" };
  return { title: locale === "ar" ? page.title_ar : page.title_en };
}

export default async function ContentPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  if (!KNOWN.has(slug)) notFound();
  const page = await getContentPage(slug);
  if (!page) notFound();
  const d = getDictionary(locale);

  return (
    <div className="container-meshwar max-w-3xl py-12 sm:py-16">
      <nav className="mb-6 text-xs text-charcoal-500">
        <Link href={`/${locale}`} className="hover:text-charcoal-900">{d.nav.home}</Link>
        <span className="mx-2">/</span>
        <span className="font-medium text-charcoal-800">{locale === "ar" ? page.title_ar : page.title_en}</span>
      </nav>
      <h1 className="mb-8 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">
        {locale === "ar" ? page.title_ar : page.title_en}
      </h1>
      <article className="rounded-2xl border border-charcoal-100 bg-white p-6 sm:p-10">
        <RichText
          className="text-[15px] leading-relaxed text-charcoal-700"
          content={locale === "ar" ? (page.body_ar ?? "") : (page.body_en ?? "")}
        />
      </article>
    </div>
  );
}
