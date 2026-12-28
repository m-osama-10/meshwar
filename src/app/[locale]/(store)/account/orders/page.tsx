import Link from "next/link";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getUserOrders } from "@/lib/orders";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatDate, formatEGP } from "@/lib/format";
import { EmptyState } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.account.orders, robots: { index: false } };
}

const STATUS_STYLES: Record<string, string> = {
  pending: "badge-sand",
  confirmed: "badge-brand",
  processing: "badge-brand",
  shipped: "badge-brand",
  delivered: "badge-lime",
  cancelled: "badge-neutral",
  returned: "badge-neutral",
};

export default async function AccountOrdersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/${locale}/account/orders`);

  const orders = await getUserOrders(session.id);

  if (!orders.length) {
    return (
      <div className="container-meshwar py-16">
        <EmptyState
          icon={<Package className="size-10" />}
          title={d.account.noOrders}
          action={<Link href={`/${locale}/shop`} className="btn-primary">{d.cart.emptyCta}</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container-meshwar max-w-4xl py-10 sm:py-14" data-testid="orders-page">
      <nav className="mb-6 text-xs text-charcoal-500">
        <Link href={`/${locale}/account`} className="hover:text-charcoal-900">{d.account.title}</Link>
        <span className="mx-2">/</span>
        <span className="font-medium text-charcoal-800">{d.account.orders}</span>
      </nav>
      <h1 className="mb-8 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.account.orders}</h1>

      <div className="space-y-4">
        {orders.map((o) => (
          <Link
            key={o.id}
            href={`/${locale}/order-confirmation/${o.order_number}`}
            className="card flex flex-wrap items-center gap-4 p-5 transition-shadow hover:shadow-md"
            data-testid="order-row"
          >
            <div className="min-w-36">
              <p className="font-mono text-sm font-bold text-charcoal-900">{o.order_number}</p>
              <p className="text-xs text-charcoal-500">{formatDate(o.placed_at, locale)}</p>
            </div>
            <span className={`${STATUS_STYLES[o.status] ?? "badge-neutral"}`}>
              {d.orders.statusFlow[o.status as keyof typeof d.orders.statusFlow] ?? o.status}
            </span>
            <span className="text-xs text-charcoal-500">
              {d.orders.paymentStatusFlow[o.payment_status as keyof typeof d.orders.paymentStatusFlow] ?? o.payment_status}
            </span>
            <span className="text-xs text-charcoal-500">
              {o.items.reduce((s, i) => s + i.quantity, 0)} {d.cart.items}
            </span>
            <span className="price-num ms-auto text-sm font-bold">{formatEGP(o.grand_total, locale)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
