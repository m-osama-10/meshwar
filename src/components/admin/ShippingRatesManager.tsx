"use client";
/** Editable shipping rates table (per-governorate). */
import { useState, useTransition } from "react";
import { Loader2, Save } from "lucide-react";
import { saveShippingRateAction } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { GOVERNORATES } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface Rate {
  governorate: string; fee: number; free_threshold: number | null;
  cod_fee: number; est_days_min: number; est_days_max: number; is_enabled: boolean;
}

export function ShippingRatesManager({ d, rates, defaultFreeThreshold }: {
  d: Dictionary; locale: string; defaultFreeThreshold: number; codFee: number; rates: Rate[];
}) {
  const locale = useLocale();
  const [rows, setRows] = useState(rates);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();

  function update(gov: string, patch: Partial<Rate>) {
    setRows((rs) => rs.map((r) => (r.governorate === gov ? { ...r, ...patch } : r)));
    setDirty((s) => new Set(s).add(gov));
  }

  function saveRow(gov: string) {
    const row = rows.find((r) => r.governorate === gov)!;
    start(async () => {
      const res = await saveShippingRateAction(gov, {
        fee: Number(row.fee),
        free_threshold: row.free_threshold,
        cod_fee: Number(row.cod_fee),
        est_days_min: Number(row.est_days_min),
        est_days_max: Number(row.est_days_max),
        is_enabled: row.is_enabled,
      });
      if (!res.ok) { toast(d.common.error, "error"); return; }
      setDirty((s) => { const n = new Set(s); n.delete(gov); return n; });
      toast(d.account.saved, "success");
    });
  }

  const name = (id: string) => {
    const g = GOVERNORATES.find((g) => g.id === id);
    return g ? g[locale === "ar" ? "ar" : "en"] : id;
  };

  return (
    <div className="card overflow-x-auto" data-testid="shipping-table">
      <table className="w-full min-w-[860px]">
        <thead>
          <tr className="border-b border-charcoal-100">
            <th className="table-th">{d.checkout.governorate}</th>
            <th className="table-th">{d.common.shipping}</th>
            <th className="table-th">{locale === "ar" ? "شحن مجاني من" : "Free above"}</th>
            <th className="table-th">COD</th>
            <th className="table-th">{locale === "ar" ? "أيام التوصيل" : "Delivery days"}</th>
            <th className="table-th">{d.admin.orders.filterStatus}</th>
            <th className="table-th"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.governorate} className="border-b border-charcoal-50 last:border-0">
              <td className="table-td font-semibold">{name(r.governorate)}</td>
              <td className="table-td">
                <input type="number" min={0} value={r.fee} onChange={(e) => update(r.governorate, { fee: Number(e.target.value) || 0 })} className="w-20 rounded-md border border-charcoal-200 px-2 py-1.5 text-center text-xs price-num" />
              </td>
              <td className="table-td">
                <input type="number" min={0} value={r.free_threshold ?? ""} placeholder={String(defaultFreeThreshold)} onChange={(e) => update(r.governorate, { free_threshold: e.target.value ? Number(e.target.value) : null })} className="w-24 rounded-md border border-charcoal-200 px-2 py-1.5 text-center text-xs price-num" />
              </td>
              <td className="table-td">
                <input type="number" min={0} value={r.cod_fee} onChange={(e) => update(r.governorate, { cod_fee: Number(e.target.value) || 0 })} className="w-20 rounded-md border border-charcoal-200 px-2 py-1.5 text-center text-xs price-num" />
              </td>
              <td className="table-td">
                <div className="flex items-center gap-1">
                  <input type="number" min={1} value={r.est_days_min} onChange={(e) => update(r.governorate, { est_days_min: Number(e.target.value) || 1 })} className="w-14 rounded-md border border-charcoal-200 px-1.5 py-1.5 text-center text-xs price-num" />
                  <span className="text-charcoal-400">–</span>
                  <input type="number" min={1} value={r.est_days_max} onChange={(e) => update(r.governorate, { est_days_max: Number(e.target.value) || 1 })} className="w-14 rounded-md border border-charcoal-200 px-1.5 py-1.5 text-center text-xs price-num" />
                </div>
              </td>
              <td className="table-td">
                <button
                  onClick={() => update(r.governorate, { is_enabled: !r.is_enabled })}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors ${r.is_enabled ? "bg-lime-100 text-lime-700" : "bg-charcoal-100 text-charcoal-400"}`}
                >
                  {r.is_enabled ? (locale === "ar" ? "متاح" : "Enabled") : (locale === "ar" ? "موقوف" : "Disabled")}
                </button>
              </td>
              <td className="table-td text-end">
                {dirty.has(r.governorate) && (
                  <button onClick={() => saveRow(r.governorate)} disabled={pending} className="btn-dark !p-2">
                    {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
