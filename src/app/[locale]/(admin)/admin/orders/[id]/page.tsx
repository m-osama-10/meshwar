import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { getOrderById } from "@/lib/orders";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { AdminOrderDetail } from "@/components/admin/AdminOrderDetail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.orders.title, robots: { index: false } };
}

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: raw, id } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/orders/${id}`);

  const order = await getOrderById(id);
  if (!order) notFound();

  return <AdminOrderDetail d={d} locale={locale} order={{
    id: order.id,
    order_number: order.order_number,
    customer_name: order.customer_name,
    email: order.email,
    phone: order.phone,
    governorate: order.governorate,
    city: order.city,
    address_line: order.address_line,
    notes: order.notes,
    subtotal: order.subtotal,
    discount_total: order.discount_total,
    shipping_fee: order.shipping_fee,
    cod_fee: order.cod_fee,
    grand_total: order.grand_total,
    payment_method: order.payment_method,
    payment_status: order.payment_status,
    status: order.status,
    tracking_number: order.tracking_number,
    placed_at: order.placed_at,
    items: order.items,
    events: order.events,
  }} />;
}
