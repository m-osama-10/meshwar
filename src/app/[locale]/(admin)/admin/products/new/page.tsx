import { isAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { q, num } from "@/lib/db";
import { ProductForm } from "@/components/admin/ProductForm";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.products.add, robots: { index: false } };
}

export default async function NewProductPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/products/new`);

  const [colors, sizes, categories, collections] = await Promise.all([
    q(`SELECT id, slug, name_en, name_ar, hex FROM colors ORDER BY id`),
    q(`SELECT id, slug, name_en, name_ar, group_name FROM sizes ORDER BY group_name, sort_order`),
    q(`SELECT id, name_en, name_ar FROM categories ORDER BY sort_order`),
    q(`SELECT id, name_en, name_ar FROM collections WHERE is_active ORDER BY sort_order`),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-6 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.products.add}</h1>
      <ProductForm
        d={d}
        data={{
          id: null, slug: "", sku_base: "", name_en: "", name_ar: "",
          desc_en: "", desc_ar: "", fabric_en: "", fabric_ar: "", care_en: "", care_ar: "",
          category_id: "", collection_ids: [],
          regular_price: 0, sale_price: null,
          status: "active", is_featured: false, is_bestseller: false, is_new_arrival: true,
          tags: [], size_chart: null, images: [], variants: [],
        }}
        colors={colors.map((c) => ({ id: String(c.id), slug: String(c.slug), name_en: String(c.name_en), name_ar: String(c.name_ar), hex: String(c.hex) }))}
        sizes={sizes.map((s) => ({ id: String(s.id), slug: String(s.slug), name_en: String(s.name_en), name_ar: String(s.name_ar), group_name: String(s.group_name) }))}
        categories={categories.map((c) => ({ id: String(c.id), name_en: String(c.name_en), name_ar: String(c.name_ar) }))}
        collections={collections.map((c) => ({ id: String(c.id), name_en: String(c.name_en), name_ar: String(c.name_ar) }))}
      />
    </div>
  );
}
