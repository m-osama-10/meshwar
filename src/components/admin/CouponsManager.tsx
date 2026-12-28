"use client";
/** Coupons CRUD manager. */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { saveCouponAction, deleteCouponAction, setCouponActiveAction, type CouponInput } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { cx, formatEGP } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface CouponView {
  id: string; code: string; type: string; value: number; min_order_amount: number;
  max_uses: number | null; max_uses_per_user: number | null; used_count: number;
  starts_at: string | null; ends_at: string | null; is_active: boolean;
}

export function CouponsManager({ d, coupons }: { d: Dictionary; locale: string; coupons: CouponView[] }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CouponView | null>(null);
  const [form, setForm] = useState<CouponInput>({
    code: "", type: "percent", value: 10, min_order_amount: 0,
    max_uses: null, max_uses_per_user: 1, starts_at: null, ends_at: null, is_active: true,
  });

  function openNew() {
    setEditing(null);
    setForm({ code: "", type: "percent", value: 10, min_order_amount: 0, max_uses: null, max_uses_per_user: 1, starts_at: null, ends_at: null, is_active: true });
    setFormOpen(true);
  }

  function openEdit(c: CouponView) {
    setEditing(c);
    setForm({
      code: c.code, type: c.type as CouponInput["type"], value: Number(c.value) || 0,
      min_order_amount: Number(c.min_order_amount) || 0, max_uses: c.max_uses, max_uses_per_user: c.max_uses_per_user,
      // keep the existing schedule instead of wiping it on save
      starts_at: c.starts_at, ends_at: c.ends_at, is_active: c.is_active,
    });
    setFormOpen(true);
  }

  /** One-click activate/deactivate straight from the list. */
  function toggleActive(c: CouponView) {
    start(async () => {
      try {
        const res = await setCouponActiveAction(c.id, !c.is_active);
        if (!res.ok) { toast(d.common.error, "error"); return; }
        toast(d.account.saved, "success");
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  function save() {
    start(async () => {
      try {
        const res = await saveCouponAction(form, editing?.id ?? null);
        if (!res.ok) {
          const msgs: Record<string, string> = {
            invalidCode: locale === "ar" ? "كود غير صالح (3-40 حرف/رقم)" : "Invalid code (3-40 chars)",
            duplicateCode: locale === "ar" ? "الكود مستخدم بالفعل" : "Code already exists",
            invalidValue: locale === "ar" ? "قيمة غير صالحة" : "Invalid value",
          };
          toast(msgs[res.error ?? ""] ?? d.common.error, "error");
          return;
        }
        toast(d.account.saved, "success");
        setFormOpen(false);
        router.refresh();
      } catch {
        toast(d.common.error, "error");
      }
    });
  }

  const typeLabel = (t: string) =>
    t === "percent" ? (locale === "ar" ? "نسبة %" : "Percent") :
    t === "fixed" ? (locale === "ar" ? "مبلغ ثابت" : "Fixed") :
    (locale === "ar" ? "شحن مجاني" : "Free shipping");

  return (
    <div>
      <button onClick={openNew} className="btn-primary mb-5 !py-2.5 text-sm" data-testid="add-coupon">
        <Plus className="size-4" />
        {locale === "ar" ? "إضافة كود" : "New coupon"}
      </button>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr className="border-b border-charcoal-100">
              <th className="table-th">Code</th>
              <th className="table-th">{locale === "ar" ? "النوع" : "Type"}</th>
              <th className="table-th">{locale === "ar" ? "القيمة" : "Value"}</th>
              <th className="table-th">{locale === "ar" ? "الحد الأدنى" : "Min order"}</th>
              <th className="table-th">{locale === "ar" ? "الاستخدام" : "Usage"}</th>
              <th className="table-th">{locale === "ar" ? "الحالة" : "Status"}</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c.id} className="border-b border-charcoal-50 last:border-0">
                <td className="table-td font-mono font-bold">{c.code}</td>
                <td className="table-td text-xs">{typeLabel(c.type)}</td>
                <td className="table-td price-num">
                  {c.type === "percent" ? `${c.value}%` : c.type === "fixed" ? formatEGP(c.value, locale) : "—"}
                </td>
                <td className="table-td price-num text-xs">{formatEGP(c.min_order_amount, locale)}</td>
                <td className="table-td price-num text-xs">
                  {c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}
                </td>
                <td className="table-td">
                  <button
                    onClick={() => toggleActive(c)}
                    disabled={pending}
                    title={c.is_active
                      ? (locale === "ar" ? "اضغط للإيقاف" : "Click to deactivate")
                      : (locale === "ar" ? "اضغط للتنشيط" : "Click to activate")}
                    className={cx(
                      "inline-flex items-center gap-1.5 rounded-full px-1 py-0.5 text-xs font-semibold transition-opacity hover:opacity-80",
                      c.is_active ? "badge-lime" : "badge-neutral",
                    )}
                    data-testid="coupon-toggle"
                  >
                    <span className={cx("size-1.5 rounded-full", c.is_active ? "bg-lime-600" : "bg-charcoal-400")} />
                    {c.is_active ? (locale === "ar" ? "نشط" : "Active") : (locale === "ar" ? "موقوف" : "Off")}
                  </button>
                </td>
                <td className="table-td">
                  <div className="flex justify-end gap-1.5">
                    <button onClick={() => openEdit(c)} className="btn-ghost !px-3 !py-1.5 text-xs">{d.common.edit}</button>
                    <button
                      onClick={() => {
                        if (!window.confirm(locale === "ar" ? "حذف هذا الكود؟" : "Delete this coupon?")) return;
                        start(async () => {
                          try {
                            await deleteCouponAction(c.id);
                            toast(d.account.saved, "success");
                            router.refresh();
                          } catch {
                            toast(d.common.error, "error");
                          }
                        });
                      }}
                      className="btn-ghost !p-1.5 text-coral-600 hover:bg-coral-50"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr><td colSpan={7} className="table-td py-10 text-center text-charcoal-400">—</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-charcoal-950/50 p-4" onClick={() => setFormOpen(false)}>
          <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()} data-testid="coupon-form">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editing ? d.common.edit : (locale === "ar" ? "كود جديد" : "New coupon")}</h3>
              <button onClick={() => setFormOpen(false)} className="btn-ghost p-1.5"><X className="size-5" /></button>
            </div>
            <div className="grid gap-4">
              <div>
                <label className="label">Code *</label>
                <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="input font-mono" dir="ltr" placeholder="SUMMER15" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">{locale === "ar" ? "النوع" : "Type"}</label>
                  <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CouponInput["type"] })} className="input">
                    <option value="percent">{locale === "ar" ? "نسبة %" : "Percent"}</option>
                    <option value="fixed">{locale === "ar" ? "مبلغ ثابت" : "Fixed amount"}</option>
                    <option value="free_shipping">{locale === "ar" ? "شحن مجاني" : "Free shipping"}</option>
                  </select>
                </div>
                <div>
                  <label className="label">{locale === "ar" ? "القيمة" : "Value"}</label>
                  <input type="number" value={form.type === "free_shipping" ? "" : form.value} disabled={form.type === "free_shipping"} onChange={(e) => setForm({ ...form, value: Number(e.target.value) || 0 })} className="input price-num" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">{locale === "ar" ? "الحد الأدنى للطلب" : "Min order"}</label>
                  <input type="number" value={form.min_order_amount || ""} onChange={(e) => setForm({ ...form, min_order_amount: Number(e.target.value) || 0 })} className="input price-num" />
                </div>
                <div>
                  <label className="label">{locale === "ar" ? "حد الاستخدام الكلي" : "Total usage limit"}</label>
                  <input type="number" value={form.max_uses ?? ""} onChange={(e) => setForm({ ...form, max_uses: e.target.value ? Number(e.target.value) : null })} className="input price-num" placeholder="∞" />
                </div>
              </div>
              <div>
                <label className="label">{locale === "ar" ? "حد لكل مستخدم" : "Per-user limit"}</label>
                <input type="number" value={form.max_uses_per_user ?? ""} onChange={(e) => setForm({ ...form, max_uses_per_user: e.target.value ? Number(e.target.value) : null })} className="input price-num" placeholder="1" />
              </div>
              <label className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="size-4 accent-brand-600" />
                {locale === "ar" ? "نشط" : "Active"}
              </label>
              <button onClick={save} disabled={pending} className="btn-primary">
                {pending ? <Loader2 className="size-4 animate-spin" /> : d.common.save}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
