import type { MetadataRoute } from "next";
import { q } from "@/lib/db";
import { locales } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  const staticPaths = ["", "/shop", "/new-arrivals", "/offers", "/about", "/contact", "/pages/faq", "/pages/shipping-policy", "/pages/returns", "/pages/privacy", "/pages/terms"];
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    for (const p of staticPaths) {
      entries.push({
        url: `${base}/${locale}${p}`,
        lastModified: new Date(),
        changeFrequency: p === "" ? "daily" : "weekly",
        priority: p === "" ? 1 : 0.7,
        alternates: {
          languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${p}`])),
        },
      });
    }
  }

  try {
    const [products, collections, categories] = await Promise.all([
      q<{ slug: string; updated_at: string }>(`SELECT slug, updated_at FROM products WHERE status = 'active' ORDER BY updated_at DESC LIMIT 2000`),
      q<{ slug: string }>(`SELECT slug FROM collections WHERE is_active`),
      q<{ slug: string }>(`SELECT slug FROM categories WHERE is_active`),
    ]);
    for (const locale of locales) {
      for (const p of products) {
        entries.push({ url: `${base}/${locale}/product/${p.slug}`, lastModified: new Date(p.updated_at), changeFrequency: "weekly", priority: 0.9 });
      }
      for (const c of collections) {
        entries.push({ url: `${base}/${locale}/collections/${c.slug}`, changeFrequency: "weekly", priority: 0.6 });
      }
      for (const c of categories) {
        entries.push({ url: `${base}/${locale}/shop/${c.slug}`, changeFrequency: "weekly", priority: 0.6 });
      }
    }
  } catch {
    /* DB unavailable — static entries still ship */
  }

  return entries;
}
