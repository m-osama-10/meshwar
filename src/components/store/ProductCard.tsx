"use client";
import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart } from "lucide-react";
import { toggleWishlist } from "@/app/actions/engagement";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";

export function WishlistButton({ productId, initialSaved, size = "md", floating = false }: {
  productId: string; initialSaved?: boolean; size?: "sm" | "md"; floating?: boolean;
}) {
  const locale = useLocale();
  const [saved, setSaved] = useState(!!initialSaved);
  const [pending, startTransition] = useTransition();

  const messages = {
    ar: { added: "تم الحفظ في المفضلة", removed: "تم الحذف من المفضلة", login: "سجل الدخول لحفظ المنتجات في المفضلة." },
    en: { added: "Saved to wishlist", removed: "Removed from wishlist", login: "Log in to save items to your wishlist." },
  }[locale === "ar" ? "ar" : "en"];

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      const res = await toggleWishlist(productId);
      if (res.login) { toast(messages.login, "info"); return; }
      if (res.ok) {
        setSaved(!!res.saved);
        toast(res.saved ? messages.added : messages.removed, res.saved ? "success" : "info");
      }
    });
  }

  return (
    <button
      onClick={toggle}
      disabled={pending}
      aria-label={saved ? messages.removed : messages.added}
      data-testid="wishlist-button"
      className={
        floating
          ? `grid place-items-center rounded-full bg-white/95 shadow-md transition-transform hover:scale-110 ${size === "sm" ? "size-8" : "size-10"}`
          : "btn-ghost p-2"
      }
    >
      <Heart className={`${size === "sm" ? "size-4" : "size-5"} transition-colors ${saved ? "fill-coral-500 text-coral-500" : "text-charcoal-700"}`} />
    </button>
  );
}

export function useWishlistSync(productIds: string[], initialIds: string[]) {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set(initialIds));
  useEffect(() => { setSavedIds(new Set(initialIds)); }, [initialIds.join(",")]);
  void productIds;
  return savedIds;
}

export function ProductCard({
  product, saved, priority = false,
}: {
  product: {
    id: string; slug: string; name_en: string; name_ar: string;
    regular_price: number; sale_price: number | null;
    image_path: string | null;
    colors: { slug: string; name_en: string; name_ar: string; hex: string }[];
    total_available: number;
    is_new_arrival: boolean; is_bestseller: boolean;
    rating_avg: number; rating_count: number;
  };
  saved?: boolean;
  priority?: boolean;
}) {
  const locale = useLocale();
  const name = locale === "ar" ? product.name_ar : product.name_en;
  const hasSale = product.sale_price != null && product.sale_price < product.regular_price;
  const discount = hasSale ? Math.round(((product.regular_price - product.sale_price!) / product.regular_price) * 100) : 0;
  const out = product.total_available <= 0;
  const low = !out && product.total_available <= 3;

  return (
    <div className="group relative" data-testid="product-card">
      <Link href={`/${locale}/product/${product.slug}`} className="block" aria-label={name}>
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-sand-100">
          {product.image_path ? (
            <Image
              src={storageUrl(product.image_path) ?? ""}
              alt={name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              priority={priority}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="grid h-full place-items-center text-charcoal-300">
              <Heart className="size-10" />
            </div>
          )}

          {/* Badges */}
          <div className="absolute start-2 top-2 flex flex-col items-start gap-1.5">
            {hasSale && <span className="badge bg-coral-500 text-white">-{discount}%</span>}
            {product.is_new_arrival && !hasSale && <span className="badge bg-lime-500/90 text-charcoal-900">{locale === "ar" ? "جديد" : "New"}</span>}
            {product.is_bestseller && !hasSale && !product.is_new_arrival && <span className="badge bg-charcoal-900/85 text-ivory">{locale === "ar" ? "الأكثر مبيعاً" : "Bestseller"}</span>}
          </div>

          {out && (
            <div className="absolute inset-0 grid place-items-center bg-ivory/70 backdrop-blur-[1px]">
              <span className="badge bg-charcoal-900 px-4 py-2 text-ivory">{locale === "ar" ? "نفدت الكمية" : "Out of stock"}</span>
            </div>
          )}
        </div>

        <div className="mt-3 space-y-1.5">
          <h3 className="line-clamp-1 text-sm font-semibold text-charcoal-900 transition-colors group-hover:text-brand-600 sm:text-[15px]">
            {name}
          </h3>
          <div className="flex items-baseline gap-2">
            <span className={`price-num text-sm font-bold ${hasSale ? "text-coral-600" : "text-charcoal-900"}`}>
              {locale === "ar"
                ? `${(hasSale ? product.sale_price! : product.regular_price).toLocaleString("en-US")} ج.م`
                : `${(hasSale ? product.sale_price! : product.regular_price).toLocaleString("en-US")} EGP`}
            </span>
            {hasSale && (
              <span className="price-num text-xs text-charcoal-400 line-through">
                {product.regular_price.toLocaleString("en-US")}
              </span>
            )}
          </div>
          {product.colors.length > 0 && (
            <div className="flex items-center gap-1 pt-0.5" aria-hidden>
              {product.colors.slice(0, 5).map((c) => (
                <span
                  key={c.slug}
                  className="size-3.5 rounded-full border border-charcoal-200 shadow-inner"
                  style={{ backgroundColor: c.hex }}
                  title={locale === "ar" ? c.name_ar : c.name_en}
                />
              ))}
            </div>
          )}
          {low && (
            <p className="text-xs font-medium text-coral-600">{locale === "ar" ? `بقي ${product.total_available} فقط` : `Only ${product.total_available} left`}</p>
          )}
        </div>
      </Link>
      <div className="absolute end-2 top-2">
        <WishlistButton productId={product.id} initialSaved={saved} size="sm" floating />
      </div>
    </div>
  );
}
