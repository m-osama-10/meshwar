"use client";
/**
 * Admin product form: bilingual info, pricing, flags, images
 * (upload/delete/primary), variant matrix (color × size with per-combo
 * stock + SKU), size chart JSON editor.
 */
import { useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Plus, RefreshCcw, Save, Star, Trash2, X } from "lucide-react";
import { saveProductAction, uploadProductImageAction, deleteProductImageAction, setPrimaryImageAction, type ProductFormInput } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import { cx, slugify } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface ColorRow { id: string; slug: string; name_en: string; name_ar: string; hex: string }
interface SizeRow { id: string; slug: string; name_en: string; name_ar: string; group_name: string }
interface CategoryRow { id: string; name_en: string; name_ar: string }
interface CollectionRow { id: string; name_en: string; name_ar: string }
interface ImageRow { id: string; path: string; is_primary: boolean; color_id: string | null; alt: string | null }
interface VariantRow {
  id: string | null; sku: string; color_id: string | null; size_id: string | null;
  on_hand: number; is_active: boolean; price_override: number | null; hasOrders?: boolean;
}

export interface ProductFormData {
  id: string | null;
  slug: string; sku_base: string; name_en: string; name_ar: string;
  desc_en: string; desc_ar: string;
  fabric_en: string; fabric_ar: string; care_en: string; care_ar: string;
  category_id: string; collection_ids: string[];
  regular_price: number; sale_price: number | null;
  status: "active" | "inactive" | "archived";
  is_featured: boolean; is_bestseller: boolean; is_new_arrival: boolean;
  tags: string[];
  size_chart: { size: string; [k: string]: number | string }[] | null;
  images: ImageRow[];
  variants: VariantRow[];
}

export function ProductForm({
  d, data, colors, sizes, categories, collections,
}: {
  d: Dictionary;
  data: ProductFormData;
  colors: ColorRow[];
  sizes: SizeRow[];
  categories: CategoryRow[];
  collections: CollectionRow[];
}) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ ...data });
  const [genColors, setGenColors] = useState<string[]>([]);
  const [genSizes, setGenSizes] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  /* ---------- variants ---------- */
  function existingVariant(colorId: string, sizeId: string): VariantRow | undefined {
    return form.variants.find((v) => v.color_id === colorId && v.size_id === sizeId);
  }

  function generateVariants() {
    const combos: VariantRow[] = [];
    for (const c of genColors) {
      for (const s of genSizes) {
        const existing = existingVariant(c, s);
        if (existing) { combos.push(existing); continue; }
        const color = colors.find((x) => x.id === c)!;
        const size = sizes.find((x) => x.id === s)!;
        const sku = `${form.sku_base || "TLL"}-${color.slug.toUpperCase()}-${size.slug.toUpperCase().replace("Y-", "Y")}`;
        combos.push({ id: null, sku, color_id: c, size_id: s, on_hand: 10, is_active: true, price_override: null });
      }
    }
    // Keep manual/orphan variants not covered by matrix
    const covered = new Set(combos.map((v) => `${v.color_id}-${v.size_id}`));
    const extras = form.variants.filter((v) => !covered.has(`${v.color_id}-${v.size_id}`) && (v.id || v.on_hand !== undefined));
    set("variants", [...combos, ...extras.filter((e) => !combos.some((c) => c.id && c.id === e.id))]);
    toast(locale === "ar" ? "تم توليد المتغيرات" : "Variants generated", "success");
  }

  function updateVariant(i: number, patch: Partial<VariantRow>) {
    setForm((f) => {
      const variants = [...f.variants];
      variants[i] = { ...variants[i], ...patch };
      return { ...f, variants };
    });
  }

  /* ---------- images ---------- */
  async function handleUpload(files: FileList | null) {
    if (!files?.length || !data.id) return;
    setUploading(files.length);
    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.set("file", file);
      const res = await uploadProductImageAction(data.id, fd);
      if (res.ok && res.path) {
        setForm((f) => ({
          ...f,
          images: [...f.images, { id: `tmp-${Date.now()}-${Math.random()}`, path: res.path!, is_primary: f.images.length === 0, color_id: null, alt: null }],
        }));
      } else {
        toast(res.error === "too-large" ? (locale === "ar" ? "الملف كبير جداً (الحد 8MB)" : "File too large (8MB max)") : (locale === "ar" ? "فشل الرفع" : "Upload failed"), "error");
      }
      setUploading((n) => n - 1);
    }
    if (fileRef.current) fileRef.current.value = "";
    router.refresh();
  }

  async function handleDeleteImage(imageId: string, path: string) {
    if (data.id && !imageId.startsWith("tmp")) {
      await deleteProductImageAction(imageId);
    }
    setForm((f) => ({ ...f, images: f.images.filter((i) => i.id !== imageId) }));
    void path;
    router.refresh();
  }

  async function handlePrimary(imageId: string) {
    setForm((f) => ({ ...f, images: f.images.map((i) => ({ ...i, is_primary: i.id === imageId })) }));
    if (data.id && !imageId.startsWith("tmp")) await setPrimaryImageAction(imageId);
    router.refresh();
  }

  /* ---------- save ---------- */
  function save() {
    if (!form.name_en.trim() || !form.name_ar.trim()) { toast(d.admin.products.nameEn + " / " + d.admin.products.nameAr + " — required", "error"); return; }
    if (!form.sku_base.trim()) { toast(d.admin.products.sku + " — required", "error"); return; }

    const input: ProductFormInput = {
      slug: form.slug || slugify(form.name_en),
      sku_base: form.sku_base,
      name_en: form.name_en,
      name_ar: form.name_ar,
      desc_en: form.desc_en,
      desc_ar: form.desc_ar,
      fabric_en: form.fabric_en,
      fabric_ar: form.fabric_ar,
      care_en: form.care_en,
      care_ar: form.care_ar,
      category_id: form.category_id || null,
      collection_ids: form.collection_ids,
      regular_price: Number(form.regular_price),
      sale_price: form.sale_price != null && form.sale_price > 0 ? Number(form.sale_price) : null,
      status: form.status,
      is_featured: form.is_featured,
      is_bestseller: form.is_bestseller,
      is_new_arrival: form.is_new_arrival,
      tags: form.tags,
      size_chart: form.size_chart,
      variants: form.variants.map((v) => ({
        id: v.id ?? undefined,
        sku: v.sku,
        color_id: v.color_id,
        size_id: v.size_id,
        on_hand: Number(v.on_hand) || 0,
        is_active: v.is_active,
        price_override: v.price_override,
      })),
    };
    start(async () => {
      const res = await saveProductAction(input, data.id);
      if (!res.ok) {
        const msgs: Record<string, string> = {
          nameRequired: d.validation.nameRequired ?? d.validation.required,
          skuRequired: d.validation.required,
          invalidPrice: locale === "ar" ? "سعر غير صالح" : "Invalid price",
          invalidSalePrice: locale === "ar" ? "سعر العرض يجب أن يكون أقل" : "Sale price must be lower",
        };
        toast(msgs[res.error ?? ""] ?? d.common.error, "error");
        return;
      }
      toast(locale === "ar" ? "تم الحفظ بنجاح" : "Saved successfully", "success");
      router.push(`/${locale}/admin/products`);
      router.refresh();
    });
  }

  const name = (o: { name_en: string; name_ar: string }) => (locale === "ar" ? o.name_ar : o.name_en);

  return (
    <div className="space-y-6 pb-24">
      <input type="hidden" data-testid="product-form" />

      {/* Basic info */}
      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{d.admin.products.basicInfo}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{d.admin.products.nameEn} *</label>
            <input value={form.name_en} onChange={(e) => set("name_en", e.target.value)} className="input" dir="ltr" data-testid="field-name-en" />
          </div>
          <div>
            <label className="label">{d.admin.products.nameAr} *</label>
            <input value={form.name_ar} onChange={(e) => set("name_ar", e.target.value)} className="input" dir="rtl" data-testid="field-name-ar" />
          </div>
          <div>
            <label className="label">{d.admin.products.sku} *</label>
            <input value={form.sku_base} onChange={(e) => set("sku_base", e.target.value.toUpperCase())} className="input font-mono" dir="ltr" />
          </div>
          <div>
            <label className="label">Slug</label>
            <input value={form.slug} onChange={(e) => set("slug", e.target.value)} className="input font-mono" dir="ltr" placeholder={d.admin.products.slugHint} />
          </div>
          <div>
            <label className="label">{d.admin.products.descEn}</label>
            <textarea value={form.desc_en} onChange={(e) => set("desc_en", e.target.value)} rows={4} className="input !h-auto py-2.5" dir="ltr" />
          </div>
          <div>
            <label className="label">{d.admin.products.descAr}</label>
            <textarea value={form.desc_ar} onChange={(e) => set("desc_ar", e.target.value)} rows={4} className="input !h-auto py-2.5" dir="rtl" />
          </div>
          <div>
            <label className="label">{d.admin.products.fabricEn}</label>
            <textarea value={form.fabric_en} onChange={(e) => set("fabric_en", e.target.value)} rows={2} className="input !h-auto py-2.5" dir="ltr" />
          </div>
          <div>
            <label className="label">{d.admin.products.fabricAr}</label>
            <textarea value={form.fabric_ar} onChange={(e) => set("fabric_ar", e.target.value)} rows={2} className="input !h-auto py-2.5" dir="rtl" />
          </div>
          <div>
            <label className="label">{d.admin.products.careEn}</label>
            <textarea value={form.care_en} onChange={(e) => set("care_en", e.target.value)} rows={2} className="input !h-auto py-2.5" dir="ltr" />
          </div>
          <div>
            <label className="label">{d.admin.products.careAr}</label>
            <textarea value={form.care_ar} onChange={(e) => set("care_ar", e.target.value)} rows={2} className="input !h-auto py-2.5" dir="rtl" />
          </div>
          <div>
            <label className="label">{d.admin.products.category}</label>
            <select value={form.category_id} onChange={(e) => set("category_id", e.target.value)} className="input">
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{name(c)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{d.admin.products.collections}</label>
            <div className="flex flex-wrap gap-2 rounded-lg border border-charcoal-200 bg-white p-2.5">
              {collections.map((c) => {
                const on = form.collection_ids.includes(c.id);
                return (
                  <button
                    key={c.id} type="button"
                    onClick={() => set("collection_ids", on ? form.collection_ids.filter((x) => x !== c.id) : [...form.collection_ids, c.id])}
                    className={cx("rounded-full border px-3 py-1.5 text-xs font-medium", on ? "border-brand-600 bg-brand-600 text-white" : "border-charcoal-200 text-charcoal-600")}
                  >
                    {name(c)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label">{d.admin.products.tags}</label>
            <input
              value={form.tags.join(", ")}
              onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))}
              className="input" placeholder={d.admin.products.tagsHint}
            />
          </div>
        </div>
      </section>

      {/* Pricing + flags */}
      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{d.admin.products.pricing}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label">{d.admin.products.regularPrice} *</label>
            <input type="number" min={1} value={form.regular_price || ""} onChange={(e) => set("regular_price", Number(e.target.value) || 0)} className="input price-num" data-testid="field-price" />
          </div>
          <div>
            <label className="label">{d.admin.products.salePrice}</label>
            <input type="number" min={0} value={form.sale_price ?? ""} onChange={(e) => set("sale_price", e.target.value ? Number(e.target.value) : null)} className="input price-num" placeholder={d.admin.products.salePriceHint} />
          </div>
          <div>
            <label className="label">{d.admin.products.status}</label>
            <select value={form.status} onChange={(e) => set("status", e.target.value as typeof form.status)} className="input">
              <option value="active">{d.admin.products.statusActive}</option>
              <option value="inactive">{d.admin.products.statusInactive}</option>
              <option value="archived">{d.admin.products.statusArchived}</option>
            </select>
          </div>
        </div>
        <h3 className="mb-3 mt-6 text-sm font-bold">{d.admin.products.flags}</h3>
        <div className="flex flex-wrap gap-5">
          {([
            ["is_featured", d.admin.products.featured],
            ["is_bestseller", d.admin.products.bestseller],
            ["is_new_arrival", d.admin.products.newArrival],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2.5 text-sm text-charcoal-700">
              <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} className="size-4 accent-brand-600" />
              {label}
            </label>
          ))}
        </div>
      </section>

      {/* Images */}
      <section className="card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">{d.admin.products.images}</h2>
          {data.id && (
            <label className="btn-outline cursor-pointer !py-2 text-xs">
              <ImagePlus className="size-4" />
              {uploading > 0 ? `${d.admin.products.uploading.replace("{progress}", String(uploading))}` : d.admin.products.uploadImages}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => handleUpload(e.target.files)} />
            </label>
          )}
        </div>
        {!data.id && <p className="text-sm text-charcoal-500">{locale === "ar" ? "احفظ المنتج أولاً لرفع الصور." : "Save the product first to upload images."}</p>}
        <p className="mb-4 text-xs text-charcoal-400">{d.admin.products.imagesHint}</p>
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-5" data-testid="image-grid">
          {form.images.map((img) => (
            <div key={img.id} className={cx("group relative aspect-[3/4] overflow-hidden rounded-lg border-2 bg-sand-100", img.is_primary ? "border-brand-600" : "border-transparent")}>
              <Image src={storageUrl(img.path) ?? ""} alt="" fill sizes="150px" className="object-cover" />
              {img.is_primary && (
                <span className="absolute start-1.5 top-1.5 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">{d.admin.products.primary}</span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-charcoal-950/60 p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                {!img.is_primary && (
                  <button type="button" onClick={() => handlePrimary(img.id)} className="grid size-7 place-items-center rounded-full bg-white/90 text-charcoal-800" title={d.admin.products.makePrimary}>
                    <Star className="size-3.5" />
                  </button>
                )}
                <button type="button" onClick={() => handleDeleteImage(img.id, img.path)} className="grid size-7 place-items-center rounded-full bg-white/90 text-coral-600" title={d.common.delete}>
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Variants */}
      <section className="card p-6" data-testid="variants-section">
        <h2 className="mb-4 text-base font-bold">{locale === "ar" ? "المتغيرات والمخزون" : "Variants & stock"}</h2>

        {/* Generator */}
        <div className="mb-5 rounded-xl bg-sand-100 p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-sand-700">{locale === "ar" ? "توليد مصفوفة الألوان × المقاسات" : "Generate color × size matrix"}</p>
          <div className="mb-3 flex flex-wrap gap-2">
            {colors.map((c) => (
              <button key={c.id} type="button"
                onClick={() => setGenColors((g) => (g.includes(c.id) ? g.filter((x) => x !== c.id) : [...g, c.id]))}
                className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs", genColors.includes(c.id) ? "border-charcoal-900 bg-charcoal-900 text-ivory" : "border-charcoal-200 bg-white")}
              >
                <span className="size-3 rounded-full border border-charcoal-200" style={{ backgroundColor: c.hex }} />
                {name(c)}
              </button>
            ))}
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button key={s.id} type="button"
                onClick={() => setGenSizes((g) => (g.includes(s.id) ? g.filter((x) => x !== s.id) : [...g, s.id]))}
                className={cx("rounded-lg border px-2.5 py-1 text-xs font-semibold", genSizes.includes(s.id) ? "border-charcoal-900 bg-charcoal-900 text-ivory" : "border-charcoal-200 bg-white")}
              >
                {s.name_en}
              </button>
            ))}
          </div>
          <button type="button" onClick={generateVariants} disabled={!genColors.length || !genSizes.length} className="btn-dark !py-2 text-xs">
            <RefreshCcw className="size-3.5" />
            {locale === "ar" ? "توليد / تحديث المتغيرات" : "Generate / update variants"}
          </button>
        </div>

        {/* Variant table */}
        {form.variants.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-charcoal-100">
                  <th className="table-th">SKU</th>
                  <th className="table-th">{locale === "ar" ? "اللون" : "Color"}</th>
                  <th className="table-th">{locale === "ar" ? "المقاس" : "Size"}</th>
                  <th className="table-th">{d.admin.products.stock}</th>
                  <th className="table-th">{locale === "ar" ? "سعر خاص" : "Price override"}</th>
                  <th className="table-th">{d.admin.products.status}</th>
                </tr>
              </thead>
              <tbody data-testid="variants-table">
                {form.variants.map((v, i) => {
                  const color = colors.find((c) => c.id === v.color_id);
                  const size = sizes.find((s) => s.id === v.size_id);
                  return (
                    <tr key={`${v.id ?? "new"}-${i}`} className="border-b border-charcoal-50">
                      <td className="table-td">
                        <input value={v.sku} onChange={(e) => updateVariant(i, { sku: e.target.value.toUpperCase() })} className="w-40 rounded-md border border-charcoal-200 px-2 py-1.5 font-mono text-xs" dir="ltr" />
                      </td>
                      <td className="table-td">
                        <select value={v.color_id ?? ""} onChange={(e) => updateVariant(i, { color_id: e.target.value || null })} className="w-32 rounded-md border border-charcoal-200 px-2 py-1.5 text-xs">
                          <option value="">—</option>
                          {colors.map((c) => <option key={c.id} value={c.id}>{name(c)}</option>)}
                        </select>
                      </td>
                      <td className="table-td">
                        <select value={v.size_id ?? ""} onChange={(e) => updateVariant(i, { size_id: e.target.value || null })} className="w-28 rounded-md border border-charcoal-200 px-2 py-1.5 text-xs">
                          <option value="">—</option>
                          {sizes.map((s) => <option key={s.id} value={s.id}>{s.name_en}</option>)}
                        </select>
                      </td>
                      <td className="table-td">
                        <input type="number" min={0} value={v.on_hand} onChange={(e) => updateVariant(i, { on_hand: Math.max(0, Number(e.target.value) || 0) })} className="w-20 rounded-md border border-charcoal-200 px-2 py-1.5 text-center text-xs price-num" data-testid="variant-stock" />
                      </td>
                      <td className="table-td">
                        <input type="number" min={0} value={v.price_override ?? ""} onChange={(e) => updateVariant(i, { price_override: e.target.value ? Number(e.target.value) : null })} className="w-24 rounded-md border border-charcoal-200 px-2 py-1.5 text-center text-xs price-num" />
                      </td>
                      <td className="table-td">
                        <button
                          type="button"
                          onClick={() => updateVariant(i, { is_active: !v.is_active })}
                          className={cx("rounded-full px-3 py-1 text-[11px] font-bold", v.is_active ? "bg-lime-100 text-lime-700" : "bg-charcoal-100 text-charcoal-400")}
                        >
                          {v.is_active ? (locale === "ar" ? "نشط" : "Active") : (locale === "ar" ? "موقوف" : "Inactive")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Size chart */}
      <section className="card p-6">
        <h2 className="mb-4 text-base font-bold">{locale === "ar" ? "دليل المقاسات (JSON)" : "Size chart (JSON)"}</h2>
        <textarea
          value={form.size_chart ? JSON.stringify(form.size_chart, null, 2) : ""}
          onChange={(e) => {
            try {
              const parsed = e.target.value ? JSON.parse(e.target.value) : null;
              set("size_chart", parsed);
            } catch { /* keep typing */ }
          }}
          rows={6}
          className="input font-mono text-xs"
          dir="ltr"
          placeholder='[{"size":"S","chest":92,"waist":74,"length":95}]'
        />
      </section>

      {/* Sticky save bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-charcoal-100 bg-white/95 px-4 py-3 backdrop-blur lg:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <p className="text-xs text-charcoal-500">
            {form.variants.length} {locale === "ar" ? "متغير" : "variants"} · {form.images.length} {locale === "ar" ? "صورة" : "images"}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => router.back()} className="btn-ghost">{d.common.cancel}</button>
            <button type="button" onClick={save} disabled={pending} className="btn-primary" data-testid="save-product">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {d.common.save}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
