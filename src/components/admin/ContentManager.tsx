"use client";
/** Banners + homepage sections management. */
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { saveBannerAction, deleteBannerAction, uploadBannerImageAction, saveHomepageSectionsAction, type BannerInput } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import Image from "next/image";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface BannerView {
  id: string; placement: string;
  title_en: string; title_ar: string;
  subtitle_en: string; subtitle_ar: string;
  cta_label_en: string; cta_label_ar: string; cta_url: string;
  image_path: string | null; is_active: boolean; sort_order: number;
}

const PLACEMENTS = ["hero", "mid"] as const;

export function ContentManager({ d, banners, sections }: {
  d: Dictionary; locale: string;
  banners: BannerView[];
  sections: { key: string; is_enabled: boolean; sort_order: number }[];
}) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [bannerForm, setBannerForm] = useState<BannerInput | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sec, setSec] = useState(sections);
  const [secDirty, setSecDirty] = useState(false);

  const sectionTitles: Record<string, string> = {
    hero: "Hero", new_arrivals: d.home.newArrivals, featured_collections: d.home.featuredCollections,
    promo: d.common.sale, best_sellers: d.home.bestSellers, categories: d.home.shopByCategory,
    seasonal: d.home.seasonal, story: d.home.storyTitle, testimonials: d.home.testimonialsTitle,
    instagram: d.home.instagramTitle, newsletter: d.home.newsletterTitle,
  };

  function saveBanner() {
    if (!bannerForm) return;
    start(async () => {
      const res = await saveBannerAction(bannerForm);
      if (!res.ok) { toast(d.common.error, "error"); return; }
      toast(d.account.saved, "success");
      setBannerForm(null);
      router.refresh();
    });
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.set("file", file);
    const res = await uploadBannerImageAction(fd);
    setUploading(false);
    if (res.ok && res.path) {
      setBannerForm((f) => (f ? { ...f, image_path: res.path! } : f));
    } else {
      toast(locale === "ar" ? "فشل الرفع" : "Upload failed", "error");
    }
  }

  function moveSection(key: string, dir: -1 | 1) {
    setSec((list) => {
      const idx = list.findIndex((s) => s.key === key);
      const next = idx + dir;
      if (next < 0 || next >= list.length) return list;
      const copy = [...list];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy.map((s, i) => ({ ...s, sort_order: i + 1 }));
    });
    setSecDirty(true);
  }

  function saveSections() {
    start(async () => {
      const res = await saveHomepageSectionsAction(sec.map((s) => ({ ...s, config: {} })));
      if (!res.ok) { toast(d.common.error, "error"); return; }
      setSecDirty(false);
      toast(d.account.saved, "success");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {/* Homepage sections */}
      <section className="card p-5" data-testid="homepage-sections">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">{locale === "ar" ? "أقسام الصفحة الرئيسية" : "Homepage sections"}</h2>
          {secDirty && (
            <button onClick={saveSections} disabled={pending} className="btn-primary !py-2 text-xs">
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : d.common.save}
            </button>
          )}
        </div>
        <ul className="divide-y divide-charcoal-100">
          {sec.map((s) => (
            <li key={s.key} className="flex items-center gap-3 py-2.5">
              <span className="price-num w-8 text-xs text-charcoal-400">{s.sort_order}</span>
              <span className="flex-1 text-sm font-semibold text-charcoal-800">{sectionTitles[s.key] ?? s.key}</span>
              <code className="hidden font-mono text-[10px] text-charcoal-400 sm:block">{s.key}</code>
              <button
                onClick={() => { setSec((l) => l.map((x) => (x.key === s.key ? { ...x, is_enabled: !x.is_enabled } : x))); setSecDirty(true); }}
                className={`rounded-full p-2 ${s.is_enabled ? "text-lime-700 hover:bg-lime-50" : "text-charcoal-300 hover:bg-charcoal-100"}`}
                aria-label={s.is_enabled ? "hide" : "show"}
              >
                {s.is_enabled ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </button>
              <button onClick={() => moveSection(s.key, -1)} className="btn-ghost !p-1.5 text-charcoal-400"><ArrowUp className="size-3.5" /></button>
              <button onClick={() => moveSection(s.key, 1)} className="btn-ghost !p-1.5 text-charcoal-400"><ArrowDown className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      </section>

      {/* Banners */}
      <section className="card p-5" data-testid="banners-manager">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold">{locale === "ar" ? "البانرات" : "Banners"}</h2>
          <button
            onClick={() => setBannerForm({ placement: "mid", title_en: "", title_ar: "", subtitle_en: "", subtitle_ar: "", cta_label_en: "", cta_label_ar: "", cta_url: "/offers", image_path: null, is_active: true, sort_order: 1 })}
            className="btn-primary !py-2 text-xs"
          >
            <Plus className="size-3.5" />
            {locale === "ar" ? "بانر جديد" : "New banner"}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {banners.map((b) => (
            <div key={b.id} className="group relative overflow-hidden rounded-xl border border-charcoal-100">
              <div className="relative aspect-[16/7] bg-sand-100">
                {b.image_path && <Image src={storageUrl(b.image_path) ?? ""} alt="" fill sizes="300px" className="object-cover" />}
                <span className="absolute start-2 top-2 badge-brand">{b.placement}</span>
                {!b.is_active && <span className="absolute end-2 top-2 badge-neutral">{locale === "ar" ? "مخفي" : "Hidden"}</span>}
              </div>
              <div className="p-3">
                <p className="text-sm font-bold">{locale === "ar" ? b.title_ar : b.title_en}</p>
                <p className="mt-0.5 text-xs text-charcoal-500">{locale === "ar" ? b.subtitle_ar : b.subtitle_en}</p>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => setBannerForm({ ...b })} className="btn-ghost !px-3 !py-1.5 text-xs">{d.common.edit}</button>
                  <button
                    onClick={() => start(async () => { await deleteBannerAction(b.id); router.refresh(); })}
                    className="btn-ghost !p-1.5 text-coral-600 hover:bg-coral-50"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Banner form */}
      {bannerForm && (
        <div className="fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-charcoal-950/50 p-4" onClick={() => setBannerForm(null)}>
          <div className="card w-full max-w-2xl p-6" onClick={(e) => e.stopPropagation()} data-testid="banner-form">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{locale === "ar" ? "بانر" : "Banner"}</h3>
              <button onClick={() => setBannerForm(null)} className="btn-ghost p-1.5"><X className="size-5" /></button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">{locale === "ar" ? "الموضع" : "Placement"}</label>
                <select value={bannerForm.placement} onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })} className="input">
                  {PLACEMENTS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="label">{locale === "ar" ? "الترتيب" : "Sort order"}</label>
                <input type="number" value={bannerForm.sort_order} onChange={(e) => setBannerForm({ ...bannerForm, sort_order: Number(e.target.value) || 0 })} className="input price-num" />
              </div>
              <div>
                <label className="label">Title (EN)</label>
                <input value={bannerForm.title_en} onChange={(e) => setBannerForm({ ...bannerForm, title_en: e.target.value })} className="input" dir="ltr" />
              </div>
              <div>
                <label className="label">العنوان (عربي)</label>
                <input value={bannerForm.title_ar} onChange={(e) => setBannerForm({ ...bannerForm, title_ar: e.target.value })} className="input" dir="rtl" />
              </div>
              <div>
                <label className="label">Subtitle (EN)</label>
                <input value={bannerForm.subtitle_en} onChange={(e) => setBannerForm({ ...bannerForm, subtitle_en: e.target.value })} className="input" dir="ltr" />
              </div>
              <div>
                <label className="label">الوصف (عربي)</label>
                <input value={bannerForm.subtitle_ar} onChange={(e) => setBannerForm({ ...bannerForm, subtitle_ar: e.target.value })} className="input" dir="rtl" />
              </div>
              <div>
                <label className="label">CTA (EN)</label>
                <input value={bannerForm.cta_label_en} onChange={(e) => setBannerForm({ ...bannerForm, cta_label_en: e.target.value })} className="input" dir="ltr" />
              </div>
              <div>
                <label className="label">CTA (عربي)</label>
                <input value={bannerForm.cta_label_ar} onChange={(e) => setBannerForm({ ...bannerForm, cta_label_ar: e.target.value })} className="input" dir="rtl" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">CTA URL</label>
                <input value={bannerForm.cta_url} onChange={(e) => setBannerForm({ ...bannerForm, cta_url: e.target.value })} className="input font-mono" dir="ltr" placeholder="/offers" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">{locale === "ar" ? "الصورة" : "Image"}</label>
                <div className="flex items-center gap-4">
                  {bannerForm.image_path && (
                    <div className="relative h-16 w-40 overflow-hidden rounded-lg bg-sand-100">
                      <Image src={storageUrl(bannerForm.image_path) ?? ""} alt="" fill sizes="160px" className="object-cover" />
                    </div>
                  )}
                  <label className="btn-outline cursor-pointer !py-2 text-xs">
                    <Upload className="size-3.5" />
                    {uploading ? (locale === "ar" ? "جاري الرفع…" : "Uploading…") : (locale === "ar" ? "رفع صورة" : "Upload")}
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => handleUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
                <input type="checkbox" checked={bannerForm.is_active} onChange={(e) => setBannerForm({ ...bannerForm, is_active: e.target.checked })} className="size-4 accent-brand-600" />
                {locale === "ar" ? "مفعّل" : "Active"}
              </label>
              <button onClick={saveBanner} disabled={pending} className="btn-primary sm:col-span-2">
                {pending ? <Loader2 className="size-4 animate-spin" /> : d.common.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
