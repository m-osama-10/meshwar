import Link from "next/link";
import Image from "next/image";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Clock, Package, Truck } from "lucide-react";
import { getOrderByNumber } from "@/lib/orders";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";
import { formatDate, formatEGP } from "@/lib/format";
import { storageUrl } from "@/lib/storage-url";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.confirmation.title, robots: { index: false } };
}

export default async function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ locale: string; number: string }>;
}) {
  const { locale: raw, number } = await params;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const order = await getOrderByNumber(number);
  if (!order) notFound();

  const paid = order.payment_status === "paid";
  const statusKey = order.status as keyof typeof d.orders.statusFlow;

  return (
    <div className="container-meshwar max-w-3xl py-12 sm:py-16">
      {/* Hero */}
      <div className="text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-lime-100">
          <CheckCircle2 className="size-8 text-lime-700" data-testid="order-success" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-charcoal-900 sm:text-3xl">{d.confirmation.title}</h1>
        <p className="mt-2 text-sm text-charcoal-500">{d.confirmation.subtitle}</p>
        <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl border border-charcoal-100 bg-white px-6 py-4">
          <span className="text-sm text-charcoal-500">
            {d.confirmation.orderNumber}:{" "}
            <strong className="price-num font-bold text-charcoal-900" data-testid="order-number">{order.order_number}</strong>
          </span>
          <span className="text-sm text-charcoal-500">
            {d.orders.placedOn}: <strong className="font-semibold text-charcoal-800">{formatDate(order.placed_at, locale)}</strong>
          </span>
          <span className="badge-lime">{d.orders.statusFlow[statusKey] ?? order.status}</span>
        </div>
        <p className="mt-3 text-xs text-charcoal-500">{d.confirmation.emailSent.replace("{email}", order.email)}</p>
      </div>

      {/* Payment notice */}
      <div className={`mt-8 rounded-xl p-5 text-sm ${paid ? "bg-lime-50 text-lime-800" : order.payment_method === "card" ? "bg-sand-100 text-sand-700" : "bg-brand-50 text-brand-700"}`}>
        {paid ? (
          <p className="font-semibold">✓ {d.confirmation.paidTitle}</p>
        ) : order.payment_method === "cod" ? (
          <p className="font-semibold">{d.confirmation.codNote.replace("{amount}", formatEGP(order.grand_total, locale))}</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-2 font-semibold"><Clock className="size-4" />{d.confirmation.pendingTitle}</p>
            <Link href={`/${locale}/order-confirmation/${order.order_number}?retry=1`} className="btn-primary !py-2 text-xs">
              {d.confirmation.payNow}
            </Link>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="card mt-8 p-6">
        <h2 className="mb-4 text-lg font-bold">{d.orders.items}</h2>
        <ul className="space-y-4">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-4">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-md bg-sand-100">
                {i.image_path && <Image src={storageUrl(i.image_path) ?? ""} alt="" fill sizes="56px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-charcoal-900">{locale === "ar" ? i.product_name_ar : i.product_name_en}</p>
                <p className="text-xs text-charcoal-500">
                  {[
                    locale === "ar" ? i.color_ar : i.color_en,
                    locale === "ar" ? i.size_ar : i.size_en,
                  ].filter(Boolean).join(" · ")} × {i.quantity}
                </p>
              </div>
              <span className="price-num text-sm font-bold">{formatEGP(i.line_total, locale)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-6 space-y-2 border-t border-charcoal-100 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-charcoal-500">{d.common.subtotal}</dt><dd className="price-num">{formatEGP(order.subtotal, locale)}</dd></div>
          {order.discount_total > 0 && <div className="flex justify-between text-lime-700"><dt>{d.common.discount}</dt><dd className="price-num">−{formatEGP(order.discount_total, locale)}</dd></div>}
          <div className="flex justify-between"><dt className="text-charcoal-500">{d.common.shipping}</dt><dd className="price-num">{order.shipping_fee === 0 ? d.common.free : formatEGP(order.shipping_fee, locale)}</dd></div>
          {order.cod_fee > 0 && <div className="flex justify-between"><dt className="text-charcoal-500">{d.checkout.cod}</dt><dd className="price-num">{formatEGP(order.cod_fee, locale)}</dd></div>}
          <div className="flex justify-between border-t border-charcoal-100 pt-2 text-base font-bold">
            <dt>{d.common.total}</dt><dd className="price-num">{formatEGP(order.grand_total, locale)}</dd>
          </div>
        </dl>
      </div>

      {/* Delivery info */}
      <div className="card mt-6 p-6">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Truck className="size-5 text-brand-600" />{d.orders.deliveryTo}</h2>
        <p className="text-sm leading-relaxed text-charcoal-700">
          <strong>{order.customer_name}</strong> — {order.phone}<br />
          {order.address_line}، {order.city}، {order.governorate}
          {order.tracking_number && (
            <><br /><span className="text-xs text-charcoal-500">{d.orders.trackingNumber}: <strong className="font-mono">{order.tracking_number}</strong></span></>
          )}
        </p>
        <p className="mt-2 text-xs text-charcoal-500">
          {order.payment_method === "cod" ? d.orders.cod : d.orders.card}
        </p>
      </div>

      {/* Timeline */}
      {order.events.length > 0 && (
        <div className="card mt-6 p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold"><Package className="size-5 text-brand-600" />{d.orders.timeline}</h2>
          <ol className="space-y-3">
            {order.events.map((e, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                <div>
                  <p className="font-semibold text-charcoal-800">{e.type}</p>
                  <p className="text-xs text-charcoal-400">{formatDate(e.created_at, locale)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={`/${locale}/shop`} className="btn-primary">{d.confirmation.continue}</Link>
        <Link href={`/${locale}/order-tracking?number=${order.order_number}`} className="btn-outline">{d.confirmation.trackOrder}</Link>
      </div>
    </div>
  );
}
