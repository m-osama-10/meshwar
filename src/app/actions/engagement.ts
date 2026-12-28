"use server";
/**
 * TALLA — Wishlist, reviews, newsletter & contact actions.
 */
import { revalidatePath } from "next/cache";
import { q, one } from "@/lib/db";
import { getSession, rateLimit } from "@/lib/auth";

export async function toggleWishlist(productId: string): Promise<{ ok: boolean; saved?: boolean; login?: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false, login: true };
  const pid = await one(`SELECT id FROM products WHERE id = $1 AND status='active'`, [productId]);
  if (!pid) return { ok: false };

  await q(`INSERT INTO wishlists (profile_id) VALUES ($1) ON CONFLICT (profile_id) DO NOTHING`, [session.id]);
  const existing = await one(
    `SELECT 1 AS x FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2`,
    [session.id, productId],
  );
  if (existing) {
    await q(`DELETE FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2`, [session.id, productId]);
    revalidatePath("/wishlist");
    return { ok: true, saved: false };
  }
  await q(`INSERT INTO wishlist_items (wishlist_id, product_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [session.id, productId]);
  revalidatePath("/wishlist");
  return { ok: true, saved: true };
}

export async function getWishlistState(): Promise<{ productIds: string[]; login: boolean }> {
  const session = await getSession();
  if (!session) return { productIds: [], login: true };
  const rows = await q<{ product_id: string }>(
    `SELECT product_id FROM wishlist_items WHERE wishlist_id = $1`,
    [session.id],
  );
  return { productIds: rows.map((r) => r.product_id), login: false };
}

export async function submitReview(input: {
  productId: string; authorName: string; rating: number; title?: string; body?: string;
}): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!rateLimit(`review:${session?.id ?? "anon"}`, 5, 60 * 60 * 1000)) return { ok: false };
  if (input.rating < 1 || input.rating > 5) return { ok: false };
  if (!input.authorName || input.authorName.trim().length < 2) return { ok: false };
  await q(
    `INSERT INTO reviews (product_id, profile_id, author_name, rating, title, body, is_approved)
     VALUES ($1,$2,$3,$4,$5,$6,false)`,
    [input.productId, session?.id ?? null, input.authorName.trim().slice(0, 80), Math.round(input.rating), input.title?.slice(0, 120) ?? null, input.body?.slice(0, 2000) ?? null],
  );
  return { ok: true };
}

export async function subscribeNewsletter(email: string, locale: string): Promise<{ ok: boolean; duplicate?: boolean }> {
  if (!rateLimit(`news:${email}`, 3, 60 * 60 * 1000)) return { ok: false };
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { ok: false };
  const existing = await one(`SELECT id FROM newsletter_subscribers WHERE email = $1`, [clean]);
  if (existing) return { ok: true, duplicate: true };
  await q(
    `INSERT INTO newsletter_subscribers (email, locale, source) VALUES ($1,$2,'homepage')`,
    [clean, locale === "ar" ? "ar" : "en"],
  );
  return { ok: true };
}

export async function sendContactMessage(input: { name: string; email: string; subject?: string; message: string }): Promise<{ ok: boolean }> {
  if (!rateLimit(`contact:${input.email}`, 3, 60 * 60 * 1000)) return { ok: false };
  await q(
    `INSERT INTO contact_messages (name, email, subject, message) VALUES ($1,$2,$3,$4)`,
    [input.name.slice(0, 120), input.email.trim().toLowerCase(), input.subject?.slice(0, 150) ?? null, input.message.slice(0, 3000)],
  );
  return { ok: true };
}
