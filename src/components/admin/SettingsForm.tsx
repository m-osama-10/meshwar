"use client";
/** Store settings form (identity, announcement, socials, payments). */
import { useActionState, useEffect } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { saveSettingsAction, type SettingsInput } from "@/app/actions/admin";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type FormState = { ok: boolean };

export function SettingsForm({ d, initial, paymobConfigured }: {
  d: Dictionary; locale: string;
  initial: SettingsInput;
  paymobConfigured: boolean;
}) {
  const locale = useLocale();
  const [state, action, pending] = useActionState<FormState, FormData>(async (_prev, formData) => {
    const get = (k: string) => String(formData.get(k) ?? "");
    const numOr = <T extends number | null>(k: string, fb: T): number | T => (formData.get(k) ? Number(formData.get(k)) : fb);
    const res = await saveSettingsAction({
      store_name_en: get("store_name_en"),
      store_name_ar: get("store_name_ar"),
      slogan_en: get("slogan_en"),
      slogan_ar: get("slogan_ar"),
      announcement_en: get("announcement_en") || null,
      announcement_ar: get("announcement_ar") || null,
      announcement_enabled: formData.get("announcement_enabled") === "on",
      support_email: get("support_email") || null,
      support_phone: get("support_phone") || null,
      whatsapp: get("whatsapp") || null,
      address: get("address") || null,
      instagram_url: get("instagram_url") || null,
      facebook_url: get("facebook_url") || null,
      tiktok_url: get("tiktok_url") || null,
      instagram_handle: get("instagram_handle") || null,
      cod_enabled: formData.get("cod_enabled") === "on",
      card_enabled: formData.get("card_enabled") === "on",
      default_free_threshold: numOr("default_free_threshold", null),
      cod_fee: numOr("cod_fee", 0),
    });
    return { ok: res.ok };
  }, { ok: false });

  useEffect(() => {
    if (state.ok) toast(d.account.saved, "success");
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const cardNotice = !paymobConfigured
    ? (locale === "ar"
        ? "لتفعيل الدفع بالبطاقة فعلياً: أضف PAYMOB_API_KEY و PAYMOB_INTEGRATION_ID و PAYMOB_IFRAME_ID و PAYMOB_HMAC_SECRET في متغيرات البيئة، ثم فعّل الخيار هنا."
        : "To actually enable card payments: set PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, PAYMOB_IFRAME_ID and PAYMOB_HMAC_SECRET env vars, then toggle card on here.")
    : null;

  return (
    <form action={action} className="space-y-6" data-testid="settings-form">
      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{locale === "ar" ? "هوية المتجر" : "Store identity"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Name (EN)</label><input name="store_name_en" defaultValue={initial.store_name_en} className="input" dir="ltr" /></div>
          <div><label className="label">الاسم (عربي)</label><input name="store_name_ar" defaultValue={initial.store_name_ar} className="input" dir="rtl" /></div>
          <div><label className="label">Slogan (EN)</label><input name="slogan_en" defaultValue={initial.slogan_en} className="input" dir="ltr" /></div>
          <div><label className="label">الشعار (عربي)</label><input name="slogan_ar" defaultValue={initial.slogan_ar} className="input" dir="rtl" /></div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{locale === "ar" ? "الشريط الإعلاني" : "Announcement bar"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">EN</label><input name="announcement_en" defaultValue={initial.announcement_en ?? ""} className="input" dir="ltr" /></div>
          <div><label className="label">عربي</label><input name="announcement_ar" defaultValue={initial.announcement_ar ?? ""} className="input" dir="rtl" /></div>
        </div>
        <label className="mt-3 flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="announcement_enabled" defaultChecked={initial.announcement_enabled} className="size-4 accent-brand-600" />
          {locale === "ar" ? "إظهار الشريط" : "Show announcement bar"}
        </label>
      </section>

      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{locale === "ar" ? "التواصل والوسائل" : "Contact & socials"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">{locale === "ar" ? "بريد الدعم" : "Support email"}</label><input name="support_email" defaultValue={initial.support_email ?? ""} className="input" dir="ltr" /></div>
          <div><label className="label">{locale === "ar" ? "هاتف الدعم" : "Support phone"}</label><input name="support_phone" defaultValue={initial.support_phone ?? ""} className="input" dir="ltr" /></div>
          <div><label className="label">WhatsApp</label><input name="whatsapp" defaultValue={initial.whatsapp ?? ""} className="input font-mono" dir="ltr" placeholder="201012345678" /></div>
          <div><label className="label">{locale === "ar" ? "العنوان" : "Address"}</label><input name="address" defaultValue={initial.address ?? ""} className="input" /></div>
          <div><label className="label">Instagram URL</label><input name="instagram_url" defaultValue={initial.instagram_url ?? ""} className="input font-mono" dir="ltr" /></div>
          <div><label className="label">Instagram handle</label><input name="instagram_handle" defaultValue={initial.instagram_handle ?? ""} className="input font-mono" dir="ltr" placeholder="meshwar.eg" /></div>
          <div><label className="label">Facebook URL</label><input name="facebook_url" defaultValue={initial.facebook_url ?? ""} className="input font-mono" dir="ltr" /></div>
          <div><label className="label">TikTok URL</label><input name="tiktok_url" defaultValue={initial.tiktok_url ?? ""} className="input font-mono" dir="ltr" /></div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="mb-5 text-base font-bold">{locale === "ar" ? "الشحن والدفع" : "Shipping & payments"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">{locale === "ar" ? "عتبة الشحن المجاني (ج.م)" : "Free shipping threshold (EGP)"}</label>
            <input name="default_free_threshold" type="number" defaultValue={initial.default_free_threshold ?? ""} className="input price-num" placeholder="1500" />
          </div>
          <div>
            <label className="label">{locale === "ar" ? "رسوم الدفع عند الاستلام (ج.م)" : "COD fee (EGP)"}</label>
            <input name="cod_fee" type="number" defaultValue={initial.cod_fee} className="input price-num" />
          </div>
        </div>
        <div className="mt-5 space-y-3">
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="cod_enabled" defaultChecked={initial.cod_enabled} className="size-4 accent-brand-600" />
            {locale === "ar" ? "الدفع عند الاستلام متاح" : "Cash on delivery enabled"}
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="card_enabled" defaultChecked={initial.card_enabled} className="size-4 accent-brand-600" />
            {locale === "ar" ? "الدفع بالبطاقة متاح (Paymob)" : "Card payments enabled (Paymob)"}
          </label>
          {cardNotice && (
            <p className="rounded-xl bg-sand-100 p-4 text-xs leading-relaxed text-sand-700" data-testid="paymob-notice">
              {cardNotice}
            </p>
          )}
        </div>
      </section>

      <button type="submit" disabled={pending} className="btn-primary" data-testid="save-settings">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
        {d.common.save}
        {state.ok && <CheckCircle2 className="size-4 text-lime-300" />}
      </button>
    </form>
  );
}
