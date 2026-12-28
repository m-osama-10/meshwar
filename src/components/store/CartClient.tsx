"use client";
/**
 * Cart page client: quantity updates, variant swap, remove, coupon.
 * All totals come from the server (re-validated at order placement).
 */
import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Heart, Loader2, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { updateCartItem, removeCartItem, applyCoupon, removeCoupon } from "@/app/actions/cart";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import { cx, formatEGP } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export interface CartClientItem {
  item_id: string;
  product_id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  sku: string;
  color_en: string | null;
  color_ar: string | null;
  size_en: string | null;
  size_ar: string | null;
  image_path: string | null;
  unit_price: number;
  quantity: number;
  maxAvailable: number;
  variant_is_active: boolean;
  product_status: string;
}

interface Props {
  d: Dictionary;
  items: CartClientItem[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  couponError: string | null;
  freeThreshold: number | null;
}

export function CartClient({ d, items, subtotal, discount, couponCode, couponError, freeThreshold }: Props) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [coupon, setCoupon] = useState("");

  const name = (o: { name_en: string; name_ar: string }) => (locale === "ar" ? o.name_ar : o.name_en);
  const hasUnavailable = items.some((i) => !i.variant_is_active || i.product_status !== "active" || i.quantity > i.maxAvailable);

  function run(fn: () => Promise<unknown>, successMsg?: string) {
    start(async () => {
      await fn();
      if (successMsg) toast(successMsg, "success");
      router.refresh();
    });
  }

  const afterDiscount = subtotal - discount;
  const remainingForFree = freeThreshold != null && afterDiscount > 0 && afterDiscount < freeThreshold
    ? freeThreshold - afterDiscount
    : null;

  const couponMsg =
    couponError === "invalid" ? d.cart.couponInvalid :
    couponError === "expired" ? d.cart.couponExpired :
    couponError === "usageLimit" ? d.cart.couponUsageLimit :
    couponError === "minOrder" ? d.cart.couponMinOrder.replace("{amount}", "0") :
    null;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_380px]" data-testid="cart-page">
      {/* Items */}
      <div className="space-y-4">
        {hasUnavailable && (
          <div className="rounded-xl border border-coral-200 bg-coral-50 p-4 text-sm font-medium text-coral-700">
            {d.cart.unavailableWarning}
          </div>
        )}
        {items.map((item) => {
          const dead = !item.variant_is_active || item.product_status !== "active";
          const over = !dead && item.quantity > item.maxAvailable;
          return (
            <div key={item.item_id} className={cx("card flex gap-4 p-4", (dead || over) && "opacity-70")} data-testid="cart-item">
              <Link href={`/${locale}/product/${item.slug}`} className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-sand-100">
                {item.image_path ? (
                  <Image src={storageUrl(item.image_path) ?? ""} alt={name(item)} fill sizes="96px" className="object-cover" />
                ) : (
                  <span className="grid h-full place-items-center text-charcoal-300">مَشوار</span>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/${locale}/product/${item.slug}`} className="text-sm font-semibold text-charcoal-900 hover:text-brand-600">
                    {name(item)}
                  </Link>
                  <button
                    onClick={() => run(() => removeCartItem(item.item_id))}
                    className="btn-ghost p-1.5 text-charcoal-400 hover:text-coral-600"
                    aria-label={d.cart.remove}
                    data-testid="remove-item"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-charcoal-500">
                  {[
                    locale === "ar" ? item.color_ar : item.color_en,
                    locale === "ar" ? item.size_ar : item.size_en,
                  ].filter(Boolean).join(" · ")}
                  <span className="ms-2 font-mono text-[10px] text-charcoal-400">{item.sku}</span>
                </p>
                {dead && <p className="mt-1 text-xs font-semibold text-coral-600">{d.common.outOfStock}</p>}
                {over && !dead && (
                  <p className="mt-1 text-xs font-semibold text-coral-600">
                    {locale === "ar" ? `المتوفر حالياً: ${item.maxAvailable}` : `Only ${item.maxAvailable} available now`}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="inline-flex h-9 items-center rounded-full border border-charcoal-200 bg-white">
                    <button
                      disabled={pending || item.quantity <= 1}
                      onClick={() => run(() => updateCartItem(item.item_id, item.quantity - 1))}
                      className="grid size-9 place-items-center text-charcoal-700 disabled:opacity-30"
                      aria-label="-"
                    >−</button>
                    <span className="price-num w-7 text-center text-sm font-semibold" data-testid="item-qty">{item.quantity}</span>
                    <button
                      disabled={pending || item.quantity >= Math.min(item.maxAvailable, 20)}
                      onClick={() => run(() => updateCartItem(item.item_id, item.quantity + 1))}
                      className="grid size-9 place-items-center text-charcoal-700 disabled:opacity-30"
                      aria-label="+"
                    >+</button>
                  </div>
                  <span className="price-num text-sm font-bold text-charcoal-900">
                    {formatEGP(item.unit_price * item.quantity, locale)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        <Link href={`/${locale}/shop`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
          <ArrowRight className="size-4 rtl:rotate-180" />
          {d.cart.continueShopping}
        </Link>
      </div>

      {/* Summary */}
      <aside className="h-fit lg:sticky lg:top-24" data-testid="cart-summary">
        <div className="card p-6">
          <h2 className="mb-5 text-lg font-bold">{d.cart.orderSummary}</h2>

          {/* Coupon */}
          {couponCode ? (
            <div className="mb-4 flex items-center justify-between rounded-lg bg-lime-50 px-3.5 py-2.5 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-lime-700">
                <Tag className="size-4" />
                {d.cart.couponApplied.replace("{code}", couponCode)}
              </span>
              <button onClick={() => run(() => removeCoupon())} className="text-lime-700 hover:text-coral-600" aria-label={d.common.remove}>
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="mb-4">
              <div className="flex gap-2">
                <input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                  placeholder={d.cart.couponPlaceholder}
                  className="input !h-10 flex-1 uppercase"
                  dir="ltr"
                  data-testid="coupon-input"
                />
                <button
                  disabled={!coupon.trim() || pending}
                  onClick={() => run(async () => {
                    const res = await applyCoupon(coupon.trim());
                    if (!res.ok) toast(d.cart.couponInvalid, "error");
                  }, d.common.apply)}
                  className="btn-dark shrink-0 !px-4 !py-2 text-xs"
                  data-testid="coupon-apply"
                >
                  {d.common.apply}
                </button>
              </div>
              {couponMsg && <p className="field-error">{couponMsg}</p>}
            </div>
          )}

          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-charcoal-500">{d.common.subtotal}</dt>
              <dd className="price-num font-semibold">{formatEGP(subtotal, locale)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-lime-700">
                <dt>{d.common.discount}</dt>
                <dd className="price-num font-semibold">−{formatEGP(discount, locale)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-charcoal-500">{d.common.shipping}</dt>
              <dd className="text-xs text-charcoal-500">{d.checkout.selectGovernorateFirst}</dd>
            </div>
            <div className="border-t border-charcoal-100 pt-3">
              <div className="flex justify-between text-base">
                <dt className="font-bold">{d.common.total}</dt>
                <dd className="price-num font-bold" data-testid="cart-total">{formatEGP(afterDiscount, locale)}</dd>
              </div>
            </div>
          </dl>

          {remainingForFree != null && (
            <p className="mt-3 rounded-lg bg-sand-100 px-3.5 py-2.5 text-xs font-medium text-sand-700">
              {d.cart.freeShippingHint.replace("{amount}", String(Math.round(remainingForFree)))}
            </p>
          )}

          <Link href={`/${locale}/checkout`} className="btn-primary mt-6 w-full" data-testid="checkout-button">
            <ShoppingBag className="size-4" />
            {d.cart.checkout}
          </Link>
        </div>
      </aside>
    </div>
  );
}
