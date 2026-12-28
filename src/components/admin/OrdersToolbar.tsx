"use client";
/** Orders filter toolbar (GET form, URL state). */
import { Search } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function OrdersToolbar({ d, locale, defaults }: {
  d: Dictionary; locale: string;
  defaults: { q: string; status: string; payment: string };
}) {
  return (
    <form method="get" className="card mb-5 flex flex-wrap items-end gap-3 p-4" data-testid="orders-filter">
      <div className="min-w-56 flex-1">
        <label className="label">{d.common.search}</label>
        <div className="relative">
          <Search className="absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-charcoal-400" />
          <input name="q" defaultValue={defaults.q} className="input !h-10 ps-10" placeholder={d.admin.orders.searchPlaceholder} />
        </div>
      </div>
      <div>
        <label className="label">{d.admin.orders.filterStatus}</label>
        <select name="status" defaultValue={defaults.status} className="input !h-10 w-44">
          <option value="">{d.common.all}</option>
          {Object.entries(d.orders.statusFlow).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">{d.admin.orders.filterPayment}</label>
        <select name="payment" defaultValue={defaults.payment} className="input !h-10 w-44">
          <option value="">{d.common.all}</option>
          {Object.entries(d.orders.paymentStatusFlow).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>
      <button className="btn-dark !py-2.5 text-sm">{d.common.apply}</button>
      <input type="hidden" name="locale" value={locale} />
    </form>
  );
}
