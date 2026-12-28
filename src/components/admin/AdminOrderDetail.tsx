"use client";
/**
 * Admin order detail: status timeline + status updater, tracking number,
 * manual payment confirmation, printable invoice.
 */
import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Banknote, CheckCircle2, Loader2, MapPin, Phone, Printer, Truck } from "lucide-react";
import { updateOrderStatusAction, setTrackingNumberAction, markOrderPaidManualAction, setOrderPaymentStatusAction } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { storageUrl } from "@/lib/storage-url";
import { cx, formatDateTime, formatEGP, governorateLabel } from "@/components/admin/order-utils";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface OrderView {
  id: string; order_number: string; customer_name: string; email: string; phone: string;
  governorate: string; city: string; address_line: string; notes: string | null;
  subtotal: number; discount_total: number; shipping_fee: number; cod_fee: number; grand_total: number;
  payment_method: string; payment_status: string; status: string; tracking_number: string | null;
  placed_at: string;
  items: { id: string; slug?: string; product_name_en: string; product_name_ar: string; sku: string;
    color_en: string | null; color_ar: string | null; size_en: string | null; size_ar: string | null;
    image_path: string | null; quantity: number; unit_price: number; line_total: number }[];
  events: { type: string; message: string | null; created_at: string }[];
}

const STATUS_ORDER = ["pending", "confirmed", "processing", "shipped", "delivered"] as const;
const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "refunded"] as const;

export function AdminOrderDetail({ d, locale: _l, order }: { d: Dictionary; locale: string; order: OrderView }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tracking, setTracking] = useState(order.tracking_number ?? "");
  const [selectedStatus, setSelectedStatus] = useState(order.status);

  const statusLabel = (s: string) => d.orders.statusFlow[s as keyof typeof d.orders.statusFlow] ?? s;
  const name = (i: { product_name_en: string; product_name_ar: string }) => (locale === "ar" ? i.product_name_ar : i.product_name_en);

  function changeStatus(status: string) {
    if ((status === "cancelled" || status === "returned") &&
      !window.confirm(d.admin.orders.cancelConfirm)) return;
    start(async () => {
      try {
        const res = await updateOrderStatusAction(order.id, status);
        if (!res.ok) { toast(d.common.error, "error"); return; }
        toast(d.admin.orders.statusUpdated, "success");
        setSelectedStatus(status);
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function saveTracking() {
    start(async () => {
      try {
        const res = await setTrackingNumberAction(order.id, tracking);
        if (res.ok) { toast(d.account.saved, "success"); router.refresh(); }
        else toast(d.common.error, "error");
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function confirmCod() {
    start(async () => {
      try {
        const res = await markOrderPaidManualAction(order.id);
        if (res.ok) { toast(d.confirmation.paidTitle, "success"); router.refresh(); }
        else toast(d.common.error, "error");
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function changePaymentStatus(next: string) {
    // Reverting a paid order needs an explicit confirmation.
    if (order.payment_status === "paid" && next !== "paid" &&
      !window.confirm(locale === "ar" ? "تغيير حالة الدفع من «مدفوع»؟" : "Change payment status away from Paid?")) return;
    start(async () => {
      try {
        const res = await setOrderPaymentStatusAction(order.id, next);
        if (!res.ok) { toast(d.common.error, "error"); return; }
        toast(d.account.saved, "success");
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  const paymentLabel = (s: string) =>
    d.orders.paymentStatusFlow[s as keyof typeof d.orders.paymentStatusFlow] ?? s;

  const stageIdx = STATUS_ORDER.indexOf(order.status as typeof STATUS_ORDER[number]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10" data-testid="admin-order-detail">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href={`/${locale}/admin/orders`} className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-500 hover:text-charcoal-800">
            <ArrowLeft className="size-3.5 rtl:rotate-180" />
            {d.admin.orders.title}
          </Link>
          <h1 className="font-mono text-xl font-bold text-charcoal-900 sm:text-2xl">{order.order_number}</h1>
          <p className="mt-1 text-xs text-charcoal-500">{formatDateTime(order.placed_at, locale)}</p>
        </div>
        <button onClick={() => window.print()} className="btn-outline !py-2.5 text-sm no-print" data-testid="print-invoice">
          <Printer className="size-4" />
          {d.admin.orders.printInvoice}
        </button>
      </div>

      {/* Invoice (print area) */}
      <div className="print-area card p-6 sm:p-8" data-testid="invoice">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-charcoal-100 pb-6">
          <div>
            <p className="text-lg font-bold text-charcoal-900">مشوار | MESHWAR</p>
            <p className="text-xs text-charcoal-500">{d.admin.orders.invoiceFrom} — Cairo, Egypt · hello@meshwar.eg</p>
          </div>
          <div className="text-end">
            <p className="text-sm font-bold uppercase tracking-wide">{d.admin.orders.invoiceTitle}</p>
            <p className="font-mono text-sm font-bold">{order.order_number}</p>
            <p className="text-xs text-charcoal-500">{formatDateTime(order.placed_at, locale)}</p>
          </div>
        </div>

        <div className="grid gap-6 border-b border-charcoal-100 py-6 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.admin.orders.invoiceTo}</p>
            <p className="text-sm font-bold text-charcoal-900">{order.customer_name}</p>
            <p className="mt-1 text-sm text-charcoal-600" dir="ltr">{order.phone} · {order.email}</p>
            <p className="mt-1 text-sm leading-relaxed text-charcoal-600">
              {order.address_line}<br />{order.city}، {governorateLabel(order.governorate, locale)}
            </p>
            {order.notes && <p className="mt-2 rounded-lg bg-sand-100 p-2.5 text-xs text-charcoal-600">{order.notes}</p>}
          </div>
          <div className="sm:text-end">
            <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.orders.paymentMethod}</p>
            <p className="text-sm font-semibold">{order.payment_method === "cod" ? d.orders.cod : d.orders.card}</p>
            <p className="mt-2 text-sm">
              <span className={order.payment_status === "paid" ? "badge-lime" : order.payment_status === "failed" ? "badge-coral" : "badge-sand"}>
                {d.orders.paymentStatusFlow[order.payment_status as keyof typeof d.orders.paymentStatusFlow] ?? order.payment_status}
              </span>
            </p>
            {order.tracking_number && (
              <p className="mt-2 font-mono text-xs text-charcoal-500">{d.orders.trackingNumber}: {order.tracking_number}</p>
            )}
          </div>
        </div>

        {/* Items */}
        <table className="mt-6 w-full">
          <thead>
            <tr className="border-b border-charcoal-200">
              <th className="table-th">{d.orders.items}</th>
              <th className="table-th">{d.common.quantity}</th>
              <th className="table-th">{d.common.price}</th>
              <th className="table-th text-end">{d.common.total}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id} className="border-b border-charcoal-50">
                <td className="table-td">
                  <div className="flex items-center gap-3">
                    <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-sand-100">
                      {i.image_path && <Image src={storageUrl(i.image_path) ?? ""} alt="" fill sizes="40px" className="object-cover" />}
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{name(i)}</p>
                      <p className="text-[11px] text-charcoal-400">
                        {[
                          locale === "ar" ? i.color_ar : i.color_en,
                          locale === "ar" ? i.size_ar : i.size_en,
                        ].filter(Boolean).join(" · ")} — <span className="font-mono">{i.sku}</span>
                      </p>
                    </div>
                  </div>
                </td>
                <td className="table-td price-num">{i.quantity}</td>
                <td className="table-td price-num">{formatEGP(i.unit_price, locale)}</td>
                <td className="table-td price-num font-semibold">{formatEGP(i.line_total, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 ms-auto max-w-64 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-charcoal-500">{d.common.subtotal}</span><span className="price-num">{formatEGP(order.subtotal, locale)}</span></div>
          {order.discount_total > 0 && <div className="flex justify-between text-lime-700"><span>{d.common.discount}</span><span className="price-num">−{formatEGP(order.discount_total, locale)}</span></div>}
          <div className="flex justify-between"><span className="text-charcoal-500">{d.common.shipping}</span><span className="price-num">{formatEGP(order.shipping_fee, locale)}</span></div>
          {order.cod_fee > 0 && <div className="flex justify-between"><span className="text-charcoal-500">{d.checkout.cod}</span><span className="price-num">{formatEGP(order.cod_fee, locale)}</span></div>}
          <div className="flex justify-between border-t border-charcoal-200 pt-2 text-base font-bold"><span>{d.common.total}</span><span className="price-num">{formatEGP(order.grand_total, locale)}</span></div>
        </div>

        <p className="mt-8 text-center text-xs text-charcoal-400">{d.admin.orders.thankYou}</p>
      </div>

      {/* Controls (hidden on print) */}
      <div className="no-print grid gap-4 lg:grid-cols-2">
        {/* Status updater */}
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-bold">{d.admin.orders.updateStatus}</h2>

          {/* Timeline */}
          <div className="mb-5 flex items-center" data-testid="order-timeline">
            {STATUS_ORDER.map((s, i) => (
              <div key={s} className="flex flex-1 items-center last:flex-none">
                <div className={cx("grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                  stageIdx >= i ? "bg-brand-600 text-white" : "bg-charcoal-100 text-charcoal-400")}>
                  {stageIdx >= i ? <CheckCircle2 className="size-4" /> : i + 1}
                </div>
                <p className="ms-1.5 hidden text-[10px] font-semibold text-charcoal-500 sm:block">{statusLabel(s)}</p>
                {i < STATUS_ORDER.length - 1 && <div className={cx("mx-2 h-0.5 flex-1", stageIdx > i ? "bg-brand-600" : "bg-charcoal-200")} />}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {STATUS_ORDER.map((s) => (
              <button
                key={s}
                onClick={() => changeStatus(s)}
                disabled={pending || s === order.status}
                className={cx("rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                  s === selectedStatus ? "border-charcoal-900 bg-charcoal-900 text-ivory" : "border-charcoal-200 bg-white text-charcoal-700 hover:border-charcoal-400")}
              >
                {pending && s === selectedStatus ? <Loader2 className="size-3.5 animate-spin" /> : statusLabel(s)}
              </button>
            ))}
            {order.status !== "cancelled" && (
              <button onClick={() => changeStatus("cancelled")} disabled={pending} className="rounded-full border border-coral-300 bg-white px-3.5 py-2 text-xs font-semibold text-coral-600 hover:bg-coral-50">
                {statusLabel("cancelled")}
              </button>
            )}
            {order.status !== "returned" && order.status !== "cancelled" && (
              <button onClick={() => changeStatus("returned")} disabled={pending} className="rounded-full border border-charcoal-200 bg-white px-3.5 py-2 text-xs font-semibold text-charcoal-600 hover:bg-charcoal-50">
                {statusLabel("returned")}
              </button>
            )}
          </div>

          {/* COD confirmation */}
          {order.payment_method === "cod" && order.payment_status !== "paid" && order.payment_status !== "refunded" && (
            <button onClick={confirmCod} disabled={pending} className="btn-primary mt-4 !py-2.5 text-sm">
              <Banknote className="size-4" />
              {d.confirmation.paidTitle}
            </button>
          )}
          {order.payment_method === "card" && order.payment_status !== "paid" && (
            <button onClick={confirmCod} disabled={pending} className="btn-dark mt-4 !py-2.5 text-sm">
              <CheckCircle2 className="size-4" />
              {locale === "ar" ? "تأكيد الدفع يدوياً (تحويل/متابعة)" : "Confirm payment manually"}
            </button>
          )}

          {/* Payment status override — also fixes an accidental "mark paid" */}
          <div className="mt-4 flex items-center gap-2.5" data-testid="payment-status-override">
            <span className="text-xs font-semibold text-charcoal-500">{locale === "ar" ? "حالة الدفع:" : "Payment status:"}</span>
            <div className="relative">
              {pending && <Loader2 className="pointer-events-none absolute top-1/2 size-3.5 -translate-y-1/2 animate-spin text-charcoal-400 ltr:left-2 rtl:right-2" />}
              <select
                value={order.payment_status}
                disabled={pending}
                onChange={(e) => e.target.value !== order.payment_status && changePaymentStatus(e.target.value)}
                className="cursor-pointer rounded-md border border-charcoal-200 bg-white py-1.5 text-xs font-semibold text-charcoal-700 ps-6 pe-6 hover:border-charcoal-400"
                data-testid="payment-status-select"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{paymentLabel(s)}</option>
                ))}
              </select>
            </div>
            {order.payment_status === "paid" && (
              <span className="text-[11px] text-charcoal-400">
                {locale === "ar" ? "(اختار «غير مدفوع» للتراجع عن تأكيد الدفع بالخطأ)" : "(pick Unpaid to undo an accidental payment)"}
              </span>
            )}
          </div>
        </div>

        {/* Tracking + customer */}
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Truck className="size-4 text-brand-600" />{d.admin.orders.trackingNumber}</h2>
            <div className="flex gap-2">
              <input
                value={tracking} onChange={(e) => setTracking(e.target.value)}
                placeholder={d.admin.orders.trackingPlaceholder}
                className="input !h-10 flex-1 font-mono" dir="ltr"
              />
              <button onClick={saveTracking} disabled={pending} className="btn-dark !py-2 text-xs">{d.common.save}</button>
            </div>
          </div>
          <div className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Phone className="size-4 text-brand-600" />{d.admin.orders.customer}</h2>
            <p className="text-sm font-semibold">{order.customer_name}</p>
            <p className="mt-0.5 text-xs text-charcoal-500" dir="ltr">{order.phone} · {order.email}</p>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-charcoal-600">
              <MapPin className="mt-0.5 size-3.5 shrink-0" />
              {order.address_line}، {order.city}، {governorateLabel(order.governorate, locale)}
            </p>
          </div>
          {order.events.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 text-sm font-bold">{d.orders.timeline}</h2>
              <ol className="space-y-2.5">
                {order.events.map((e, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs">
                    <span className="mt-1 size-1.5 shrink-0 rounded-full bg-brand-500" />
                    <div>
                      <p className="font-semibold text-charcoal-700">{e.message ?? e.type}</p>
                      <p className="text-charcoal-400">{formatDateTime(e.created_at, locale)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
