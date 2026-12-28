"use client";
/**
 * Inline order-row controls for the admin orders list: change the
 * fulfilment status and confirm payment without opening the order.
 * Every mutation re-verifies admin rights server-side.
 */
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Loader2 } from "lucide-react";
import { updateOrderStatusAction, markOrderPaidManualAction, setOrderPaymentStatusAction } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "returned", "cancelled"] as const;
const PAYMENT_STATUSES = ["unpaid", "pending", "paid", "failed", "refunded"] as const;

export function OrderRowActions({
  d,
  orderId,
  status,
  paymentStatus,
  paymentMethod,
}: {
  d: Dictionary;
  orderId: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  const statusLabel = (s: string) => d.orders.statusFlow[s as keyof typeof d.orders.statusFlow] ?? s;

  function changeStatus(next: string) {
    if ((next === "cancelled" || next === "returned") && !window.confirm(d.admin.orders.cancelConfirm)) return;
    start(async () => {
      try {
        const res = await updateOrderStatusAction(orderId, next);
        if (!res.ok) { toast(res.error === "INVALID_STATUS" ? d.common.error : d.common.error, "error"); return; }
        toast(d.admin.orders.statusUpdated, "success");
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function markPaid() {
    start(async () => {
      try {
        const res = await markOrderPaidManualAction(orderId);
        if (!res.ok) { toast(d.common.error, "error"); return; }
        toast(d.confirmation.paidTitle, "success");
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function changePaymentStatus(next: string) {
    // Reverting a paid order needs an explicit confirmation.
    if (paymentStatus === "paid" && next !== "paid" &&
      !window.confirm(locale === "ar" ? "تغيير حالة الدفع من «مدفوع»؟" : "Change payment status away from Paid?")) return;
    start(async () => {
      try {
        const res = await setOrderPaymentStatusAction(orderId, next);
        if (!res.ok) { toast(d.common.error, "error"); return; }
        toast(d.account.saved, "success");
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  const canMarkPaid = paymentStatus !== "paid" && paymentStatus !== "refunded";

  return (
    <div className="flex items-center gap-2" data-testid="order-row-actions">
      <div className="relative">
        {pending && <Loader2 className="pointer-events-none absolute top-1/2 size-3.5 -translate-y-1/2 animate-spin text-charcoal-400 ltr:left-2 rtl:right-2" />}
        <select
          value={status}
          disabled={pending}
          onChange={(e) => e.target.value !== status && changeStatus(e.target.value)}
          data-testid="order-status-select"
          className={pending ? "cursor-wait rounded-md border border-charcoal-200 bg-white py-1.5 text-xs font-semibold text-charcoal-700 ps-7 pe-6" : "cursor-pointer rounded-md border border-charcoal-200 bg-white py-1.5 text-xs font-semibold text-charcoal-700 ps-6 pe-6 hover:border-charcoal-400"}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{statusLabel(s)}</option>
          ))}
        </select>
      </div>
      <select
        value={paymentStatus}
        disabled={pending}
        onChange={(e) => e.target.value !== paymentStatus && changePaymentStatus(e.target.value)}
        title={locale === "ar" ? "حالة الدفع" : "Payment status"}
        data-testid="order-payment-select"
        className="cursor-pointer rounded-md border border-charcoal-200 bg-white py-1.5 text-xs font-semibold text-charcoal-600 ps-2 pe-6 hover:border-charcoal-400"
      >
        {PAYMENT_STATUSES.map((s) => (
          <option key={s} value={s}>{d.orders.paymentStatusFlow[s]}</option>
        ))}
      </select>
      {canMarkPaid && (
        <button
          onClick={markPaid}
          disabled={pending}
          title={locale === "ar" ? "تأكيد استلام الدفع" : "Confirm payment received"}
          className="btn-ghost !rounded-md !px-2 !py-1.5 text-lime-700 hover:bg-lime-50"
          data-testid="order-mark-paid"
        >
          <Banknote className="size-4" />
          <span className="hidden text-[11px] font-semibold xl:inline">
            {locale === "ar" ? "تأكيد الدفع" : "Mark paid"}
          </span>
        </button>
      )}
    </div>
  );
}
