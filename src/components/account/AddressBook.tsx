"use client";
/** Address book: list + add/edit form (client-driven CRUD via server actions). */
import { useState, useTransition, useActionState } from "react";
import { MapPin, Pencil, Plus, Star, Trash2, Loader2, X } from "lucide-react";
import { saveAddressAction, deleteAddressAction, setDefaultAddressAction } from "@/app/actions/account";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import { GOVERNORATES, governorateName } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export interface AddressRow {
  id: string;
  label: string | null;
  governorate: string;
  city: string;
  address_line: string;
  phone: string | null;
  is_default: boolean;
}

export function AddressBook({ d, addresses }: { d: Dictionary; addresses: AddressRow[] }) {
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AddressRow | null>(null);

  function openForm(addr?: AddressRow) {
    setEditing(addr ?? null);
    setFormOpen(true);
  }

  return (
    <div data-testid="addresses-page">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.account.addresses}</h1>
        <button onClick={() => openForm()} className="btn-primary !py-2.5 text-sm">
          <Plus className="size-4" />
          {d.account.addAddress}
        </button>
      </div>

      {addresses.length === 0 && !formOpen && (
        <p className="rounded-xl border border-dashed border-charcoal-200 bg-white/60 p-10 text-center text-sm text-charcoal-500">
          {d.account.noAddresses}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="card relative p-5">
            {a.is_default && <span className="badge-brand absolute end-4 top-4">{d.account.defaultAddress}</span>}
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-sand-700" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-charcoal-900">{a.label || governorateName(a.governorate, locale)}</p>
                <p className="mt-1 text-sm leading-relaxed text-charcoal-600">
                  {a.address_line}<br />
                  {a.city}، {governorateName(a.governorate, locale)}
                  {a.phone && <><br /><span dir="ltr" className="font-mono text-xs">{a.phone}</span></>}
                </p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => openForm(a)} className="btn-ghost !px-3 !py-1.5 text-xs">
                    <Pencil className="size-3.5" /> {d.common.edit}
                  </button>
                  <button
                    onClick={() => start(async () => { await deleteAddressAction(a.id); toast(d.common.delete, "success"); })}
                    disabled={pending}
                    className="btn-ghost !px-3 !py-1.5 text-xs text-coral-600 hover:bg-coral-50"
                  >
                    <Trash2 className="size-3.5" /> {d.common.delete}
                  </button>
                  {!a.is_default && (
                    <button
                      onClick={() => start(async () => { await setDefaultAddressAction(a.id); })}
                      disabled={pending}
                      className="btn-ghost !px-3 !py-1.5 text-xs"
                    >
                      <Star className="size-3.5" /> {d.account.setDefault}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-charcoal-950/50 p-4" onClick={() => setFormOpen(false)}>
          <div className="card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()} data-testid="address-form">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">{editing ? d.account.editAddress : d.account.addAddress}</h3>
              <button onClick={() => setFormOpen(false)} className="btn-ghost p-1.5" aria-label={d.common.close}><X className="size-5" /></button>
            </div>
            <AddressForm
              d={d}
              address={editing}
              onDone={() => { setFormOpen(false); toast(d.account.saved, "success"); }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function AddressForm({ d, address, onDone }: { d: Dictionary; address: AddressRow | null; onDone: () => void }) {
  const locale = useLocale();
  const [state, action, pending] = useActionState(saveAddressAction, { ok: false } as { ok: boolean; fieldErrors?: Record<string, string> });

  if (state.ok) {
    // Run onDone once state flips to ok
    onDone();
  }

  const fe = state.fieldErrors ?? {};
  const errMsg = (k: string) => {
    const key = fe[k];
    if (!key) return null;
    const v = d.validation as unknown as Record<string, string>;
    return v[key] ?? v.required;
  };

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={address?.id ?? ""} />
      <div>
        <label className="label">{d.account.label}</label>
        <input name="label" defaultValue={address?.label ?? ""} className="input" placeholder={d.account.labelPlaceholder} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{d.checkout.governorate}</label>
          <select name="governorate" required defaultValue={address?.governorate ?? ""} className={`input ${fe.governorate ? "input-error" : ""}`}>
            <option value="">{d.checkout.governoratePlaceholder}</option>
            {GOVERNORATES.map((g) => (
              <option key={g.id} value={g.id}>{g[locale === "ar" ? "ar" : "en"]}</option>
            ))}
          </select>
          {errMsg("governorate") && <p className="field-error">{errMsg("governorate")}</p>}
        </div>
        <div>
          <label className="label">{d.checkout.city}</label>
          <input name="city" required defaultValue={address?.city ?? ""} className={`input ${fe.city ? "input-error" : ""}`} placeholder={d.checkout.cityPlaceholder} />
          {errMsg("city") && <p className="field-error">{errMsg("city")}</p>}
        </div>
      </div>
      <div>
        <label className="label">{d.checkout.address}</label>
        <textarea name="addressLine" required rows={2} defaultValue={address?.address_line ?? ""} className={`input !h-auto py-2.5 ${fe.addressLine ? "input-error" : ""}`} placeholder={d.checkout.addressPlaceholder} />
        {errMsg("addressLine") && <p className="field-error">{errMsg("addressLine")}</p>}
      </div>
      <div>
        <label className="label">{d.checkout.phone} ({d.common.optional})</label>
        <input name="phone" defaultValue={address?.phone ?? ""} className="input" placeholder="01012345678" dir="ltr" />
      </div>
      <label className="flex items-center gap-2.5 text-sm text-charcoal-700">
        <input type="checkbox" name="isDefault" defaultChecked={address?.is_default ?? false} className="size-4 accent-brand-600" />
        {d.account.setDefault}
      </label>
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.common.save}
      </button>
    </form>
  );
}
