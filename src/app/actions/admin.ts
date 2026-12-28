"use server";
/**
 * TALLA — Admin server actions. Every action re-verifies the session
 * role server-side (defense in depth: middleware guard + RLS policies +
 * per-action checks). Inventory mutations go through the atomic DB
 * functions; nothing trusts client-provided prices or stock.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { q, one, txn, num } from "@/lib/db";
import { getSession, isAdmin, rateLimit, type SessionUser } from "@/lib/auth";
import { uploadImage, deleteImage, validateImageFile } from "@/lib/storage";
import { slugify } from "@/lib/format";
import { updateOrderStatusFn } from "@/lib/admin-orders";

async function requireAdmin(): Promise<SessionUser> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "superadmin")) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

/* ============================ Products ============================ */

export interface ProductFormInput {
  slug?: string;
  sku_base: string;
  name_en: string;
  name_ar: string;
  desc_en?: string;
  desc_ar?: string;
  fabric_en?: string;
  fabric_ar?: string;
  care_en?: string;
  care_ar?: string;
  category_id?: string | null;
  collection_ids?: string[];
  regular_price: number;
  sale_price?: number | null;
  status: "active" | "inactive" | "archived";
  is_featured?: boolean;
  is_bestseller?: boolean;
  is_new_arrival?: boolean;
  tags?: string[];
  size_chart?: { size: string; [k: string]: number | string }[] | null;
  variants?: { id?: string; sku: string; color_id: string | null; size_id: string | null; on_hand: number; is_active: boolean; price_override?: number | null }[];
}

function cleanSlug(s: string, id: string | null): string {
  const base = slugify(s).slice(0, 80);
  if (!id) return base;
  // keep current slug if unchanged elsewhere
  return base;
}

export async function saveProductAction(
  input: ProductFormInput,
  productId: string | null,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  await requireAdmin();

  const nameEn = input.name_en.trim();
  const nameAr = input.name_ar.trim();
  if (!nameEn || !nameAr) return { ok: false, error: "nameRequired" };
  if (!input.sku_base.trim()) return { ok: false, error: "skuRequired" };
  if (input.regular_price <= 0) return { ok: false, error: "invalidPrice" };
  if (input.sale_price != null && input.sale_price >= input.regular_price) return { ok: false, error: "invalidSalePrice" };

  const slug = (input.slug?.trim() || cleanSlug(nameEn, productId)).replace(/-+/g, "-").replace(/^-|-$/g, "");

  const id = await txn(async (tx) => {
    let pid: string;
    if (productId) {
      const rows = await tx.query<{ id: string; slug: string }>(
        `UPDATE products SET slug=$2, sku_base=$3, name_en=$4, name_ar=$5, category_id=$6,
           regular_price=$7, sale_price=$8, status=$9, is_featured=$10, is_bestseller=$11,
           is_new_arrival=$12, tags=$13, fabric_en=$14, fabric_ar=$15, care_en=$16, care_ar=$17, updated_at=now()
         WHERE id=$1 RETURNING id, slug`,
        [
          productId, slug, input.sku_base.trim().toUpperCase(), nameEn, nameAr,
          input.category_id || null, input.regular_price, input.sale_price ?? null, input.status,
          !!input.is_featured, !!input.is_bestseller, !!input.is_new_arrival,
          input.tags ?? [], input.fabric_en || null, input.fabric_ar || null, input.care_en || null, input.care_ar || null,
        ],
      );
      if (!rows.length) throw new Error("PRODUCT_NOT_FOUND");
      if (rows[0].slug !== slug) {
        await tx.query(`UPDATE products SET slug=$2 WHERE id=$1`, [productId, `${slug}-${productId.slice(0, 4)}`]);
      }
      pid = rows[0].id;
    } else {
      const rows = await tx.query<{ id: string }>(
        `INSERT INTO products (slug, sku_base, name_en, name_ar, category_id, regular_price, sale_price,
           status, is_featured, is_bestseller, is_new_arrival, tags, fabric_en, fabric_ar, care_en, care_ar)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         ON CONFLICT (slug) DO UPDATE SET slug = $1 || '-' || left(gen_random_uuid()::text, 4)
         RETURNING id`,
        [
          slug, input.sku_base.trim().toUpperCase(), nameEn, nameAr,
          input.category_id || null, input.regular_price, input.sale_price ?? null, input.status,
          !!input.is_featured, !!input.is_bestseller, !!input.is_new_arrival,
          input.tags ?? [], input.fabric_en || null, input.fabric_ar || null, input.care_en || null, input.care_ar || null,
        ],
      );
      pid = rows[0].id;
    }

    // Translations (search + SEO)
    await tx.query(
      `INSERT INTO product_translations (product_id, locale, name, description)
       VALUES ($1,'en',$2,$3), ($1,'ar',$4,$5)
       ON CONFLICT (product_id, locale) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description`,
      [pid, nameEn, input.desc_en || null, nameAr, input.desc_ar || null],
    );

    // Collections
    await tx.query(`DELETE FROM product_collections WHERE product_id = $1`, [pid]);
    for (const cid of input.collection_ids ?? []) {
      await tx.query(`INSERT INTO product_collections (product_id, collection_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [pid, cid]);
    }

    // Size chart
    await tx.query(`DELETE FROM size_charts WHERE product_id = $1`, [pid]);
    if (input.size_chart && input.size_chart.length) {
      await tx.query(`INSERT INTO size_charts (product_id, data) VALUES ($1,$2)`, [pid, (input.size_chart ?? []) as unknown as Record<string, unknown>[]]);
    }

    // Variants + inventory (full replace strategy keeps stock accurate:
    // existing variants get inventory updates; new ones get inserts)
    const keepIds: string[] = [];
    for (const v of input.variants ?? []) {
      const sku = v.sku.trim().toUpperCase();
      if (v.id) {
        await tx.query(
          `UPDATE product_variants SET sku=$2, color_id=$3, size_id=$4, is_active=$5, price_override=$6, updated_at=now()
           WHERE id=$1 AND product_id=$7 RETURNING id`,
          [v.id, sku, v.color_id, v.size_id, v.is_active, v.price_override ?? null, pid],
        );
        await tx.query(
          `INSERT INTO inventory (variant_id, on_hand, low_stock_threshold) VALUES ($1,$2,3)
           ON CONFLICT (variant_id) DO UPDATE SET on_hand=$2, updated_at=now()`,
          [v.id, Math.max(0, Math.floor(v.on_hand))],
        );
        keepIds.push(v.id);
      } else {
        const rows = await tx.query<{ id: string }>(
          `INSERT INTO product_variants (product_id, sku, color_id, size_id, is_active, price_override)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [pid, sku, v.color_id, v.size_id, v.is_active, v.price_override ?? null],
        );
        await tx.query(
          `INSERT INTO inventory (variant_id, on_hand, low_stock_threshold) VALUES ($1,$2,3)
           ON CONFLICT (variant_id) DO UPDATE SET on_hand=$2`,
          [rows[0].id, Math.max(0, Math.floor(v.on_hand))],
        );
        keepIds.push(rows[0].id);
      }
    }
    // Remove variants no longer present (only when they have no order history)
    if (keepIds.length) {
      await tx.query(
        `DELETE FROM product_variants WHERE product_id=$1 AND id <> ALL($2::uuid[])
           AND id NOT IN (SELECT variant_id FROM order_items WHERE order_id IS NOT NULL)`,
        [pid, keepIds],
      );
    } else {
      await tx.query(`DELETE FROM product_variants WHERE product_id=$1 AND id NOT IN (SELECT variant_id FROM order_items WHERE order_id IS NOT NULL)`, [pid]);
    }
    return pid;
  });

  revalidatePath("/[locale]/admin/products");
  revalidatePath(`/${input.slug ?? ""}`);
  return { ok: true, id };
}

export async function archiveProductAction(productId: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(`UPDATE products SET status='archived', updated_at=now() WHERE id=$1`, [productId]);
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function setProductStatusAction(productId: string, status: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (!["active", "inactive", "archived"].includes(status)) return { ok: false };
  await q(`UPDATE products SET status=$2, updated_at=now() WHERE id=$1`, [productId, status]);
  revalidatePath("/admin/products");
  return { ok: true };
}

/* ========================= Product images ========================= */

export async function uploadProductImageAction(
  productId: string,
  formData: FormData,
): Promise<{ ok: boolean; path?: string; error?: string }> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "noFile" };
  const err = validateImageFile(file);
  if (err) return { ok: false, error: err };

  const prod = await one<{ sku_base: string; name_en: string }>(`SELECT sku_base, name_en FROM products WHERE id=$1`, [productId]);
  if (!prod) return { ok: false, error: "notFound" };

  const uploaded = await uploadImage("products", file, { dir: prod.sku_base.toLowerCase() });
  if (!uploaded) return { ok: false, error: "uploadFailed" };

  const colorId = (formData.get("color_id") as string) || null;
  const count = await one<{ c: string }>(`SELECT count(*) AS c FROM product_images WHERE product_id=$1`, [productId]);
  await q(
    `INSERT INTO product_images (product_id, path, alt, is_primary, sort_order, width, height, color_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [productId, uploaded.path, prod.name_en + " — MESHWAR", Number(count?.c ?? 0) === 0, Number(count?.c ?? 0), uploaded.width, uploaded.height, colorId],
  );
  revalidatePath("/admin/products");
  return { ok: true, path: uploaded.path };
}

export async function deleteProductImageAction(imageId: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  const img = await one<{ path: string; product_id: string; is_primary: boolean }>(`SELECT path, product_id, is_primary FROM product_images WHERE id=$1`, [imageId]);
  if (!img) return { ok: false };
  await q(`DELETE FROM product_images WHERE id=$1`, [imageId]);
  await deleteImage(img.path);
  if (img.is_primary) {
    await q(
      `UPDATE product_images SET is_primary = true, sort_order = 0
       WHERE id = (SELECT id FROM product_images WHERE product_id=$1 ORDER BY sort_order LIMIT 1)`,
      [img.product_id],
    );
  }
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function setPrimaryImageAction(imageId: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  const img = await one<{ product_id: string }>(`SELECT product_id FROM product_images WHERE id=$1`, [imageId]);
  if (!img) return { ok: false };
  await q(`UPDATE product_images SET is_primary=false, sort_order=1 WHERE product_id=$1`, [img.product_id]);
  await q(`UPDATE product_images SET is_primary=true, sort_order=0 WHERE id=$1`, [imageId]);
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function reorderImagesAction(productImages: string[]): Promise<{ ok: boolean }> {
  await requireAdmin();
  for (let i = 0; i < productImages.length; i++) {
    await q(`UPDATE product_images SET sort_order=$2 WHERE id=$1`, [productImages[i], i]);
  }
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function setVariantStockAction(variantId: string, onHand: number): Promise<{ ok: boolean; on_hand?: number }> {
  await requireAdmin();
  if (!Number.isInteger(onHand) || onHand < 0) return { ok: false };
  const rows = await q<{ on_hand: number }>(`SELECT admin_adjust_inventory($1,$2,'admin panel') AS on_hand`, [variantId, onHand]);
  revalidatePath("/admin/products");
  return { ok: true, on_hand: rows[0]?.on_hand };
}

/* ============================ Orders ============================== */

export async function updateOrderStatusAction(orderId: string, status: string, message?: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  try {
    await updateOrderStatusFn(orderId, status, message);
  } catch (e) {
    return { ok: false, error: String((e as Error).message ?? e) };
  }
  revalidatePath("/admin/orders");
  return { ok: true };
}

export async function setTrackingNumberAction(orderId: string, tracking: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(
    `UPDATE orders SET tracking_number = NULLIF($2,''), updated_at = now() WHERE id=$1`,
    [orderId, tracking.trim()],
  );
  await q(
    `INSERT INTO order_events (order_id, type, message) VALUES ($1,'tracking_set',$2)`,
    [orderId, "Tracking number set: " + tracking.trim()],
  );
  revalidatePath("/admin/orders");
  return { ok: true };
}

export async function markOrderPaidManualAction(orderId: string): Promise<{ ok: boolean }> {
  const session = await requireAdmin();
  if (!rateLimit(`markpaid:${session.id}`, 20, 60 * 1000)) return { ok: false };
  await q(`SELECT mark_order_paid($1,'manual',$2,$3,'manual')`, [orderId, `ADMIN-${Date.now()}`, session.id]);
  revalidatePath("/admin/orders");
  return { ok: true };
}

const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "refunded"] as const;

/** Admin override of the payment status — e.g. undo an accidental "mark paid". */
export async function setOrderPaymentStatusAction(orderId: string, paymentStatus: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!PAYMENT_STATUSES.includes(paymentStatus as (typeof PAYMENT_STATUSES)[number])) {
    return { ok: false, error: "INVALID_PAYMENT_STATUS" };
  }
  try {
    await q(`SELECT admin_set_payment_status($1,$2,$3)`, [orderId, paymentStatus, null]);
  } catch (e) {
    return { ok: false, error: String((e as Error).message ?? e) };
  }
  revalidatePath("/admin/orders");
  return { ok: true };
}

/* ============================ Coupons ============================= */

export interface CouponInput {
  code: string;
  type: "percent" | "fixed" | "free_shipping";
  value: number;
  min_order_amount: number;
  max_uses: number | null;
  max_uses_per_user: number | null;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
}

export async function saveCouponAction(input: CouponInput, couponId: string | null): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const code = input.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return { ok: false, error: "invalidCode" };
  if (input.type === "percent" && (input.value <= 0 || input.value > 90)) return { ok: false, error: "invalidValue" };
  if (input.type === "fixed" && input.value <= 0) return { ok: false, error: "invalidValue" };

  try {
    if (couponId) {
      await q(
        `UPDATE coupons SET code=$2, type=$3, value=$4, min_order_amount=$5, max_uses=$6,
           max_uses_per_user=$7, starts_at=$8, ends_at=$9, is_active=$10, updated_at=now()
         WHERE id=$1`,
        [couponId, code, input.type, input.value, input.min_order_amount || 0,
         input.max_uses, input.max_uses_per_user, input.starts_at, input.ends_at, input.is_active],
      );
    } else {
      await q(
        `INSERT INTO coupons (code, type, value, min_order_amount, max_uses, max_uses_per_user, starts_at, ends_at, is_active, applies_to)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'all')`,
        [code, input.type, input.value, input.min_order_amount || 0,
         input.max_uses, input.max_uses_per_user, input.starts_at, input.ends_at, input.is_active],
      );
    }
  } catch (e) {
    console.error("[saveCouponAction] failed:", e);
    const msg = String((e as Error).message ?? e);
    if (msg.includes("duplicate") || msg.includes("unique")) return { ok: false, error: "duplicateCode" };
    return { ok: false, error: "error" };
  }
  revalidatePath("/admin/coupons");
  return { ok: true };
}

export async function deleteCouponAction(couponId: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(`DELETE FROM coupons WHERE id=$1`, [couponId]);
  revalidatePath("/admin/coupons");
  return { ok: true };
}

/** One-click activate/deactivate from the coupons list. */
export async function setCouponActiveAction(couponId: string, isActive: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(`UPDATE coupons SET is_active=$2, updated_at=now() WHERE id=$1`, [couponId, isActive]);
  revalidatePath("/admin/coupons");
  return { ok: true };
}

/* =========================== Shipping ============================= */

export async function saveShippingRateAction(
  governorate: string,
  data: { fee: number; free_threshold: number | null; cod_fee: number; est_days_min: number; est_days_max: number; is_enabled: boolean },
): Promise<{ ok: boolean }> {
  await requireAdmin();
  if (data.fee < 0 || data.est_days_min < 1 || data.est_days_max < data.est_days_min) return { ok: false };
  await q(
    `UPDATE shipping_rates SET fee=$2, free_threshold=$3, cod_fee=$4, est_days_min=$5, est_days_max=$6,
       is_enabled=$7, updated_at=now() WHERE governorate=$1`,
    [governorate, data.fee, data.free_threshold, data.cod_fee, data.est_days_min, data.est_days_max, data.is_enabled],
  );
  revalidatePath("/admin/shipping");
  return { ok: true };
}

/* ======================= Banners & homepage ======================= */

export interface BannerInput {
  id?: string;
  placement: string;
  title_en: string; title_ar: string;
  subtitle_en?: string; subtitle_ar?: string;
  cta_label_en?: string; cta_label_ar?: string;
  cta_url?: string;
  image_path?: string | null;
  is_active: boolean;
  sort_order: number;
}

export async function saveBannerAction(input: BannerInput): Promise<{ ok: boolean; id?: string }> {
  await requireAdmin();
  let id = input.id ?? null;
  if (id) {
    await q(
      `UPDATE banners SET placement=$2, title_en=$3, title_ar=$4, subtitle_en=$5, subtitle_ar=$6,
         cta_label_en=$7, cta_label_ar=$8, cta_url=$9, image_path=$10, is_active=$11, sort_order=$12, updated_at=now()
       WHERE id=$1`,
      [id, input.placement, input.title_en, input.title_ar, input.subtitle_en ?? null, input.subtitle_ar ?? null,
       input.cta_label_en ?? null, input.cta_label_ar ?? null, input.cta_url ?? null, input.image_path ?? null,
       input.is_active, input.sort_order],
    );
  } else {
    const rows = await q<{ id: string }>(
      `INSERT INTO banners (placement, title_en, title_ar, subtitle_en, subtitle_ar, cta_label_en, cta_label_ar,
         cta_url, image_path, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [input.placement, input.title_en, input.title_ar, input.subtitle_en ?? null, input.subtitle_ar ?? null,
       input.cta_label_en ?? null, input.cta_label_ar ?? null, input.cta_url ?? null, input.image_path ?? null,
       input.is_active, input.sort_order],
    );
    id = rows[0]?.id ?? null;
  }
  revalidatePath("/admin/content");
  return { ok: true, id: id ?? undefined };
}

export async function deleteBannerAction(id: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  const b = await one<{ image_path: string | null }>(`SELECT image_path FROM banners WHERE id=$1`, [id]);
  await q(`DELETE FROM banners WHERE id=$1`, [id]);
  if (b?.image_path) await deleteImage(b.image_path);
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function uploadBannerImageAction(formData: FormData): Promise<{ ok: boolean; path?: string; error?: string }> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "noFile" };
  const err = validateImageFile(file);
  if (err) return { ok: false, error: err };
  const uploaded = await uploadImage("banners", file, { maxWidth: 1920, maxHeight: 900 });
  if (!uploaded) return { ok: false, error: "uploadFailed" };
  return { ok: true, path: uploaded.path };
}

export async function saveHomepageSectionsAction(
  sections: { key: string; is_enabled: boolean; sort_order: number; config: Record<string, unknown> }[],
): Promise<{ ok: boolean }> {
  await requireAdmin();
  for (const s of sections) {
    await q(
      `UPDATE homepage_sections SET is_enabled=$2, sort_order=$3, config=$4::jsonb, updated_at=now() WHERE key=$1`,
      [s.key, s.is_enabled, s.sort_order, s.config as unknown as Record<string, unknown>],
    );
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ========================== Store settings ========================= */

export interface SettingsInput {
  store_name_en: string; store_name_ar: string;
  slogan_en: string; slogan_ar: string;
  announcement_en: string | null; announcement_ar: string | null; announcement_enabled: boolean;
  support_email: string | null; support_phone: string | null; whatsapp: string | null; address: string | null;
  instagram_url: string | null; facebook_url: string | null; tiktok_url: string | null; instagram_handle: string | null;
  cod_enabled: boolean; card_enabled: boolean;
  default_free_threshold: number | null; cod_fee: number;
}

export async function saveSettingsAction(input: SettingsInput): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(
    `UPDATE store_settings SET
       store_name_en=$2, store_name_ar=$3, slogan_en=$4, slogan_ar=$5,
       announcement_en=$6, announcement_ar=$7, announcement_enabled=$8,
       support_email=$9, support_phone=$10, whatsapp=$11, address=$12,
       instagram_url=$13, facebook_url=$14, tiktok_url=$15, instagram_handle=$16,
       cod_enabled=$17, card_enabled=$18, default_free_threshold=$19, cod_fee=$20, updated_at=now()
     WHERE id=$1`,
    [1, input.store_name_en, input.store_name_ar, input.slogan_en, input.slogan_ar,
     input.announcement_en, input.announcement_ar, input.announcement_enabled,
     input.support_email, input.support_phone, input.whatsapp, input.address,
     input.instagram_url, input.facebook_url, input.tiktok_url, input.instagram_handle,
     input.cod_enabled, input.card_enabled, input.default_free_threshold, input.cod_fee],
  );
  revalidatePath("/", "layout");
  return { ok: true };
}

/* ============================ Reviews ============================= */

export async function moderateReviewAction(reviewId: string, approve: boolean): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(`UPDATE reviews SET is_approved=$2, updated_at=now() WHERE id=$1`, [reviewId, approve]);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

export async function deleteReviewAction(reviewId: string): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(`DELETE FROM reviews WHERE id=$1`, [reviewId]);
  revalidatePath("/admin/reviews");
  return { ok: true };
}

/* =========================== Customers ============================ */

export async function setCustomerActiveAction(profileId: string, isActive: boolean): Promise<{ ok: boolean }> {
  const session = await requireAdmin();
  if (profileId === session.id) return { ok: false }; // can't deactivate yourself
  await q(`UPDATE profiles SET is_active=$2, updated_at=now() WHERE id=$1 AND role='customer'`, [profileId, isActive]);
  revalidatePath("/admin/customers");
  return { ok: true };
}

export async function promoteToAdminAction(profileId: string): Promise<{ ok: boolean }> {
  const session = await requireAdmin();
  if (session.role !== "superadmin") return { ok: false };
  await q(`UPDATE profiles SET role='admin', updated_at=now() WHERE id=$1`, [profileId]);
  revalidatePath("/admin/customers");
  return { ok: true };
}

/* ============================ Content ============================= */

export async function savePageAction(
  slug: string,
  data: { title_en: string; title_ar: string; body_en: string; body_ar: string; is_published: boolean },
): Promise<{ ok: boolean }> {
  await requireAdmin();
  await q(
    `INSERT INTO pages (slug, title_en, title_ar, body_en, body_ar, is_published)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (slug) DO UPDATE SET title_en=$2, title_ar=$3, body_en=$4, body_ar=$5,
       is_published=$6, updated_at=now()`,
    [slug, data.title_en, data.title_ar, data.body_en, data.body_ar, data.is_published],
  );
  revalidatePath("/[locale]/pages/[slug]");
  return { ok: true };
}

/* ====================== Misc: customers list ====================== */

export async function listAdminCustomers(search = ""): Promise<Record<string, unknown>[]> {
  await requireAdmin();
  const term = `%${search}%`;
  return q(
    `SELECT p.id, p.email, p.full_name, p.phone, p.role, p.is_active, p.created_at,
            (SELECT count(*) FROM orders o WHERE o.profile_id = p.id) AS order_count,
            (SELECT COALESCE(sum(o.grand_total),0) FROM orders o WHERE o.profile_id = p.id AND o.status NOT IN ('cancelled')) AS total_spent
     FROM profiles p
     WHERE ($1 = '%%' OR p.email ILIKE $1 OR p.full_name ILIKE $1 OR p.phone ILIKE $1)
     ORDER BY p.created_at DESC LIMIT 200`,
    [term],
  );
}

export async function redirectIfNotAdmin(locale: string): Promise<void> {
  const ok = await isAdmin();
  if (!ok) redirect(`/${locale}/login?next=/${locale}/admin`);
}
