"use server";
/**
 * TALLA — Auth server actions (dev credentials provider).
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { signIn, signUp, signOut, rateLimit, createPasswordResetToken, consumePasswordResetToken } from "@/lib/auth";
import { queueEmail, resetPasswordEmail, welcomeEmail } from "@/lib/emails";
import { mergeGuestCart } from "@/lib/cart-merge";

export async function loginAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; error?: string; redirect?: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`login:${ip}`, 8, 60 * 1000)) return { ok: false, error: "rateLimited" };

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "");

  const result = await signIn(email, password);
  if (!result.ok) return { ok: false, error: result.error ?? "invalidCredentials" };

  await mergeGuestCart();
  const target = next && next.startsWith("/") ? next : null;
  if (target) return { ok: true, redirect: target };
  return { ok: true };
}

export async function registerAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; error?: string; redirect?: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`register:${ip}`, 6, 60 * 60 * 1000)) return { ok: false, error: "rateLimited" };

  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const fullName = String(formData.get("fullName") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const locale = String(formData.get("locale") ?? "ar");

  if (password !== confirmPassword) return { ok: false, error: "passwordMatch" };
  const result = await signUp({ email, password, fullName, phone, locale });
  if (!result.ok) return { ok: false, error: result.error ?? "invalid" };

  await mergeGuestCart();
  const welcome = welcomeEmail(locale === "ar" ? "ar" : "en");
  await queueEmail(email, welcome.subject, welcome.html, locale === "ar" ? "ar" : "en");
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await signOut();
  redirect("/");
}

export async function requestPasswordResetAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; devLink?: string }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`reset:${ip}`, 5, 60 * 60 * 1000)) return { ok: false };

  const email = String(formData.get("email") ?? "");
  const locale = String(formData.get("locale") ?? "ar") === "ar" ? "ar" : "en";
  const token = await createPasswordResetToken(email);
  if (token) {
    const base = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const resetUrl = `${base}/${locale}/reset-password?token=${token}`;
    const tpl = resetPasswordEmail(resetUrl, locale);
    await queueEmail(email, tpl.subject, tpl.html, locale);
    // Dev/test mode: no SMTP configured → surface the link so the flow stays testable end-to-end.
    if (!process.env.RESEND_API_KEY) return { ok: true, devLink: resetUrl };
  }
  return { ok: true };
}

export async function resetPasswordAction(_prev: unknown, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (password !== confirmPassword) return { ok: false, error: "passwordMatch" };
  if (password.length < 8) return { ok: false, error: "weakPassword" };
  const ok = await consumePasswordResetToken(token, password);
  if (!ok) return { ok: false, error: "resetInvalid" };
  return { ok: true };
}
