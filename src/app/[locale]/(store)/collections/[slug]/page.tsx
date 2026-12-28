import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { one } from "@/lib/db";
import { listProducts } from "@/lib/catalog";
import { storageUrl } from "@/lib/storage-url";
import { ProductCard } from "@/components/store/ProductCard";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const col = await one<Record<string, unknown>>(`SELECT name_en, name_ar, description_en, description_ar FROM collections WHERE slug = $1 AND is_active = true`, [slug]);
  if (!col) return { title: "404" };
  return {
    title: locale === "ar" ? String(col.name_ar) : String(col.name_en),
    description: locale === "ar" ? String(col.description_ar ?? "") : String(col.description_en ?? ""),
  };
}

export default async function CollectionPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;

  const col = await one<Record<string, unknown>>(
    `SELECT * FROM collections WHERE slug = $1 AND is_active = true
       AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now())`,
    [slug],
  );
  if (!col) notFound();

  const { items } = await listProducts({ collectionSlug: slug, pageSize: 48, sort: "newest" });

  return (
    <div className="pb-16">
      {/* Collection hero */}
      <section className="relative flex min-h-[36vh] items-end overflow-hidden bg-charcoal-900">
        {col.image_path ? (
          <Image
            src={storageUrl(String(col.image_path)) ?? ""}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-55"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950/85 to-transparent" />
        <div className="container-meshwar relative py-14 text-ivory">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-sand-300">
            {locale === "ar" ? "مجموعة" : "Collection"}
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{locale === "ar" ? String(col.name_ar) : String(col.name_en)}</h1>
          <p className="mt-3 max-w-xl text-sm text-ivory/80 sm:text-base">
            {locale === "ar" ? String(col.description_ar ?? "") : String(col.description_en ?? "")}
          </p>
        </div>
      </section>

      <div className="container-meshwar py-10">
        {items.length === 0 ? (
          <p className="py-16 text-center text-charcoal-500">
            {locale === "ar" ? "لا توجد منتجات في هذه المجموعة حالياً." : "No products in this collection yet."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
        )}
        <div className="mt-12 text-center">
          <Link href={`/${locale}/shop`} className="btn-outline">
            {locale === "ar" ? "تسوق الكل" : "Shop all"}
          </Link>
        </div>
      </div>
    </div>
  );
}
