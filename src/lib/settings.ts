import { one } from "@/lib/db";

export interface StoreSettings {
  store_name_en: string;
  store_name_ar: string;
  slogan_en: string;
  slogan_ar: string;
  announcement_en: string | null;
  announcement_ar: string | null;
  announcement_enabled: boolean;
  support_email: string | null;
  support_phone: string | null;
  whatsapp: string | null;
  address: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  tiktok_url: string | null;
  instagram_handle: string | null;
  instagram_images: string[];
  meta_pixel_id: string | null;
  ga_id: string | null;
  cod_enabled: boolean;
  card_enabled: boolean;
  default_free_threshold: number | null;
  cod_fee: number;
  default_locale: string;
  about_en: string | null;
  about_ar: string | null;
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const row = await one<Record<string, unknown>>(`SELECT * FROM store_settings WHERE id = 1`);
  const fallback: StoreSettings = {
    store_name_en: "Meshwar", store_name_ar: "مَشوار",
    slogan_en: "A Look That Feels Like You", slogan_ar: "إطلالة تشبهك",
    announcement_en: null, announcement_ar: null, announcement_enabled: false,
    support_email: null, support_phone: null, whatsapp: null, address: null,
    instagram_url: null, facebook_url: null, tiktok_url: null,
    instagram_handle: null, instagram_images: [],
    meta_pixel_id: null, ga_id: null,
    cod_enabled: true, card_enabled: false,
    default_free_threshold: null, cod_fee: 0,
    default_locale: "ar", about_en: null, about_ar: null,
  };
  if (!row) return fallback;
  return {
    store_name_en: String(row.store_name_en ?? "Meshwar"),
    store_name_ar: String(row.store_name_ar ?? "مَشوار"),
    slogan_en: String(row.slogan_en ?? fallback.slogan_en),
    slogan_ar: String(row.slogan_ar ?? fallback.slogan_ar),
    announcement_en: (row.announcement_en as string) ?? null,
    announcement_ar: (row.announcement_ar as string) ?? null,
    announcement_enabled: Boolean(row.announcement_enabled),
    support_email: (row.support_email as string) ?? null,
    support_phone: (row.support_phone as string) ?? null,
    whatsapp: (row.whatsapp as string) ?? null,
    address: (row.address as string) ?? null,
    instagram_url: (row.instagram_url as string) ?? null,
    facebook_url: (row.facebook_url as string) ?? null,
    tiktok_url: (row.tiktok_url as string) ?? null,
    instagram_handle: (row.instagram_handle as string) ?? null,
    instagram_images: Array.isArray(row.instagram_images) ? (row.instagram_images as string[]) : [],
    meta_pixel_id: (row.meta_pixel_id as string) ?? null,
    ga_id: (row.ga_id as string) ?? null,
    cod_enabled: Boolean(row.cod_enabled),
    card_enabled: Boolean(row.card_enabled),
    default_free_threshold: row.default_free_threshold === null || row.default_free_threshold === undefined
      ? null : Number(row.default_free_threshold),
    cod_fee: Number(row.cod_fee ?? 0),
    default_locale: String(row.default_locale ?? "ar"),
    about_en: (row.about_en as string) ?? null,
    about_ar: (row.about_ar as string) ?? null,
  };
}

/** Homepage section composition (admin-editable order/visibility). */
export interface HomepageSection {
  key: string;
  is_enabled: boolean;
  sort_order: number;
  config: Record<string, unknown>;
}

export async function getHomepageSections(): Promise<HomepageSection[]> {
  const rows = await one<{ sections: HomepageSection[] }>(
    `SELECT json_agg(json_build_object('key', key, 'is_enabled', is_enabled, 'sort_order', sort_order, 'config', config)
      ORDER BY sort_order) AS sections FROM homepage_sections`,
  );
  return (rows?.sections ?? []).filter((s) => s.is_enabled);
}

export async function getContentPage(slug: string): Promise<{ title_en: string; title_ar: string; body_en: string | null; body_ar: string | null } | null> {
  const row = await one<Record<string, unknown>>(
    `SELECT title_en, title_ar, body_en, body_ar FROM pages WHERE slug = $1 AND is_published = true`,
    [slug],
  );
  if (!row) return null;
  return {
    title_en: String(row.title_en),
    title_ar: String(row.title_ar),
    body_en: (row.body_en as string) ?? null,
    body_ar: (row.body_ar as string) ?? null,
  };
}
