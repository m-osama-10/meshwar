import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { listProducts, type ListOptions, type ProductCard as ProductCardData } from "@/lib/catalog";
import { q } from "@/lib/db";
import { ProductCard } from "@/components/store/ProductCard";
import { ShopFilters, SortSelect, type FilterFacets } from "@/components/store/ShopFilters";
import { EmptyState } from "@/components/ui/primitives";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";
import { cx } from "@/lib/format";

export interface ShopSearchParams {
  q?: string; category?: string; collection?: string; occasion?: string; color?: string; size?: string;
  min?: string; max?: string; stock?: string; sale?: string; sort?: string; page?: string;
}

export function parseShopParams(sp: ShopSearchParams): ListOptions {
  return {
    search: sp.q?.trim() || undefined,
    categorySlug: sp.category || undefined,
    collectionSlug: sp.collection || undefined,
    occasion: ["daily", "work", "travel"].includes(sp.occasion ?? "") ? sp.occasion : undefined,
    colorSlugs: sp.color?.split(",").filter(Boolean),
    sizeSlugs: sp.size?.split(",").filter(Boolean),
    minPrice: sp.min ? Number(sp.min) || undefined : undefined,
    maxPrice: sp.max ? Number(sp.max) || undefined : undefined,
    inStock: sp.stock === "1",
    onSale: sp.sale === "1",
    sort: (["newest", "price_asc", "price_desc", "popular", "bestselling"] as const).includes(sp.sort as never)
      ? (sp.sort as ListOptions["sort"]) : "newest",
    page: Math.max(Number(sp.page ?? 1) || 1, 1),
    pageSize: 12,
  };
}

export async function getFacets(): Promise<FilterFacets> {
  const [cats, cols, colors, sizes] = await Promise.all([
    q<Record<string, unknown>>(`SELECT id, slug, name_en, name_ar, parent_id FROM categories WHERE is_active ORDER BY sort_order`),
    q<Record<string, unknown>>(`SELECT slug, name_en, name_ar FROM collections WHERE is_active ORDER BY sort_order`),
    q<Record<string, unknown>>(`SELECT slug, name_en, name_ar, hex FROM colors ORDER BY id`),
    q<Record<string, unknown>>(`SELECT slug, name_en, name_ar, group_name FROM sizes ORDER BY group_name, sort_order`),
  ]);
  return {
    categories: cats.map((r) => ({ id: String(r.id), slug: String(r.slug), name_en: String(r.name_en), name_ar: String(r.name_ar), parent_id: (r.parent_id as string) ?? null })),
    collections: cols.map((r) => ({ slug: String(r.slug), name_en: String(r.name_en), name_ar: String(r.name_ar) })),
    colors: colors.map((r) => ({ slug: String(r.slug), name_en: String(r.name_en), name_ar: String(r.name_ar), hex: String(r.hex) })),
    sizes: sizes.map((r) => ({ slug: String(r.slug), name_en: String(r.name_en), name_ar: String(r.name_ar), group_name: String(r.group_name) })),
  };
}

/** Shared shop listing view: filters sidebar + sort + grid + pagination. */
export async function ShopListView({
  locale: raw,
  searchParams,
  lockedCategory,
  title,
}: {
  locale: string;
  searchParams: ShopSearchParams;
  lockedCategory?: string;
  title: string;
}) {
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const opts = parseShopParams(searchParams);
  if (lockedCategory) opts.categorySlug = lockedCategory;

  const [{ items, total }, facets] = await Promise.all([
    listProducts(opts),
    getFacets(),
  ]);

  const pages = Math.max(Math.ceil(total / (opts.pageSize ?? 12)), 1);
  const page = Math.min(opts.page ?? 1, pages);

  const qsFor = (p: number) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v) s.set(k, String(v));
    if (lockedCategory) s.delete("category");
    if (p > 1) s.set("page", String(p));
    const str = s.toString();
    return str ? `?${str}` : "";
  };
  void qsFor;

  const navQs = (p: number) => {
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) if (v) s.set(k, String(v));
    if (lockedCategory) s.delete("category");
    if (p > 1) s.set("page", String(p));
    return s;
  };

  const pageHref = (p: number) => {
    const base = `/${locale}${lockedCategory ? `/shop/${lockedCategory}` : "/shop"}`;
    const s = navQs(p);
    const str = s.toString();
    return str ? `${base}?${str}` : base;
  };

  return (
    <div className="container-meshwar py-8 sm:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-charcoal-500">{d.shop.resultsCount.replace("{count}", String(total))}</p>
        </div>
        <div className="flex items-center gap-3">
          <SortSelect locale={locale} d={d} />
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <div className="space-y-4">
          <ShopFilters locale={locale} d={d} facets={facets} lockedCategory={lockedCategory} />
        </div>

        <div>
          {items.length === 0 ? (
            <EmptyState
              icon={<span className="text-4xl">🔍</span>}
              title={d.shop.empty}
              hint={d.shop.emptyHint}
              action={<Link href={`/${locale}/shop`} className="btn-outline !py-2.5">{d.shop.clearFilters}</Link>}
            />
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4" data-testid="shop-grid">
              {items.map((p: ProductCardData, i: number) => (
                <ProductCard key={p.id} product={p} priority={i < 4} />
              ))}
            </div>
          )}

          {pages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination" data-testid="pagination">
              {page > 1 && (
                <Link href={pageHref(page - 1)} className="btn-ghost p-2.5" aria-label={d.shop.prev}>
                  <ChevronRight className="size-4 rtl:rotate-180" />
                </Link>
              )}
              {Array.from({ length: pages }).map((_, i) => (
                <Link
                  key={i}
                  href={pageHref(i + 1)}
                  className={cx(
                    "grid size-10 place-items-center rounded-full text-sm font-semibold transition-colors",
                    i + 1 === page ? "bg-charcoal-900 text-ivory" : "text-charcoal-700 hover:bg-charcoal-100",
                  )}
                >
                  {i + 1}
                </Link>
              ))}
              {page < pages && (
                <Link href={pageHref(page + 1)} className="btn-ghost p-2.5" aria-label={d.shop.next}>
                  <ChevronLeft className="size-4 rtl:rotate-180" />
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
