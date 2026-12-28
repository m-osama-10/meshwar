import Link from "next/link";
import Image from "next/image";
import { Sparkles, ShieldCheck, MessageCircle } from "lucide-react";
import { getContentPage, getStoreSettings } from "@/lib/settings";
import { RichText } from "@/components/ui/RichText";
import { Logo } from "@/components/brand/Logo";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { storageUrl } from "@/lib/storage-url";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const page = await getContentPage("about");
  return {
    title: page ? (locale === "ar" ? page.title_ar : page.title_en) : "About",
    description: (locale === "ar" ? page?.body_ar : page?.body_en)?.replace(/[#*\n]/g, " ").slice(0, 200),
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const [page, settings] = await Promise.all([getContentPage("about"), getStoreSettings()]);

  const values = [
    { icon: Sparkles, ...d.home.storyValues.quality },
    { icon: ShieldCheck, ...d.home.storyValues.fit },
    { icon: MessageCircle, ...d.home.storyValues.service },
  ];

  return (
    <div className="pb-16">
      {/* Hero */}
      <section className="relative flex min-h-[38vh] items-end overflow-hidden bg-charcoal-900">
        <Image src={storageUrl("site/atelier.webp") ?? ""} alt="" fill priority sizes="100vw" className="object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950/90 to-transparent" />
        <div className="container-meshwar relative py-14 text-ivory">
          <Logo variant={locale === "ar" ? "ar" : "en"} size="lg" light className="mb-4 !items-start" />
          <h1 className="text-3xl font-bold sm:text-4xl">{locale === "ar" ? page?.title_ar ?? "عن مَشوار" : page?.title_en ?? "About MESHWAR"}</h1>
          <p className="mt-3 text-lg text-sand-300">{locale === "ar" ? settings.slogan_ar : settings.slogan_en}</p>
        </div>
      </section>

      <div className="container-meshwar max-w-3xl py-12">
        {page && (
          <article className="text-[15px] leading-relaxed text-charcoal-700">
            <RichText content={locale === "ar" ? page.body_ar ?? "" : page.body_en ?? ""} />
          </article>
        )}

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {values.map((v, i) => (
            <div key={i} className="rounded-xl bg-white p-5 shadow-sm border border-charcoal-100">
              <v.icon className="size-6 text-brand-600" />
              <h3 className="mt-3 text-sm font-bold text-charcoal-900">{v.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-charcoal-500">{v.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-sand-100 p-8 text-center">
          <p className="text-lg font-bold text-charcoal-900">{locale === "ar" ? d.home.storyBadge : "Since 2021 — Cairo, Egypt"}</p>
          <p className="mt-2 text-sm text-charcoal-600">{locale === "ar" ? settings.slogan_ar : settings.slogan_en}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/${locale}/shop`} className="btn-primary">{d.nav.shop}</Link>
            <Link href={`/${locale}/contact`} className="btn-outline">{d.nav.contact}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
