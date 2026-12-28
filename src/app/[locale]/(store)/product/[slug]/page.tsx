import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts, getReviews, incrementViewCount } from "@/lib/catalog";
import { getWishlist } from "@/lib/orders";
import { getSession } from "@/lib/auth";
import { ProductDetail } from "@/components/store/ProductDetailClient";
import { ProductCard } from "@/components/store/ProductCard";
import { StarRating } from "@/components/ui/primitives";
import { SectionHeader } from "@/components/store/HomeSection";
import { RichText } from "@/components/ui/RichText";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/format";
import { storageUrl } from "@/lib/storage-url";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "404" };
  const name = locale === "ar" ? p.name_ar : p.name_en;
  const desc = locale === "ar" ? (p.desc_ar ?? p.fabric_ar ?? "") : (p.desc_en ?? p.fabric_en ?? "");
  const price = p.sale_price ?? p.regular_price;
  return {
    title: name,
    description: desc.slice(0, 300),
    alternates: { canonical: `/${locale}/product/${slug}` },
    openGraph: {
      title: name,
      description: desc.slice(0, 200),
      type: "website",
      images: p.images[0] ? [{ url: storageUrl(p.images[0].path) ?? "" }] : undefined,
    },
    other: { "product:price:amount": String(price), "product:price:currency": "EGP" },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const product = await getProductBySlug(slug);
  if (!product || product.status !== "active") notFound();

  const [session, related, reviews] = await Promise.all([
    getSession(),
    getRelatedProducts(product.id, null, 4),
    getReviews(product.id, locale),
  ]);
  const savedIds = session ? await getWishlist(session.id) : [];
  void incrementViewCount(product.id);

  const t = (o: { en: string; ar: string }) => (locale === "ar" ? o.ar : o.en);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: locale === "ar" ? product.name_ar : product.name_en,
    description: locale === "ar" ? product.desc_ar : product.desc_en,
    sku: product.sku_base,
    brand: { "@type": "Brand", name: "مشوار | MESHWAR" },
    image: product.images.map((i) => storageUrl(i.path)).filter(Boolean),
    offers: {
      "@type": "Offer",
      priceCurrency: "EGP",
      price: product.sale_price ?? product.regular_price,
      availability: product.variants.some((v) => v.available > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    ...(product.rating_count > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating_avg, reviewCount: product.rating_count } }
      : {}),
  };

  return (
    <div className="pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="container-meshwar py-8 sm:py-12">
        {/* Breadcrumbs */}
        <nav className="mb-8 flex items-center gap-2 text-xs text-charcoal-500" aria-label="Breadcrumb">
          <Link href={`/${locale}`} className="hover:text-charcoal-900">{d.nav.home}</Link>
          <span>/</span>
          <Link href={`/${locale}/shop`} className="hover:text-charcoal-900">{d.nav.shop}</Link>
          {product.category && (
            <>
              <span>/</span>
              <Link href={`/${locale}/shop/${product.category.slug}`} className="hover:text-charcoal-900">
                {locale === "ar" ? product.category.name_ar : product.category.name_en}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="font-medium text-charcoal-800">{locale === "ar" ? product.name_ar : product.name_en}</span>
        </nav>

        <ProductDetail product={product} dict={d} initialSaved={savedIds.includes(product.id)} />

        {/* Description / fabric / care */}
        <div className="mt-14 grid gap-10 lg:grid-cols-2">
          <div className="space-y-6">
            {(product.desc_ar || product.desc_en) && (
              <section>
                <h2 className="section-title mb-3">{d.product.description}</h2>
                <RichText content={t({ en: product.desc_en ?? "", ar: product.desc_ar ?? "" })} />
              </section>
            )}
            {(product.fabric_ar || product.fabric_en) && (
              <section>
                <h2 className="section-title mb-3">{d.product.fabric}</h2>
                <RichText content={t({ en: product.fabric_en ?? "", ar: product.fabric_ar ?? "" })} />
              </section>
            )}
            {(product.care_ar || product.care_en) && (
              <section>
                <h2 className="section-title mb-3">{d.product.care}</h2>
                <RichText content={t({ en: product.care_en ?? "", ar: product.care_ar ?? "" })} />
              </section>
            )}
          </div>

          {/* Reviews */}
          <section data-testid="reviews">
            <h2 className="section-title mb-3">{d.product.reviewTitle} ({product.rating_count})</h2>
            <StarRating value={product.rating_avg} count={product.rating_count} size="md" />
            <div className="mt-5 space-y-4">
              {reviews.length === 0 && <p className="text-sm text-charcoal-500">{d.product.reviewEmpty}</p>}
              {(reviews as { id: string; author_name: string; rating: number; title: string | null; body: string | null; created_at: string }[]).map((r) => (
                <article key={r.id} className="card p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-charcoal-900">{r.author_name}</span>
                    <StarRating value={r.rating} />
                  </div>
                  {r.title && <p className="mt-2 text-sm font-semibold">{r.title}</p>}
                  {r.body && <p className="mt-1 text-sm leading-relaxed text-charcoal-600">{r.body}</p>}
                  <p className="mt-2 text-[11px] text-charcoal-400">{formatDate(r.created_at, locale)}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* Related */}
        {related.length > 0 && (
          <section className="mt-16">
            <SectionHeader title={d.product.related} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} saved={savedIds.includes(p.id)} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
