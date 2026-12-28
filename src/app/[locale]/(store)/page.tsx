import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Sparkles, ShieldCheck, RefreshCcw, MessageCircle, Truck, Banknote } from "lucide-react";
import { getHomepageSections, getStoreSettings, getContentPage } from "@/lib/settings";
import {
  getNewArrivals, getBestSellers, getSeasonalProducts,
  getCollections, getBanners, getSaleProducts,
  type ProductCard as ProductCardData,
} from "@/lib/catalog";
import { ProductCard } from "@/components/store/ProductCard";
import { NewsletterForm } from "@/components/store/NewsletterForm";
import { Logo } from "@/components/brand/Logo";
import { storageUrl } from "@/lib/storage";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";
import { StarRating } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

type SectionKey =
  | "hero" | "new_arrivals" | "featured_collections" | "promo" | "best_sellers"
  | "categories" | "seasonal" | "story" | "testimonials" | "instagram" | "newsletter";

function SectionHeader({ title, subtitle, href, cta }: { title: string; subtitle?: string; href?: string; cta?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-charcoal-500">{subtitle}</p>}
      </div>
      {href && cta && (
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          {cta}
          <ArrowRight className="size-4 transition-transform group-hover:-translate-x-0.5 rtl:inline rtl:rotate-180 ltr:hidden" />
          <ArrowLeft className="hidden size-4 transition-transform group-hover:translate-x-0.5 ltr:inline rtl:hidden" />
        </Link>
      )}
    </div>
  );
}

function ProductGrid({ products, savedIds, locale }: { products: ProductCardData[]; savedIds: string[]; locale: Locale }) {
  if (!products.length) return null;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} saved={savedIds.includes(p.id)} priority={i < 4} />
      ))}
    </div>
  );
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const other = locale === "ar" ? "en" : "ar";
  const pick = (o: { name_en?: string; name_ar?: string; title_en?: string | null; title_ar?: string | null; subtitle_en?: string | null; subtitle_ar?: string | null }) =>
    locale === "ar"
      ? (o.title_ar ?? o.name_ar ?? o.subtitle_ar ?? "")
      : (o.title_en ?? o.name_en ?? o.subtitle_en ?? "");

  const [sections, settings, sessionless] = await Promise.all([
    getHomepageSections(),
    getStoreSettings(),
    getContentPage("about"),
  ]);

  const [newArrivals, bestSellers, seasonal, collections, banners, saleProducts] = await Promise.all([
    getNewArrivals(8),
    getBestSellers(8),
    getSeasonalProducts(4),
    getCollections(),
    getBanners(),
    getSaleProducts(4),
  ]);

  const heroBanner = banners.find((b) => b.placement === "hero");
  const midBanners = banners.filter((b) => b.placement === "mid");
  const featuredCollections = collections.filter((c) => !c.is_seasonal).slice(0, 3);

  const wishlistIds: string[] = []; // homepage renders public grid; wishlist state loads per card

  const enabled = new Set(sections.map((s) => s.key));

  return (
    <div className="space-y-14 pb-16 sm:space-y-20">
      {/* ── Hero ─────────────────────────────────────────────── */}
      {enabled.has("hero") && (
        <section className="relative overflow-hidden bg-ivory" data-testid="hero">
          <div className="grid lg:grid-cols-[1.05fr_1fr]">
            {/* Copy */}
            <div className="order-2 flex flex-col items-start justify-center px-4 py-12 sm:px-6 lg:order-1 lg:py-0 lg:ps-10 xl:ps-16">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-sand-300 bg-sand-100 px-4 py-1.5 text-xs font-semibold text-sand-700">
                <Sparkles className="size-3.5" />
                {locale === "ar" ? "أزياء مصرية — لبس كل مشوار" : "Egyptian fashion — outfits for every journey"}
              </p>
              <h1 className="max-w-xl text-4xl font-bold leading-[1.15] tracking-tight text-charcoal-900 sm:text-5xl xl:text-6xl">
                {(heroBanner && pick(heroBanner)) || d.home.heroTitle}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-charcoal-500 sm:text-lg">
                {(heroBanner && (locale === "ar" ? heroBanner.subtitle_ar : heroBanner.subtitle_en)) || d.home.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href={`/${locale}/new-arrivals`} className="btn-primary !px-7">
                  {(heroBanner && (locale === "ar" ? heroBanner.cta_label_ar : heroBanner.cta_label_en)) || d.home.heroCta}
                  <ArrowLeft className="size-4 rtl:hidden" />
                  <ArrowRight className="size-4 ltr:hidden rtl:rotate-180" />
                </Link>
                <Link
                  href={`/${locale}/#collections`}
                  className="inline-flex items-center justify-center rounded-full border border-charcoal-300 px-7 py-3 text-sm font-semibold text-charcoal-900 transition-all hover:border-charcoal-900 hover:bg-charcoal-900 hover:text-ivory"
                >
                  {d.home.heroCtaSecondary}
                </Link>
              </div>
            </div>
            {/* Photo */}
            <div className="relative order-1 min-h-[300px] w-full sm:min-h-[400px] lg:order-2 lg:min-h-[560px]">
              <Image
                src={storageUrl(heroBanner?.image_path ?? "site/hero.webp") ?? ""}
                alt=""
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>
      )}


      {/* ── Shop by journey (occasions) ──────────────────────── */}
      {enabled.has("categories") && (
        <section className="container-meshwar" data-testid="occasions">
          <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
            {d.home.occasions.map((o) => (
              <Link
                key={o.key}
                href={`/${locale}/shop?occasion=${o.key}`}
                className="group flex overflow-hidden rounded-2xl bg-sand-100 ring-1 ring-sand-200/70 transition-all hover:shadow-lg hover:ring-sand-300"
              >
                <div className="flex flex-1 flex-col items-start justify-center gap-2 p-5 sm:p-6">
                  <h3 className="text-base font-bold text-charcoal-900 sm:text-lg">{o.title}</h3>
                  <p className="text-xs leading-relaxed text-charcoal-500">{o.sub}</p>
                  <span className="mt-1 inline-flex items-center rounded-full border border-charcoal-300 bg-white px-4 py-1.5 text-xs font-semibold text-charcoal-900 transition-colors group-hover:border-charcoal-900 group-hover:bg-charcoal-900 group-hover:text-ivory">
                    {d.common.shopNow}
                  </span>
                </div>
                <div className="relative aspect-[4/3] w-[46%] shrink-0 sm:aspect-auto sm:min-h-[150px]">
                  <Image
                    src={storageUrl(`site/occ-${o.key}.webp`) ?? ""}
                    alt={o.title}
                    fill
                    sizes="(max-width: 768px) 46vw, 15vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Services strip ───────────────────────────────────── */}
      {enabled.has("hero") && (
        <section className="border-y border-charcoal-100 bg-ivory-dark/50" data-testid="services">
          <div className="container-meshwar grid grid-cols-1 gap-2.5 py-4 text-sm font-medium text-charcoal-700 sm:grid-cols-3">
            <span className="inline-flex items-center justify-center gap-2">
              <Truck className="size-4 text-brand-600" />
              {d.home.services.delivery}
            </span>
            <span className="inline-flex items-center justify-center gap-2 sm:border-x sm:border-charcoal-100">
              <Banknote className="size-4 text-brand-600 sm:mx-1" />
              {d.home.services.cod}
            </span>
            <span className="inline-flex items-center justify-center gap-2">
              <RefreshCcw className="size-4 text-brand-600" />
              {d.home.services.returns}
            </span>
          </div>
        </section>
      )}

      {/* ── New arrivals ─────────────────────────────────────── */}
      {enabled.has("new_arrivals") && newArrivals.length > 0 && (
        <section className="container-meshwar" data-testid="new-arrivals">
          <SectionHeader title={d.home.newArrivals} subtitle={d.home.newArrivalsSub} href={`/${locale}/new-arrivals`} cta={d.common.viewAll} />
          <ProductGrid products={newArrivals} savedIds={wishlistIds} locale={locale} />
        </section>
      )}

      {/* ── Featured collections ─────────────────────────────── */}
      {enabled.has("featured_collections") && featuredCollections.length > 0 && (
        <section id="collections" className="container-meshwar scroll-mt-24">
          <SectionHeader title={d.home.featuredCollections} subtitle={d.home.featuredCollectionsSub} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredCollections.map((c) => (
              <Link
                key={c.id}
                href={`/${locale}/collections/${c.slug}`}
                className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-2xl bg-sand-200 sm:aspect-[3/4]"
              >
                {c.image_path && (
                  <Image
                    src={storageUrl(c.image_path) ?? ""}
                    alt={pick(c)}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950/80 via-charcoal-950/10 to-transparent" />
                <div className="relative p-6 text-ivory">
                  <h3 className="text-lg font-bold">{pick(c)}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-ivory/75">{locale === "ar" ? c.desc_ar : c.desc_en}</p>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-sand-300">
                    {d.common.viewAll}
                    <ArrowRight className="size-3.5 rtl:rotate-180" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Promo banners ────────────────────────────────────── */}
      {enabled.has("promo") && midBanners.length > 0 && (
        <section className="container-meshwar space-y-5">
          {midBanners.slice(0, 1).map((b) => (
            <Link
              key={b.id}
              href={`/${locale}${(b.cta_url ?? "/offers").replace(/^\/(ar|en)/, "")}`}
              className="group relative flex min-h-56 items-center overflow-hidden rounded-2xl bg-coral-500"
            >
              {b.image_path && (
                <Image src={storageUrl(b.image_path) ?? ""} alt="" fill sizes="100vw" className="object-cover opacity-45 transition-transform duration-700 group-hover:scale-105" />
              )}
              <div className="relative z-10 p-8 text-white sm:p-12">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">{d.common.sale}</p>
                <h3 className="mt-2 max-w-lg text-2xl font-bold leading-snug sm:text-3xl">{pick(b)}</h3>
                <p className="mt-1.5 text-sm text-white/85">{locale === "ar" ? b.subtitle_ar : b.subtitle_en}</p>
                <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-coral-600">
                  {locale === "ar" ? b.cta_label_ar : b.cta_label_en}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </span>
              </div>
            </Link>
          ))}
          {midBanners.slice(1, 2).map((b) => (
            <Link
              key={b.id}
              href={`/${locale}${(b.cta_url ?? "/shop").replace(/^\/(ar|en)/, "")}`}
              className="group relative flex min-h-44 items-center overflow-hidden rounded-2xl bg-sand-500"
            >
              {b.image_path && (
                <Image src={storageUrl(b.image_path) ?? ""} alt="" fill sizes="100vw" className="object-cover opacity-35 transition-transform duration-700 group-hover:scale-105" />
              )}
              <div className="relative z-10 p-8 text-charcoal-900 sm:p-10">
                <h3 className="text-xl font-bold sm:text-2xl">{pick(b)}</h3>
                <p className="mt-1 text-sm text-charcoal-800/80">{locale === "ar" ? b.subtitle_ar : b.subtitle_en}</p>
              </div>
            </Link>
          ))}
        </section>
      )}

      {/* ── Best sellers ─────────────────────────────────────── */}
      {enabled.has("best_sellers") && bestSellers.length > 0 && (
        <section className="container-meshwar">
          <SectionHeader title={d.home.bestSellers} subtitle={d.home.bestSellersSub} href={`/${locale}/shop?sort=bestselling`} cta={d.common.viewAll} />
          <ProductGrid products={bestSellers} savedIds={wishlistIds} locale={locale} />
        </section>
      )}

      {/* ── Seasonal ─────────────────────────────────────────── */}
      {enabled.has("seasonal") && seasonal.length > 0 && (
        <section className="container-meshwar">
          <SectionHeader title={d.home.seasonal} subtitle={d.home.seasonalSub} />
          <ProductGrid products={seasonal} savedIds={wishlistIds} locale={locale} />
        </section>
      )}

      {/* ── Brand story ──────────────────────────────────────── */}
      {enabled.has("story") && (
        <section className="bg-sand-100 py-14 sm:py-20">
          <div className="container-meshwar grid items-center gap-10 lg:grid-cols-2">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
              <Image
                src={storageUrl("site/atelier.webp") ?? ""}
                alt="مشوار atelier"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute bottom-4 start-4 rounded-full bg-charcoal-900/85 px-4 py-2 text-xs font-semibold text-ivory backdrop-blur">
                {d.home.storyBadge}
              </div>
            </div>
            <div>
              <Logo variant="en" size="sm" className="mb-4 !items-start" />
              <h2 className="section-title">{d.home.storyTitle}</h2>
              <p className="mt-4 leading-relaxed text-charcoal-700">{d.home.storyText}</p>
              <div className="mt-7 grid gap-4 sm:grid-cols-3">
                {[
                  { icon: Sparkles, ...d.home.storyValues.quality },
                  { icon: ShieldCheck, ...d.home.storyValues.fit },
                  { icon: MessageCircle, ...d.home.storyValues.service },
                ].map((v, i) => (
                  <div key={i} className="rounded-xl bg-white p-4 shadow-sm">
                    <v.icon className="size-5 text-brand-600" />
                    <h4 className="mt-2.5 text-sm font-bold text-charcoal-900">{v.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-charcoal-500">{v.text}</p>
                  </div>
                ))}
              </div>
              <Link href={`/${locale}/about`} className="btn-outline mt-7 !py-2.5">{d.nav.about}</Link>
            </div>
          </div>
        </section>
      )}

      {/* ── Testimonials ─────────────────────────────────────── */}
      {enabled.has("testimonials") && (
        <section className="container-meshwar">
          <SectionHeader title={d.home.testimonialsTitle} />
          <div className="grid gap-5 md:grid-cols-3">
            {(sections.find((s) => s.key === "testimonials")?.config.items as
              { name: string; city: string; text_en: string; text_ar: string; rating: number }[] | undefined)?.map((t, i) => (
              <figure key={i} className="card flex flex-col gap-3 p-6">
                <StarRating value={t.rating} />
                <blockquote className="flex-1 text-sm leading-relaxed text-charcoal-700">
                  “{locale === "ar" ? t.text_ar : t.text_en}”
                </blockquote>
                <figcaption className="text-xs font-semibold text-charcoal-500">
                  {t.name} — {t.city}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ── Sale strip (second chance) ───────────────────────── */}
      {enabled.has("promo") && saleProducts.length >= 4 && (
        <section className="container-meshwar">
          <SectionHeader title={d.common.sale} subtitle={d.home.promoText} href={`/${locale}/offers`} cta={d.home.promoCta} />
          <ProductGrid products={saleProducts} savedIds={wishlistIds} locale={locale} />
        </section>
      )}

      {/* ── Instagram ────────────────────────────────────────── */}
      {enabled.has("instagram") && settings.instagram_images.length > 0 && (
        <section className="container-meshwar">
          <SectionHeader
            title={d.home.instagramTitle}
            subtitle={d.home.instagramSub}
            href={settings.instagram_url ?? undefined}
            cta={d.footer.followUs}
          />
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8 sm:gap-3">
            {settings.instagram_images.slice(0, 8).map((img, i) => (
              <a
                key={i}
                href={settings.instagram_url ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative aspect-square overflow-hidden rounded-lg bg-sand-100"
                aria-label="Instagram"
              >
                <Image src={storageUrl(img) ?? ""} alt="" fill sizes="(max-width: 640px) 25vw, 12vw" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                <span className="absolute inset-0 grid place-items-center bg-charcoal-950/0 text-white opacity-0 transition-all group-hover:bg-charcoal-950/40 group-hover:opacity-100">
                  <span className="text-xs font-bold">@{settings.instagram_handle || "meshwar.eg"}</span>
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* ── Newsletter ───────────────────────────────────────── */}
      {enabled.has("newsletter") && (
        <section className="container-meshwar">
          <div className="flex flex-col items-center gap-6 rounded-3xl bg-charcoal-900 px-6 py-14 text-center text-ivory sm:px-12">
            <Logo variant="ar" size="lg" light />
            <div>
              <h2 className="text-2xl font-bold">{d.home.newsletterTitle}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-ivory/70">{d.home.newsletterText}</p>
            </div>
            <NewsletterForm locale={locale} />
            <p className="text-[11px] text-ivory/50">{d.footer.newsletterMini}</p>
          </div>
        </section>
      )}
    </div>
  );
}
