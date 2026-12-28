"use server";
/**
 * TALLA — Account actions: profile, password, address book.
 * Every mutation re-checks the session server-side; profile_id never
 * comes from the client.
 */
import { revalidatePath } from "next/cache";
import { q, one } from "@/lib/db";
import { getSession, updateProfile, changePassword, rateLimit } from "@/lib/auth";
import { addressSchema, fieldErrors } from "@/lib/validators";
import { normalizeEgyptPhone } from "@/lib/i18n/config";

export async function updateProfileAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorized" };
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const locale = String(formData.get("locale") ?? "") === "en" ? "en" : "ar";
  if (fullName.length < 3) return { ok: false, error: "nameRequired" };
  const phone = phoneRaw ? normalizeEgyptPhone(phoneRaw) : null;
  if (phoneRaw && !/^\+20(10|11|12|15)\d{8}$/.test(phone ?? "")) return { ok: false, error: "phone" };
  await updateProfile(session.id, { fullName, phone: phone ?? undefined, locale });
  revalidatePath(`/${locale}/account`);
  return { ok: true };
}

export async function changePasswordAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorized" };
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (next.length < 8) return { ok: false, error: "weakPassword" };
  if (next !== confirm) return { ok: false, error: "passwordMatch" };
  const res = await changePassword(session.id, current, next);
  if (!res.ok) return { ok: false, error: "invalidCredentials" };
  return { ok: true };
}

export interface AddressInput {
  label?: string;
  governorate: string;
  city: string;
  addressLine: string;
  phone?: string;
  notes?: string;
  isDefault?: boolean;
}

export async function saveAddressAction(
  _prev: unknown,
  formData: FormData,
): Promise<{ ok: boolean; fieldErrors?: Record<string, string>; error?: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: "unauthorized" };

  const raw = {
    label: String(formData.get("label") ?? ""),
    governorate: String(formData.get("governorate") ?? ""),
    city: String(formData.get("city") ?? ""),
    addressLine: String(formData.get("addressLine") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    isDefault: formData.get("isDefault") === "on" || formData.get("isDefault") === "true",
  };
  const parsed = addressSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrors(parsed.error) };
  const input = parsed.data;

  if (input.isDefault) {
    await q(`UPDATE addresses SET is_default = false WHERE profile_id = $1`, [session.id]);
  } else {
    const existing = await q(`SELECT id FROM addresses WHERE profile_id = $1`, [session.id]);
    if (existing.length === 0) raw.isDefault = true; // first address becomes default
  }

  const id = String(formData.get("id") ?? "");
  const phone = input.phone ? normalizeEgyptPhone(input.phone) : null;
  if (id) {
    await q(
      `UPDATE addresses SET label=$2, governorate=$3, city=$4, address_line=$5, phone=$6, notes=$7, is_default=$8, updated_at=now()
       WHERE id=$1 AND profile_id=$9`,
      [id, input.label || null, input.governorate, input.city, input.addressLine, phone, input.notes || null, !!raw.isDefault, session.id],
    );
  } else {
    await q(
      `INSERT INTO addresses (profile_id, label, governorate, city, address_line, phone, notes, is_default)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [session.id, input.label || null, input.governorate, input.city, input.addressLine, phone, input.notes || null, !!raw.isDefault],
    );
  }
  revalidatePath("/account/addresses");
  revalidatePath("/checkout");
  return { ok: true };
}

export async function deleteAddressAction(id: string): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };
  await q(`DELETE FROM addresses WHERE id = $1 AND profile_id = $2`, [id, session.id]);
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function setDefaultAddressAction(id: string): Promise<{ ok: boolean }> {
  const session = await getSession();
  if (!session) return { ok: false };
  await q(`UPDATE addresses SET is_default = false WHERE profile_id = $1`, [session.id]);
  await q(`UPDATE addresses SET is_default = true WHERE id = $1 AND profile_id = $2`, [id, session.id]);
  revalidatePath("/account/addresses");
  return { ok: true };
}

/** Account data summary used by /account page. */
export async function getAccountSummary(profileId: string): Promise<{
  orderCount: number; wishlistCount: number; addressCount: number;
}> {
  const rows = await one<{ orders: string; wishlist: string; addresses: string }>(
    `SELECT
       (SELECT count(*) FROM orders WHERE profile_id = $1) AS orders,
       (SELECT count(*) FROM wishlist_items WHERE wishlist_id = $1) AS wishlist,
       (SELECT count(*) FROM addresses WHERE profile_id = $1) AS addresses`,
    [profileId],
  );
  return {
    orderCount: Number(rows?.orders ?? 0),
    wishlistCount: Number(rows?.wishlist ?? 0),
    addressCount: Number(rows?.addresses ?? 0),
  };
}
