"use client";
/**
 * Product detail interactive section: gallery with zoom, variant
 * selection (color × size), quantity, add to cart / buy now.
 * Add-to-cart stays disabled until every required axis is selected.
 */
import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Ruler, ShieldCheck, RefreshCcw, Truck, Check } from "lucide-react";
import { addToCart } from "@/app/actions/cart";
import { toggleWishlist } from "@/app/actions/engagement";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import { PriceTag, QuantityInput, StarRating } from "@/components/ui/primitives";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ProductDetail, VariantRow } from "@/lib/catalog";

interface ImageRow { id: string; path: string; alt: string | null; is_primary: boolean; color_id: string | null }

interface Props {
  product: ProductDetail;
  initialSaved: boolean;
}

export function ProductDetail({ product, dict, initialSaved }: Props & { dict: Dictionary }) {
  const locale = useLocale();
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [savingWish, startWish] = useTransition();
  const [qty, setQty] = useState(1);
  const [selectedColor, setSelectedColor] = useState<string | null>(
    product.variants.some((v) => v.color_slug) ? null : "__none",
  );
  const [selectedSize, setSelectedSize] = useState<string | null>(
    product.variants.some((v) => v.size_slug) ? null : "__none",
  );
  const [zoom, setZoom] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [adding, startAdding] = useTransition();
  const [justAdded, setJustAdded] = useState(false);
  const [buying, setBuying] = useState(false);

  const colors = useMemo(() => {
    const seen = new Map<string, { slug: string; en: string; ar: string; hex: string | null }>();
    for (const v of product.variants) {
      if (v.color_slug && !seen.has(v.color_slug)) {
        seen.set(v.color_slug, { slug: v.color_slug, en: v.color_en!, ar: v.color_ar!, hex: v.color_hex });
      }
    }
    return [...seen.values()];
  }, [product.variants]);

  const sizes = useMemo(() => {
    const seen = new Map<string, { slug: string; en: string; ar: string }>();
    for (const v of product.variants) {
      if (v.size_slug && !seen.has(v.size_slug)) {
        seen.set(v.size_slug, { slug: v.size_slug, en: v.size_en!, ar: v.size_ar! });
      }
    }
    return [...seen.values()];
  }, [product.variants]);

  /* Sizes that exist for the selected color (prevents dead combos) */
  const sizesForColor = useMemo(() => {
    if (!selectedColor || selectedColor === "__none") return sizes;
    const ok = new Set(product.variants.filter((v) => v.color_slug === selectedColor && v.available > 0).map((v) => v.size_slug));
    return sizes.filter((s) => ok.has(s.slug));
  }, [selectedColor, sizes, product.variants]);

  const activeVariant = useMemo<VariantRow | null>(() => {
    return (
      product.variants.find(
        (v) =>
          (selectedColor === "__none" || v.color_slug === selectedColor) &&
          (selectedSize === "__none" || v.size_slug === selectedSize),
      ) ?? null
    );
  }, [product.variants, selectedColor, selectedSize]);

  const available = activeVariant?.available ?? 0;
  const hasColor = colors.length > 0;
  const hasSize = sizes.length > 0;
  const selectionComplete =
    (!hasColor || (selectedColor && selectedColor !== "__none")) &&
    (!hasSize || (selectedSize && selectedSize !== "__none")) &&
    !!activeVariant;

  const unitPrice = activeVariant?.price_override ?? product.sale_price ?? product.regular_price;
  const regularPrice = activeVariant?.price_override ?? product.regular_price;

  /* Images: prefer images linked to the selected color, fall back to all */
  const gallery = useMemo<ImageRow[]>(() => {
    const colorId = selectedColor && selectedColor !== "__none"
      ? product.variants.find((v) => v.color_slug === selectedColor)?.color_id ?? null
      : null;
    const byColor = colorId ? product.images.filter((i) => i.color_id === colorId) : [];
    const list = byColor.length ? byColor : product.images;
    return list.length ? [...list].sort((a, b) => Number(b.is_primary) - Number(a.is_primary)) : [];
  }, [product.images, product.variants, selectedColor]);

  const [activeImage, setActiveImage] = useState(0);
  const mainImage = gallery[activeImage] ?? gallery[0] ?? null;

  function onColor(slug: string | null) {
    setSelectedColor(slug);
    setActiveImage(0);
    if (selectedSize) {
      const stillOk = product.variants.some((v) => v.color_slug === slug && v.size_slug === selectedSize && v.available > 0);
      if (!stillOk) setSelectedSize(null);
    }
  }

  function add(goToCheckout: boolean) {
    if (!selectionComplete || !activeVariant) {
      toast(locale === "ar" ? dict.product.selectRequired : dict.product.selectRequired, "info");
      return;
    }
    startAdding(async () => {
      const res = await addToCart(activeVariant.id, qty);
      if (!res.ok) {
        toast(
          res.error === "outOfStock" || res.error === "insufficientStock"
            ? (locale === "ar" ? "الكمية المطلوبة غير متوفرة حالياً." : "The requested quantity is not available.")
            : (locale === "ar" ? "حدث خطأ ما. برجاء المحاولة مرة أخرى." : "Something went wrong. Please try again."),
          "error",
        );
        return;
      }
      if (goToCheckout) {
        setBuying(true);
        router.push(`/${locale}/checkout`);
      } else {
        setJustAdded(true);
        setTimeout(() => setJustAdded(false), 2500);
        toast(locale === "ar" ? "تمت الإضافة إلى السلة" : "Added to cart", "success");
        router.refresh();
      }
    });
  }

  function toggleWish() {
    startWish(async () => {
      const res = await toggleWishlist(product.id);
      if (res.login) {
        toast(locale === "ar" ? "سجل الدخول لحفظ المنتجات في المفضلة." : "Log in to save items to your wishlist.", "info");
        router.push(`/${locale}/login?next=/${locale}/product/${product.slug}`);
        return;
      }
      setSaved(!!res.saved);
      toast(res.saved ? (locale === "ar" ? "تم الحفظ في المفضلة" : "Saved to wishlist") : (locale === "ar" ? "تم الحذف من المفضلة" : "Removed from wishlist"), res.saved ? "success" : "info");
      router.refresh();
    });
  }

  const chartLabels: Record<string, string> = locale === "ar"
    ? { chest: "الصدر", waist: "الخصر", hips: "الأرداف", length: "الطول", shoulder: "الكتف", sleeve: "الكم", age: "العمر", height: "الطول" }
    : { chest: "Chest", waist: "Waist", hips: "Hips", length: "Length", shoulder: "Shoulder", sleeve: "Sleeve", age: "Age", height: "Height" };

  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr]">
      {/* ── Gallery ── */}
      <div className="space-y-3">
        <div
          className="relative aspect-[3/4] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-sand-100"
          onClick={() => setZoom(true)}
          data-testid="product-gallery"
        >
          {mainImage ? (
            <Image
              src={storageUrl(mainImage.path) ?? ""}
              alt={mainImage.alt ?? (locale === "ar" ? product.name_ar : product.name_en)}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-6xl text-charcoal-300">مَشوار</div>
          )}
          <span className="pointer-events-none absolute bottom-3 end-3 rounded-full bg-charcoal-900/70 px-3 py-1 text-[11px] font-medium text-ivory backdrop-blur">
            {dict.product.zoomHint}
          </span>
        </div>
        {gallery.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {gallery.map((img, i) => (
              <button
                key={img.id}
                onClick={() => setActiveImage(i)}
                className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${i === activeImage ? "border-brand-600" : "border-transparent hover:border-charcoal-300"}`}
                aria-label={`${i + 1}`}
              >
                <Image src={storageUrl(img.path) ?? ""} alt="" fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Zoom overlay ── */}
      {zoom && mainImage && (
        <div className="fixed inset-0 z-[80] bg-charcoal-950/90 p-4 sm:p-10" onClick={() => setZoom(false)}>
          <div className="relative mx-auto h-full max-w-3xl">
            <Image
              src={storageUrl(mainImage.path) ?? ""}
              alt=""
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>
          <button className="absolute end-6 top-6 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white hover:bg-white/20" onClick={() => setZoom(false)}>
            {dict.common.close}
          </button>
        </div>
      )}

      {/* ── Info + purchase ── */}
      <div className="flex flex-col">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-400">
          {locale === "ar" ? product.category?.name_ar : product.category?.name_en}
        </p>
        <h1 className="mt-2 text-2xl font-bold leading-snug text-charcoal-900 sm:text-3xl">
          {locale === "ar" ? product.name_ar : product.name_en}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-4">
          <StarRating value={product.rating_avg} count={product.rating_count} />
          <span className="text-xs text-charcoal-400">
            {dict.product.sku}: {activeVariant?.sku ?? product.sku_base}
          </span>
        </div>

        <div className="mt-4">
          <PriceTag regular={regularPrice} sale={product.sale_price} locale={locale} size="lg" />
          {product.sale_price && (
            <p className="mt-1 text-sm font-semibold text-lime-700">
              {dict.product.save.replace("{amount}", String(Math.round(product.regular_price - product.sale_price)))}
            </p>
          )}
        </div>

        {/* Color selector */}
        {hasColor && (
          <div className="mt-7">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-sm font-bold text-charcoal-900">{dict.product.selectColor}</span>
              {selectedColor && selectedColor !== "__none" && (
                <span className="text-xs text-charcoal-500">
                  {locale === "ar" ? colors.find((c) => c.slug === selectedColor)?.ar : colors.find((c) => c.slug === selectedColor)?.en}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {colors.map((c) => {
                const disabled = !product.variants.some((v) => v.color_slug === c.slug && v.available > 0);
                return (
                  <button
                    key={c.slug}
                    disabled={disabled}
                    onClick={() => onColor(c.slug === selectedColor ? null : c.slug)}
                    aria-pressed={selectedColor === c.slug}
                    title={locale === "ar" ? c.ar : c.en}
                    className={`grid size-9 place-items-center rounded-full border-2 transition-all ${
                      selectedColor === c.slug ? "border-brand-600 scale-110" : "border-charcoal-200 hover:border-charcoal-400"
                    } ${disabled ? "opacity-30" : ""}`}
                  >
                    <span className="grid size-7 place-items-center rounded-full border border-charcoal-200 shadow-inner" style={{ backgroundColor: c.hex ?? "#ccc" }}>
                      {selectedColor === c.slug && <Check className="size-3.5 text-white mix-blend-difference" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Size selector */}
        {hasSize && (
          <div className="mt-6">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-sm font-bold text-charcoal-900">{dict.product.selectSize}</span>
              {product.size_chart && (
                <button className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => setChartOpen(true)}>
                  <Ruler className="size-3.5" /> {dict.product.sizeGuide}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {sizes.map((s) => {
                const inList = sizesForColor.some((x) => x.slug === s.slug);
                const out = selectedColor && selectedColor !== "__none" && !inList;
                return (
                  <button
                    key={s.slug}
                    disabled={!!out}
                    onClick={() => setSelectedSize(s.slug === selectedSize ? null : s.slug)}
                    aria-pressed={selectedSize === s.slug}
                    className={`min-w-12 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      selectedSize === s.slug
                        ? "border-charcoal-900 bg-charcoal-900 text-ivory"
                        : out
                          ? "border-charcoal-100 bg-charcoal-100 text-charcoal-300 line-through"
                          : "border-charcoal-200 bg-white text-charcoal-800 hover:border-charcoal-400"
                    }`}
                  >
                    {locale === "ar" && s.ar.length > 3 ? s.en : (locale === "ar" ? s.ar : s.en)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Stock */}
        {selectionComplete && (
          <p className={`mt-4 text-sm font-medium ${available <= 0 ? "text-coral-600" : available <= 3 ? "text-coral-500" : "text-lime-700"}`} data-testid="stock-info">
            {available <= 0
              ? (locale === "ar" ? "نفدت الكمية لهذا المقاس" : "Out of stock for this size")
              : available <= 3
                ? dict.product.stockLeft.replace("{count}", String(available))
                : (locale === "ar" ? "متوفر" : "In stock")}
          </p>
        )}

        {/* Quantity + actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <QuantityInput value={qty} onChange={setQty} max={Math.max(Math.min(available, 20), 1)} disabled={!selectionComplete || available <= 0} />
          <button
            onClick={() => add(false)}
            disabled={!selectionComplete || available <= 0 || adding}
            className="btn-primary flex-1 sm:flex-none sm:min-w-52"
            data-testid="add-to-cart"
          >
            {adding ? <Loader2 className="size-4 animate-spin" /> : justAdded ? <Check className="size-4" /> : null}
            {justAdded ? (locale === "ar" ? "تمت الإضافة ✓" : "Added ✓") : dict.product.addtoCart}
          </button>
          <button
            onClick={() => add(true)}
            disabled={!selectionComplete || available <= 0}
            className="btn-dark flex-1 sm:flex-none sm:min-w-40"
            data-testid="buy-now"
          >
            {buying ? <Loader2 className="size-4 animate-spin" /> : null}
            {dict.product.buyNow}
          </button>
          <button onClick={toggleWish} disabled={savingWish} className="btn-ghost border border-charcoal-200 bg-white p-2.5" aria-label={dict.account.wishlist} data-testid="pd-wishlist">
            <Heart className={`size-5 ${saved ? "fill-coral-500 text-coral-500" : ""}`} />
          </button>
        </div>

        {/* Trust rows */}
        <div className="mt-8 grid gap-3 rounded-xl border border-charcoal-100 bg-white p-4 text-sm text-charcoal-700 sm:grid-cols-2">
          <span className="inline-flex items-center gap-2"><Truck className="size-4 text-brand-600" />{dict.product.shippingInfoText}</span>
          <span className="inline-flex items-center gap-2"><RefreshCcw className="size-4 text-brand-600" />{dict.product.returnsText}</span>
          <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-brand-600" />{dict.checkout.codHint}</span>
        </div>
      </div>

      {/* Size chart modal */}
      {chartOpen && product.size_chart && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-charcoal-950/50 p-4" onClick={() => setChartOpen(false)}>
          <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="section-title">{dict.product.sizeGuideTitle}</h3>
            <p className="mt-1 text-xs text-charcoal-500">{dict.product.measureNote}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-charcoal-200">
                    {Object.keys(product.size_chart[0]).map((k) => (
                      <th key={k} className="table-th">{chartLabels[k] ?? k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {product.size_chart.map((row, i) => (
                    <tr key={i} className="border-b border-charcoal-100">
                      {Object.keys(product.size_chart![0]).map((k) => (
                        <td key={k} className="table-td price-num">{row[k]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn-dark mt-5 w-full" onClick={() => setChartOpen(false)}>{dict.common.close}</button>
          </div>
        </div>
      )}
    </div>
  );
}
