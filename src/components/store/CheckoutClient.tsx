"use client";
/**
 * Checkout: contact + address + shipping estimate + payment method.
 * Everything is validated server-side; the displayed totals are a
 * preview — place_order() recomputes them authoritatively.
 */
import { useActionState, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Banknote, CreditCard, Loader2, Lock, ShoppingBag } from "lucide-react";
import { placeOrderAction } from "@/app/actions/checkout";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import { formatEGP } from "@/lib/format";
import { GOVERNORATES } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { CheckoutInput } from "@/lib/validators";

interface Rate { governorate: string; fee: number; free_threshold: number | null; cod_fee: number; est_days_min: number; est_days_max: number; is_enabled: boolean }

interface Props {
  d: Dictionary;
  items: {
    item_id: string; slug: string; name_en: string; name_ar: string;
    color_en: string | null; color_ar: string | null; size_en: string | null; size_ar: string | null;
    image_path: string | null; unit_price: number; quantity: number;
  }[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  rates: Rate[];
  settings: { cod_enabled: boolean; card_enabled: boolean; default_free_threshold: number | null; cod_fee: number };
  prefill: { fullName: string; email: string; phone: string } | null;
  cardConfigured: boolean;
}

type Result = { ok: boolean; fieldErrors?: Record<string, string>; reason?: string; redirectUrl?: string; orderNumber?: string };

export function CheckoutClient({ d, items, subtotal, discount, couponCode, rates, settings, prefill, cardConfigured }: Props) {
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState<Result, FormData>(placeOrderAction, { ok: false });
  const [governorate, setGovernorate] = useState("");
  const [payment, setPayment] = useState<"cod" | "card">("cod");
  const [agree, setAgree] = useState(false);

  const rate = useMemo(() => rates.find((r) => r.governorate === governorate) ?? null, [governorate, rates]);

  const codAllowed = settings.cod_enabled && (rate ? rate.is_enabled : true);
  const cardAllowed = settings.card_enabled;

  useEffect(() => {
    if (payment === "cod" && !codAllowed && cardAllowed) setPayment("card");
  }, [codAllowed, cardAllowed, payment]);

  const freeThreshold = rate?.free_threshold ?? settings.default_free_threshold;
  const afterDiscount = subtotal - discount;
  const shipping = rate
    ? (afterDiscount >= (freeThreshold ?? Infinity) ? 0 : rate.fee)
    : 0;
  const codFee = payment === "cod" && rate && rate.is_enabled ? (rate.cod_fee > 0 ? rate.cod_fee : settings.cod_fee) : 0;
  const grandTotal = Math.max(afterDiscount + shipping + codFee, 0);

  const fe = state.fieldErrors ?? {};
  const feMsg = (key: string): string | undefined => {
    const k = fe[key];
    if (!k) return undefined;
    const v = d.validation as unknown as Record<string, string>;
    return v[k] ?? v.required;
  };

  useEffect(() => {
    if (state.ok && state.redirectUrl) {
      window.location.href = state.redirectUrl;
      return;
    }
    if (state.ok && state.orderNumber) {
      router.push(`/${locale}/order-confirmation/${state.orderNumber}`);
      return;
    }
    if (!state.ok && state.reason) {
      const map: Record<string, string> = {
        rateLimited: d.auth.errors.rateLimited,
        cartEmpty: d.cart.empty,
        governorateUnknown: d.checkout.governoratePlaceholder,
        governorateDisabled: d.checkout.governorateDisabled,
        outOfStock: d.cart.unavailableWarning,
        couponInvalid: d.cart.couponInvalid,
        couponExpired: d.cart.couponExpired,
        couponUsageLimit: d.cart.couponUsageLimit,
        couponMinOrder: d.cart.couponMinOrder.replace("{amount}", ""),
        validation: d.validation.required ?? "",
      };
      if (state.reason !== "validation") toast(map[state.reason] ?? d.common.error, "error");
      if (state.reason === "outOfStock" || state.reason === "cartEmpty") router.push(`/${locale}/cart`);
      router.refresh();
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = (o: { name_en: string; name_ar: string }) => (locale === "ar" ? o.name_ar : o.name_en);

  return (
    <form action={action} className="grid gap-10 lg:grid-cols-[1fr_400px]" data-testid="checkout-form">
      {/* Left: fields */}
      <div className="space-y-8">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="couponCode" value={couponCode ?? ""} />
        <input type="hidden" name="paymentMethod" value={payment} />

        {/* Contact */}
        <section className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-charcoal-900 text-xs font-bold text-ivory">1</span>
            {d.checkout.contactInfo}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">{d.checkout.fullName}</label>
              <input name="fullName" required minLength={3} defaultValue={prefill?.fullName ?? ""} className={`input ${fe.fullName ? "input-error" : ""}`} autoComplete="name" data-testid="field-fullName" />
              {feMsg("fullName") && <p className="field-error">{feMsg("fullName")}</p>}
            </div>
            <div>
              <label className="label">{d.checkout.email}</label>
              <input name="email" type="email" required defaultValue={prefill?.email ?? ""} className={`input ${fe.email ? "input-error" : ""}`} autoComplete="email" dir="ltr" data-testid="field-email" />
              <p className="mt-1 text-[11px] text-charcoal-400">{d.checkout.emailHint}</p>
              {feMsg("email") && <p className="field-error">{feMsg("email")}</p>}
            </div>
            <div>
              <label className="label">{d.checkout.phone}</label>
              <input name="phone" type="tel" required placeholder="01012345678" defaultValue={prefill?.phone ?? ""} className={`input ${fe.phone ? "input-error" : ""}`} autoComplete="tel" dir="ltr" data-testid="field-phone" />
              <p className="mt-1 text-[11px] text-charcoal-400">{d.checkout.phoneHint}</p>
              {feMsg("phone") && <p className="field-error">{feMsg("phone")}</p>}
            </div>
          </div>
          {!prefill && (
            <p className="mt-4 text-xs text-charcoal-500">
              {d.checkout.guestCheckout}{" "}
              <Link href={`/${locale}/login?next=/${locale}/checkout`} className="font-semibold text-brand-600">{d.checkout.loginHint}</Link>
            </p>
          )}
        </section>

        {/* Address */}
        <section className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-charcoal-900 text-xs font-bold text-ivory">2</span>
            {d.checkout.shippingAddress}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">{d.checkout.governorate}</label>
              <select
                name="governorate" required value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className={`input ${fe.governorate ? "input-error" : ""}`}
                data-testid="field-governorate"
              >
                <option value="">{d.checkout.governoratePlaceholder}</option>
                {GOVERNORATES.map((g) => {
                  const r = rates.find((x) => x.governorate === g.id);
                  return (
                    <option key={g.id} value={g.id} disabled={r ? !r.is_enabled : false}>
                      {g[locale === "ar" ? "ar" : "en"]}{r && !r.is_enabled ? " — " + (locale === "ar" ? "غير متاح" : "unavailable") : ""}
                    </option>
                  );
                })}
              </select>
              {feMsg("governorate") && <p className="field-error">{feMsg("governorate")}</p>}
            </div>
            <div>
              <label className="label">{d.checkout.city}</label>
              <input name="city" required minLength={2} className={`input ${fe.city ? "input-error" : ""}`} placeholder={d.checkout.cityPlaceholder} autoComplete="address-level2" data-testid="field-city" />
              {feMsg("city") && <p className="field-error">{feMsg("city")}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label">{d.checkout.address}</label>
              <textarea name="addressLine" required minLength={10} rows={2} className={`input !h-auto py-2.5 ${fe.addressLine ? "input-error" : ""}`} placeholder={d.checkout.addressPlaceholder} autoComplete="street-address" data-testid="field-address" />
              {feMsg("addressLine") && <p className="field-error">{feMsg("addressLine")}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="label">{d.checkout.notes}</label>
              <textarea name="notes" rows={2} className="input !h-auto py-2.5" placeholder={d.checkout.notesPlaceholder} />
            </div>
          </div>

          {/* Shipping estimate */}
          {rate && (
            <div className="mt-5 rounded-xl bg-sand-100 p-4 text-sm" data-testid="shipping-estimate">
              {rate.is_enabled ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-charcoal-800">{d.checkout.courier}</span>
                  <span className="text-charcoal-600">
                    {d.checkout.deliveryEstimate.replace("{min}", String(rate.est_days_min)).replace("{max}", String(rate.est_days_max))}
                  </span>
                  <span className="price-num font-bold text-charcoal-900">
                    {shipping === 0 ? d.common.free : formatEGP(rate.fee, locale)}
                  </span>
                </div>
              ) : (
                <p className="font-medium text-coral-600">{d.checkout.governorateDisabled}</p>
              )}
            </div>
          )}
        </section>

        {/* Payment */}
        <section className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <span className="grid size-7 place-items-center rounded-full bg-charcoal-900 text-xs font-bold text-ivory">3</span>
            {d.checkout.paymentMethod}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {settings.cod_enabled && (
              <button
                type="button" onClick={() => setPayment("cod")} disabled={!codAllowed}
                className={`flex items-start gap-3 rounded-xl border-2 p-4 text-start transition-all ${
                  payment === "cod" ? "border-brand-600 bg-brand-50" : "border-charcoal-200 bg-white hover:border-charcoal-300"
                } ${!codAllowed ? "opacity-40" : ""}`}
                data-testid="payment-cod"
              >
                <Banknote className="mt-0.5 size-5 text-brand-600" />
                <span>
                  <span className="block text-sm font-bold text-charcoal-900">{d.checkout.cod}</span>
                  <span className="mt-0.5 block text-xs text-charcoal-500">{d.checkout.codHint}</span>
                  {payment === "cod" && rate && codFee > 0 && (
                    <span className="mt-1 block text-[11px] font-semibold text-charcoal-700">
                      {d.checkout.codFeeNote.replace("{amount}", formatEGP(codFee, locale))}
                    </span>
                  )}
                </span>
              </button>
            )}
            <button
              type="button" onClick={() => setPayment("card")} disabled={!cardAllowed}
              className={`flex items-start gap-3 rounded-xl border-2 p-4 text-start transition-all ${
                payment === "card" ? "border-brand-600 bg-brand-50" : "border-charcoal-200 bg-white hover:border-charcoal-300"
              } ${!cardAllowed ? "opacity-40" : ""}`}
              data-testid="payment-card"
            >
              <CreditCard className="mt-0.5 size-5 text-brand-600" />
              <span>
                <span className="block text-sm font-bold text-charcoal-900">{d.checkout.card}</span>
                <span className="mt-0.5 block text-xs text-charcoal-500">
                  {cardAllowed ? (cardConfigured ? d.checkout.cardHint : d.checkout.cardUnavailable) : d.checkout.cardUnavailable}
                </span>
                {payment === "card" && <span className="mt-1 block text-[11px] font-semibold text-brand-600">{d.checkout.paymobRedirect}</span>}
              </span>
            </button>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-sm text-charcoal-700">
            <input type="checkbox" name="agree" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-4 accent-brand-600" data-testid="agree" />
            <span>
              {d.checkout.agreeTerms}{" "}
              <Link href={`/${locale}/pages/terms`} className="font-semibold text-brand-600 hover:underline">{d.checkout.terms}</Link>
              {d.checkout.andThe}{" "}
              <Link href={`/${locale}/pages/privacy`} className="font-semibold text-brand-600 hover:underline">{d.checkout.privacy}</Link>
            </span>
          </label>
          {fe.agree && <p className="field-error">{d.checkout.mustAgree}</p>}
        </section>
      </div>

      {/* Right: summary */}
      <aside className="h-fit lg:sticky lg:top-24" data-testid="checkout-summary">
        <div className="card p-6">
          <h2 className="mb-4 text-lg font-bold">{d.checkout.orderSummary}</h2>
          <ul className="mb-5 max-h-64 space-y-3 overflow-y-auto pe-1">
            {items.map((i) => (
              <li key={i.item_id} className="flex items-center gap-3">
                <Link href={`/${locale}/product/${i.slug}`} className="relative h-14 w-12 shrink-0 overflow-hidden rounded-md bg-sand-100">
                  {i.image_path && <Image src={storageUrl(i.image_path) ?? ""} alt="" fill sizes="48px" className="object-cover" />}
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-charcoal-900">{name(i)}</p>
                  <p className="text-[11px] text-charcoal-500">
                    {[
                      locale === "ar" ? i.color_ar : i.color_en,
                      locale === "ar" ? i.size_ar : i.size_en,
                    ].filter(Boolean).join(" · ")} × {i.quantity}
                  </p>
                </div>
                <span className="price-num text-xs font-bold">{formatEGP(i.unit_price * i.quantity, locale)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2.5 border-t border-charcoal-100 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-charcoal-500">{d.common.subtotal}</dt>
              <dd className="price-num font-semibold">{formatEGP(subtotal, locale)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-lime-700">
                <dt>{d.common.discount} {couponCode && `(${couponCode})`}</dt>
                <dd className="price-num font-semibold">−{formatEGP(discount, locale)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-charcoal-500">{d.common.shipping}</dt>
              <dd className="price-num font-semibold" data-testid="shipping-fee">
                {!rate ? "—" : shipping === 0 ? d.common.free : formatEGP(shipping, locale)}
              </dd>
            </div>
            {codFee > 0 && (
              <div className="flex justify-between text-charcoal-500">
                <dt>{d.checkout.cod}</dt>
                <dd className="price-num">{formatEGP(codFee, locale)}</dd>
              </div>
            )}
            <div className="border-t border-charcoal-100 pt-3">
              <div className="flex justify-between text-base">
                <dt className="font-bold">{d.common.total}</dt>
                <dd className="price-num font-bold" data-testid="grand-total">{formatEGP(grandTotal, locale)}</dd>
              </div>
            </div>
          </dl>

          {(state.reason === "validation" || Object.keys(fe).length > 0) && !state.ok && (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-coral-50 p-3 text-xs font-medium text-coral-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {d.checkout.mustAgree}
            </div>
          )}

          <button
            type="submit" disabled={pending || !items.length || !agree}
            className="btn-primary mt-5 w-full" data-testid="place-order"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {pending ? d.checkout.placing : d.checkout.placeOrder}
          </button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-charcoal-400">
            <ShoppingBag className="size-3" />
            {d.checkout.codHint}
          </p>
        </div>
      </aside>
    </form>
  );
}
