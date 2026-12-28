/**
 * TALLA — Catalog queries (server-side). All storefront product data
 * flows through here with availability computed from inventory.
 */
import { q, one, num, toNum } from "@/lib/db";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ProductCard {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  regular_price: number;
  sale_price: number | null;
  image_path: string | null;
  colors: { slug: string; name_en: string; name_ar: string; hex: string }[];
  total_available: number;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
}

function mapCard(r: any): ProductCard {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name_en: String(r.name_en),
    name_ar: String(r.name_ar),
    regular_price: num(r.regular_price),
    sale_price: toNum(r.sale_price),
    image_path: r.image_path ?? null,
    colors: Array.isArray(r.colors) ? r.colors : [],
    total_available: Number(r.total_available ?? 0),
    is_new_arrival: Boolean(r.is_new_arrival),
    is_bestseller: Boolean(r.is_bestseller),
    is_featured: Boolean(r.is_featured),
    rating_avg: num(r.rating_avg),
    rating_count: Number(r.rating_count ?? 0),
  };
}

const CARD_SELECT = `
  SELECT p.id, p.slug, p.name_en, p.name_ar, p.regular_price, p.sale_price,
         p.is_new_arrival, p.is_bestseller, p.is_featured, p.rating_avg, p.rating_count,
         (SELECT path FROM product_images pi WHERE pi.product_id = p.id
          ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_path,
         COALESCE((
           SELECT json_agg(json_build_object('slug', c.slug, 'name_en', c.name_en, 'name_ar', c.name_ar, 'hex', c.hex))
           FROM (
             SELECT DISTINCT col.* FROM product_variants pv
             JOIN colors col ON col.id = pv.color_id
             WHERE pv.product_id = p.id AND pv.is_active
           ) c
         ), '[]'::json) AS colors,
         COALESCE((
           SELECT SUM(i.on_hand - i.reserved)
           FROM product_variants pv JOIN inventory i ON i.variant_id = pv.id
           WHERE pv.product_id = p.id AND pv.is_active
         ), 0) AS total_available
  FROM products p`;

export interface ListOptions {
  categorySlug?: string;
  collectionSlug?: string;
  /** Occasion journey tag: daily | work | travel */
  occasion?: string;
  search?: string;
  colorSlugs?: string[];
  sizeSlugs?: string[];
  minPrice?: number;
  maxPrice?: number;
  onSale?: boolean;
  inStock?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "popular" | "bestselling";
  page?: number;
  pageSize?: number;
  flags?: ("featured" | "bestseller" | "new_arrival" | "sale")[];
}

export async function listProducts(opts: ListOptions = {}): Promise<{ items: ProductCard[]; total: number }> {
  const params: any[] = [];
  const where: string[] = [`p.status = 'active'`];

  if (opts.categorySlug) {
    params.push(opts.categorySlug);
    where.push(
      `(p.category_id = (SELECT id FROM categories WHERE slug = $${params.length}) OR
        p.category_id IN (SELECT id FROM categories WHERE parent_id = (SELECT id FROM categories WHERE slug = $${params.length})))`,
    );
  }
  if (opts.collectionSlug) {
    params.push(opts.collectionSlug);
    where.push(`p.id IN (SELECT product_id FROM product_collections pc
                 JOIN collections co ON co.id = pc.collection_id
                 WHERE co.slug = $${params.length} AND co.is_active)`);
  }
  if (opts.occasion) {
    params.push(opts.occasion);
    where.push(`p.tags @> ARRAY[$${params.length}]::text[]`);
  }
  if (opts.search) {
    params.push(`%${opts.search}%`);
    const n = params.length;
    where.push(
      `(p.name_en ILIKE $${n} OR p.name_ar ILIKE $${n} OR p.sku_base ILIKE $${n} OR
        p.tags && ARRAY[$${n}]::text[] OR
        EXISTS (SELECT 1 FROM product_translations pt WHERE pt.product_id = p.id
                AND (pt.name ILIKE $${n} OR pt.description ILIKE $${n})))`,
    );
  }
  if (opts.colorSlugs?.length) {
    params.push(opts.colorSlugs);
    where.push(`EXISTS (SELECT 1 FROM product_variants pv JOIN colors c ON c.id = pv.color_id
                 WHERE pv.product_id = p.id AND pv.is_active AND c.slug = ANY($${params.length}))`);
  }
  if (opts.sizeSlugs?.length) {
    params.push(opts.sizeSlugs);
    where.push(`EXISTS (SELECT 1 FROM product_variants pv JOIN sizes s ON s.id = pv.size_id
                 WHERE pv.product_id = p.id AND pv.is_active AND s.slug = ANY($${params.length}))`);
  }
  if (opts.minPrice != null) {
    params.push(opts.minPrice);
    where.push(`COALESCE(p.sale_price, p.regular_price) >= $${params.length}`);
  }
  if (opts.maxPrice != null) {
    params.push(opts.maxPrice);
    where.push(`COALESCE(p.sale_price, p.regular_price) <= $${params.length}`);
  }
  if (opts.onSale) where.push(`p.sale_price IS NOT NULL`);
  if (opts.inStock) where.push(`EXISTS (SELECT 1 FROM product_variants pv JOIN inventory i ON i.variant_id = pv.id
                          WHERE pv.product_id = p.id AND pv.is_active AND i.on_hand - i.reserved > 0)`);
  if (opts.flags?.includes("featured")) where.push(`p.is_featured = true`);
  if (opts.flags?.includes("bestseller")) where.push(`p.is_bestseller = true`);
  if (opts.flags?.includes("new_arrival")) where.push(`p.is_new_arrival = true`);
  if (opts.flags?.includes("sale")) where.push(`p.sale_price IS NOT NULL`);

  const orderBy =
    opts.sort === "price_asc" ? `COALESCE(p.sale_price, p.regular_price) ASC` :
    opts.sort === "price_desc" ? `COALESCE(p.sale_price, p.regular_price) DESC` :
    opts.sort === "popular" ? `p.view_count DESC, p.rating_count DESC` :
    opts.sort === "bestselling" ? `p.sales_count DESC` :
    `p.created_at DESC`;

  const pageSize = Math.min(opts.pageSize ?? 12, 48);
  const page = Math.max(opts.page ?? 1, 1);
  const offset = (page - 1) * pageSize;
  params.push(pageSize, offset);

  const countRows = await q<{ total: string }>(
    `SELECT count(*) AS total FROM products p WHERE ${where.join(" AND ")}`,
    params.slice(0, params.length - 2),
  );
  const rows = await q(
    `${CARD_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { items: rows.map(mapCard), total: Number(countRows[0]?.total ?? 0) };
}

export interface VariantRow {
  id: string;
  sku: string;
  color_id: string | null;
  color_slug: string | null;
  color_en: string | null;
  color_ar: string | null;
  color_hex: string | null;
  size_slug: string | null;
  size_en: string | null;
  size_ar: string | null;
  available: number;
  price_override: number | null;
}

export interface ProductDetail {
  id: string;
  slug: string;
  sku_base: string;
  name_en: string;
  name_ar: string;
  desc_en: string | null;
  desc_ar: string | null;
  fabric_en: string | null;
  fabric_ar: string | null;
  care_en: string | null;
  care_ar: string | null;
  regular_price: number;
  sale_price: number | null;
  tags: string[];
  status: string;
  rating_avg: number;
  rating_count: number;
  sales_count: number;
  category: { slug: string; name_en: string; name_ar: string; parent_slug: string | null } | null;
  collections: { slug: string; name_en: string; name_ar: string }[];
  images: { id: string; path: string; alt: string | null; is_primary: boolean; color_id: string | null }[];
  variants: VariantRow[];
  size_chart: { size: string; [k: string]: number | string }[] | null;
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  const row = await one<any>(
    `SELECT p.*,
            (SELECT json_build_object('slug', c.slug, 'name_en', c.name_en, 'name_ar', c.name_ar,
                    'parent_slug', pc.slug)
             FROM categories c LEFT JOIN categories pc ON pc.id = c.parent_id
             WHERE c.id = p.category_id) AS category,
            COALESCE((SELECT json_agg(json_build_object('slug', co.slug, 'name_en', co.name_en, 'name_ar', co.name_ar))
              FROM product_collections pcc JOIN collections co ON co.id = pcc.collection_id
              WHERE pcc.product_id = p.id), '[]'::json) AS collections,
            COALESCE((SELECT json_agg(json_build_object('id', pi.id, 'path', pi.path, 'alt', pi.alt,
                    'is_primary', pi.is_primary, 'color_id', pi.color_id) ORDER BY pi.is_primary DESC, pi.sort_order)
              FROM product_images pi WHERE pi.product_id = p.id), '[]'::json) AS images,
            (SELECT data FROM size_charts sc WHERE sc.product_id = p.id) AS size_chart,
            (SELECT description FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale='en') AS desc_en,
            (SELECT description FROM product_translations pt WHERE pt.product_id = p.id AND pt.locale='ar') AS desc_ar
     FROM products p WHERE p.slug = $1`,
    [slug],
  );
  if (!row || row.status === "archived") return null;

  const variantRows = await q<any>(
    `SELECT pv.id, pv.sku, pv.price_override,
            c.id AS color_id, c.slug AS color_slug, c.name_en AS color_en, c.name_ar AS color_ar, c.hex AS color_hex,
            s.slug AS size_slug, s.name_en AS size_en, s.name_ar AS size_ar,
            (i.on_hand - i.reserved) AS available
     FROM product_variants pv
     LEFT JOIN colors c ON c.id = pv.color_id
     LEFT JOIN sizes s ON s.id = pv.size_id
     JOIN inventory i ON i.variant_id = pv.id
     WHERE pv.product_id = $1 AND pv.is_active
     ORDER BY c.name_en NULLS LAST, s.sort_order NULLS LAST`,
    [row.id],
  );

  return {
    id: String(row.id),
    slug: row.slug,
    sku_base: row.sku_base,
    name_en: row.name_en,
    name_ar: row.name_ar,
    desc_en: row.desc_en ?? null,
    desc_ar: row.desc_ar ?? null,
    fabric_en: row.fabric_en ?? null,
    fabric_ar: row.fabric_ar ?? null,
    care_en: row.care_en ?? null,
    care_ar: row.care_ar ?? null,
    regular_price: num(row.regular_price),
    sale_price: toNum(row.sale_price),
    tags: row.tags ?? [],
    status: row.status,
    rating_avg: num(row.rating_avg),
    rating_count: Number(row.rating_count ?? 0),
    sales_count: Number(row.sales_count ?? 0),
    category: row.category ?? null,
    collections: row.collections ?? [],
    images: (row.images ?? []).map((i: any) => ({
      id: String(i.id), path: i.path, alt: i.alt ?? null,
      is_primary: !!i.is_primary, color_id: i.color_id ?? null,
    })),
    variants: variantRows.map((v) => ({
      id: String(v.id), sku: v.sku,
      color_id: v.color_id ?? null,
      color_slug: v.color_slug ?? null, color_en: v.color_en ?? null, color_ar: v.color_ar ?? null, color_hex: v.color_hex ?? null,
      size_slug: v.size_slug ?? null, size_en: v.size_en ?? null, size_ar: v.size_ar ?? null,
      available: Number(v.available ?? 0),
      price_override: toNum(v.price_override),
    })),
    size_chart: row.size_chart ?? null,
  };
}

export async function getRelatedProducts(productId: string, categoryId: string | null, limit = 8): Promise<ProductCard[]> {
  const rows = await q<any>(
    `${CARD_SELECT} WHERE p.status = 'active' AND p.id != $1
       AND ($2::uuid IS NULL OR p.category_id = $2::uuid OR p.category_id IN
             (SELECT id FROM categories WHERE parent_id = $2::uuid))
     ORDER BY p.sales_count DESC, p.created_at DESC LIMIT $3`,
    [productId, categoryId, limit],
  );
  return rows.map(mapCard);
}

export async function getNewArrivals(limit = 8): Promise<ProductCard[]> {
  const rows = await q<any>(`${CARD_SELECT} WHERE p.status='active' AND p.is_new_arrival = true ORDER BY p.created_at DESC LIMIT $1`, [limit]);
  return rows.map(mapCard);
}

export async function getBestSellers(limit = 8): Promise<ProductCard[]> {
  const rows = await q<any>(`${CARD_SELECT} WHERE p.status='active' AND p.is_bestseller = true ORDER BY p.sales_count DESC LIMIT $1`, [limit]);
  return rows.map(mapCard);
}

export async function getSaleProducts(limit = 8): Promise<ProductCard[]> {
  const rows = await q<any>(`${CARD_SELECT} WHERE p.status='active' AND p.sale_price IS NOT NULL ORDER BY p.created_at DESC LIMIT $1`, [limit]);
  return rows.map(mapCard);
}

export async function getSeasonalProducts(limit = 8): Promise<ProductCard[]> {
  const rows = await q<any>(
    `${CARD_SELECT} WHERE p.status='active' AND p.id IN (
       SELECT pc.product_id FROM product_collections pc
       JOIN collections co ON co.id = pc.collection_id
       WHERE co.is_seasonal = true AND co.is_active = true
         AND (co.starts_at IS NULL OR co.starts_at <= now())
         AND (co.ends_at IS NULL OR co.ends_at >= now())) ORDER BY p.created_at DESC LIMIT $1`,
    [limit],
  );
  return rows.map(mapCard);
}

export interface CategoryRow { id: string; slug: string; name_en: string; name_ar: string; image_path: string | null; parent_id: string | null; product_count: number }

export async function getCategories(): Promise<CategoryRow[]> {
  const rows = await q<any>(
    `SELECT c.id, c.slug, c.name_en, c.name_ar, c.image_path, c.parent_id,
            (SELECT count(*) FROM products p WHERE p.category_id = c.id AND p.status='active') +
            (SELECT count(*) FROM products p WHERE p.category_id IN
              (SELECT c2.id FROM categories c2 WHERE c2.parent_id = c.id) AND p.status='active') AS product_count
     FROM categories c WHERE c.is_active = true
     ORDER BY c.parent_id NULLS FIRST, c.sort_order`,
  );
  return rows.map((r) => ({
    id: String(r.id), slug: r.slug, name_en: r.name_en, name_ar: r.name_ar,
    image_path: r.image_path ?? null, parent_id: r.parent_id ?? null, product_count: Number(r.product_count),
  }));
}

export async function getCollections(): Promise<(ProductCard & { desc_en: string; desc_ar: string; is_seasonal: boolean; slug_col: string })[]> {
  void 0;
  const rows = await q<any>(
    `SELECT co.id, co.slug, co.name_en, co.name_ar, co.description_en, co.description_ar, co.is_seasonal,
            co.image_path
     FROM collections co WHERE co.is_active = true
     ORDER BY co.sort_order`,
  );
  void 0;
  return rows.map((r) => ({
    id: String(r.id), slug: r.slug, name_en: r.name_en, name_ar: r.name_ar,
    desc_en: r.description_en ?? "", desc_ar: r.description_ar ?? "",
    is_seasonal: !!r.is_seasonal,
    image_path: r.image_path ?? null,
    regular_price: 0, sale_price: null, colors: [], total_available: 0,
    is_new_arrival: false, is_bestseller: false, is_featured: false, rating_avg: 0, rating_count: 0,
  } as any));
}

export interface BannerRow {
  id: string; placement: string;
  title_en: string | null; title_ar: string | null;
  subtitle_en: string | null; subtitle_ar: string | null;
  cta_label_en: string | null; cta_label_ar: string | null;
  cta_url: string | null; image_path: string | null;
}

export async function getBanners(placement?: string): Promise<BannerRow[]> {
  const rows = await q<any>(
    `SELECT * FROM banners WHERE is_active = true
       AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now())
       ${placement ? `AND placement = $1` : ""} ORDER BY sort_order`,
    placement ? [placement] : [],
  );
  return rows.map((r) => ({
    id: String(r.id), placement: r.placement,
    title_en: r.title_en ?? null, title_ar: r.title_ar ?? null,
    subtitle_en: r.subtitle_en ?? null, subtitle_ar: r.subtitle_ar ?? null,
    cta_label_en: r.cta_label_en ?? null, cta_label_ar: r.cta_label_ar ?? null,
    cta_url: r.cta_url ?? null, image_path: r.image_path ?? null,
  }));
}

export async function getProductsBySlugs(slugs: string[]): Promise<ProductCard[]> {
  if (!slugs.length) return [];
  const rows = await q<any>(
    `${CARD_SELECT} WHERE p.status='active' AND p.slug = ANY($1)`,
    [slugs],
  );
  return rows.map(mapCard);
}

export async function getProductsByIds(ids: string[]): Promise<ProductCard[]> {
  if (!ids.length) return [];
  const rows = await q<any>(
    `${CARD_SELECT} WHERE p.status='active' AND p.id = ANY($1::uuid[])`,
    [ids],
  );
  // preserve caller's order (wishlist recency)
  const byId = new Map(rows.map((r) => [String(r.id), mapCard(r)]));
  return ids.map((id) => byId.get(id)).filter((p): p is ProductCard => !!p);
}

export async function incrementViewCount(productId: string): Promise<void> {
  await q(`UPDATE products SET view_count = view_count + 1 WHERE id = $1`, [productId]);
}

export async function getReviews(productId: string, locale = "en"): Promise<Record<string, unknown>[]> {
  return q(
    `SELECT id, author_name, rating, title, body, created_at
     FROM reviews WHERE product_id = $1 AND is_approved = true ORDER BY created_at DESC LIMIT 20`,
    [productId],
  );
}

export async function searchSuggestions(term: string, limit = 6): Promise<{ slug: string; name_en: string; name_ar: string; image_path: string | null }[]> {
  const rows = await q<any>(
    `${CARD_SELECT} WHERE p.status='active' AND (p.name_en ILIKE $1 OR p.name_ar ILIKE $1 OR p.sku_base ILIKE $1)
     ORDER BY p.sales_count DESC LIMIT $2`,
    [`%${term}%`, limit],
  );
  return rows.map((r) => ({ slug: r.slug, name_en: r.name_en, name_ar: r.name_ar, image_path: r.image_path ?? null }));
}
