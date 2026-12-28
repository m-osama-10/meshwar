import Link from "next/link";
import { Search } from "lucide-react";
import { getOrderByNumber } from "@/lib/orders";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale, type Locale } from "@/lib/i18n/config";
import { formatDate, formatEGP } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.confirmation.trackOrder };
}

export default async function OrderTrackingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ number?: string; email?: string }>;
}) {
  const { locale: raw } = await params;
  const { number } = await searchParams;
  const locale: Locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);

  const order = number ? await getOrderByNumber(number.trim().toUpperCase()) : null;

  return (
    <div className="container-meshwar max-w-2xl py-12 sm:py-16">
      <div className="card p-8">
        <h1 className="text-xl font-bold text-charcoal-900">{d.confirmation.trackOrder}</h1>
        <form method="get" className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-charcoal-400" />
            <input
              name="number" defaultValue={number ?? ""}
              placeholder="TLL-260101-XXXX"
              className="input ps-10 font-mono"
              dir="ltr"
              aria-label={d.orders.number}
            />
          </div>
          <button type="submit" className="btn-primary shrink-0">{d.common.search}</button>
        </form>

        {number && !order && (
          <p className="mt-5 rounded-xl bg-coral-50 p-4 text-sm text-coral-700">
            {locale === "ar" ? "لم نجد طلباً بهذا الرقم. تأكد من الرقم وحاول مرة أخرى." : "No order found with this number. Please check and try again."}
          </p>
        )}

        {order && (
          <div className="mt-6 rounded-xl border border-charcoal-100 p-5" data-testid="tracking-result">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-bold text-charcoal-900">{order.order_number}</p>
                <p className="text-xs text-charcoal-500">{formatDate(order.placed_at, locale)}</p>
              </div>
              <span className="badge-brand">
                {d.orders.statusFlow[order.status as keyof typeof d.orders.statusFlow] ?? order.status}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-charcoal-600">
              <span>{d.orders.paymentStatus}: <strong>{d.orders.paymentStatusFlow[order.payment_status as keyof typeof d.orders.paymentStatusFlow] ?? order.payment_status}</strong></span>
              <span>{d.common.total}: <strong className="price-num">{formatEGP(order.grand_total, locale)}</strong></span>
              {order.tracking_number && <span className="font-mono text-xs">{d.orders.trackingNumber}: {order.tracking_number}</span>}
            </div>
            <Link href={`/${locale}/order-confirmation/${order.order_number}`} className="btn-outline mt-5 !py-2.5 text-sm">
              {d.account.viewDetails}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
