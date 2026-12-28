import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { q, one } from "@/lib/db";
import { ProductForm } from "@/components/admin/ProductForm";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.products.edit, robots: { index: false } };
}

export default async function EditProductPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: raw, id } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/products/${id}`);

  const product = await one<Record<string, unknown>>(`SELECT * FROM products WHERE id = $1`, [id]);
  if (!product) notFound();

  const [translations, images, variants, chart, colors, sizes, categories, collections, productCollections] = await Promise.all([
    q(`SELECT locale, name, description FROM product_translations WHERE product_id = $1`, [id]),
    q(`SELECT id, path, alt, is_primary, color_id FROM product_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order`, [id]),
    q(
      `SELECT pv.id, pv.sku, pv.color_id, pv.size_id, pv.is_active, pv.price_override,
              i.on_hand,
              EXISTS (SELECT 1 FROM order_items oi WHERE oi.variant_id = pv.id) AS has_orders
       FROM product_variants pv LEFT JOIN inventory i ON i.variant_id = pv.id
       WHERE pv.product_id = $1 ORDER BY pv.sku`,
      [id],
    ),
    one<{ data: unknown }>(`SELECT data FROM size_charts WHERE product_id = $1`, [id]),
    q(`SELECT id, slug, name_en, name_ar, hex FROM colors ORDER BY id`),
    q(`SELECT id, slug, name_en, name_ar, group_name FROM sizes ORDER BY group_name, sort_order`),
    q(`SELECT id, name_en, name_ar FROM categories ORDER BY sort_order`),
    q(`SELECT id, name_en, name_ar FROM collections WHERE is_active ORDER BY sort_order`),
    q(`SELECT collection_id FROM product_collections WHERE product_id = $1`, [id]),
  ]);

  const tr = Object.fromEntries(translations.map((t) => [String(t.locale), { name: String(t.name), description: (t.description as string) ?? "" }]));

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-xl font-bold text-charcoal-900 sm:text-2xl">
        {d.admin.products.edit}: {locale === "ar" ? String(product.name_ar) : String(product.name_en)}
      </h1>
      <ProductForm
        d={d}
        data={{
          id: String(product.id),
          slug: String(product.slug),
          sku_base: String(product.sku_base),
          name_en: String(product.name_en),
          name_ar: String(product.name_ar),
          desc_en: tr.en?.description ?? "",
          desc_ar: tr.ar?.description ?? "",
          fabric_en: (product.fabric_en as string) ?? "",
          fabric_ar: (product.fabric_ar as string) ?? "",
          care_en: (product.care_en as string) ?? "",
          care_ar: (product.care_ar as string) ?? "",
          category_id: product.category_id ? String(product.category_id) : "",
          collection_ids: productCollections.map((r) => String(r.collection_id)),
          regular_price: Number(product.regular_price),
          sale_price: product.sale_price === null ? null : Number(product.sale_price),
          status: String(product.status) as "active" | "inactive" | "archived",
          is_featured: Boolean(product.is_featured),
          is_bestseller: Boolean(product.is_bestseller),
          is_new_arrival: Boolean(product.is_new_arrival),
          tags: (product.tags as string[]) ?? [],
          size_chart: (chart?.data as ProductFormParams["data"]["size_chart"]) ?? null,
          images: images.map((i) => ({
            id: String(i.id), path: String(i.path), is_primary: Boolean(i.is_primary),
            color_id: i.color_id ? String(i.color_id) : null, alt: (i.alt as string) ?? null,
          })),
          variants: variants.map((v) => ({
            id: String(v.id), sku: String(v.sku),
            color_id: v.color_id ? String(v.color_id) : null,
            size_id: v.size_id ? String(v.size_id) : null,
            on_hand: Number(v.on_hand ?? 0),
            is_active: Boolean(v.is_active),
            price_override: v.price_override === null ? null : Number(v.price_override),
            has_orders: Boolean(v.has_orders),
          })),
        }}
        colors={colors.map((c) => ({ id: String(c.id), slug: String(c.slug), name_en: String(c.name_en), name_ar: String(c.name_ar), hex: String(c.hex) }))}
        sizes={sizes.map((s) => ({ id: String(s.id), slug: String(s.slug), name_en: String(s.name_en), name_ar: String(s.name_ar), group_name: String(s.group_name) }))}
        categories={categories.map((c) => ({ id: String(c.id), name_en: String(c.name_en), name_ar: String(c.name_ar) }))}
        collections={collections.map((c) => ({ id: String(c.id), name_en: String(c.name_en), name_ar: String(c.name_ar) }))}
      />
    </div>
  );
}

type ProductFormParams = Parameters<typeof ProductForm>[0];
