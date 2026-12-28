/**
 * Meshwar — Localized email templates + delivery.
 * Provider: Resend (RESEND_API_KEY) when configured; otherwise the
 * email_outbox table (visible in admin) — never a silent failure.
 */
import { q } from "@/lib/db";
import { getDictionary, type Dictionary } from "@/lib/i18n/dictionaries";
import { formatEGP, t as interpolate } from "@/lib/format";
import type { Locale } from "@/lib/i18n/config";

const SITE_URL = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function queueEmail(to: string, subject: string, bodyHtml: string, locale: Locale): Promise<void> {
  await q(
    `INSERT INTO email_outbox (to_email, subject, body_html, locale, status)
     VALUES ($1,$2,$3,$4,'queued')`,
    [to, subject, bodyHtml, locale],
  );
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[email] queued → ${to}: ${subject} (no provider configured; stored in email_outbox)`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Meshwar <orders@meshwar.eg>",
        to: [to],
        subject,
        html: wrapLayout(bodyHtml, locale),
      }),
    });
    if (res.ok) {
      await q(`UPDATE email_outbox SET status='sent', sent_at=now() WHERE to_email=$1 AND status='queued'`, [to]);
    } else {
      const err = await res.text();
      await q(`UPDATE email_outbox SET status='failed', error=$2 WHERE to_email=$1 AND status='queued'`, [to, err.slice(0, 500)]);
    }
  } catch (e) {
    await q(`UPDATE email_outbox SET status='failed', error=$2 WHERE to_email=$1 AND status='queued'`, [to, String(e).slice(0, 500)]);
  }
}

function wrapLayout(inner: string, locale: Locale): string {
  const rtl = locale === "ar" ? `dir="rtl"` : `dir="ltr"`;
  return `<div ${rtl} style="font-family:Arial,sans-serif;background:#F7F5F0;padding:32px">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden">
      <div style="background:#202124;padding:20px 28px;text-align:center">
        <span style="color:#F7F5F0;font-size:20px;font-weight:700;letter-spacing:2px">مشوار</span>
        <span style="color:#D8C3A5;font-size:14px"> | MESHWAR</span>
      </div>
      <div style="padding:28px;color:#202124;line-height:1.7">${inner}</div>
      <div style="padding:16px 28px;background:#F7F5F0;color:#6b6c71;font-size:12px;text-align:center">
        © مشوار — لبس كل مشوار | Outfits for Every Journey
      </div>
    </div>
  </div>`;
}

export function orderConfirmationEmail(order: {
  order_number: string; customer_name: string; grand_total: string | number;
  payment_method: string; email: string;
}, locale: Locale): { subject: string; html: string } {
  const d: Dictionary = getDictionary(locale);
  const subject = interpolate(d.email.orderConfirmedSubject, { orderNumber: order.order_number });
  const html = `
    <p>${interpolate(d.email.orderConfirmedGreeting, { name: order.customer_name })}</p>
    <p>${interpolate(d.email.orderConfirmedBody, { orderNumber: order.order_number })}</p>
    <p style="font-size:18px"><strong>${interpolate(d.email.orderConfirmedTotal, { total: formatEGP(Number(order.grand_total), "en") })}</strong></p>
    ${order.payment_method === "cod" ? `<p>${interpolate(d.checkout.codFeeNote, { amount: formatEGP(Number(order.grand_total), "en") })}</p>` : ""}
    <p><a href="${SITE_URL}/${locale}/order-tracking?number=${order.order_number}" style="background:#5267E8;color:#fff;padding:12px 24px;border-radius:99px;text-decoration:none;display:inline-block">${d.email.orderConfirmedCta}</a></p>`;
  return { subject, html };
}

export function orderShippedEmail(order: { order_number: string; email: string; tracking_number: string | null }, locale: Locale): { subject: string; html: string } {
  const d: Dictionary = getDictionary(locale);
  const subject = interpolate(d.email.orderShippedSubject, { orderNumber: order.order_number });
  const html = `<p>${interpolate(d.email.orderShippedBody, { orderNumber: order.order_number, tracking: order.tracking_number ?? "—" })}</p>
    <p><a href="${SITE_URL}/${locale}/order-tracking?number=${order.order_number}" style="color:#5267E8">${d.confirmation.trackOrder}</a></p>`;
  return { subject, html };
}

export function resetPasswordEmail(resetUrl: string, locale: Locale): { subject: string; html: string } {
  const d: Dictionary = getDictionary(locale);
  return {
    subject: d.email.resetSubject,
    html: `<p>${d.email.resetBody}</p>
      <p><a href="${resetUrl}" style="background:#5267E8;color:#fff;padding:12px 24px;border-radius:99px;text-decoration:none;display:inline-block">${d.email.resetButton}</a></p>`,
  };
}

export function welcomeEmail(locale: Locale): { subject: string; html: string } {
  const d: Dictionary = getDictionary(locale);
  return { subject: d.email.welcomeSubject, html: `<p>${d.email.welcomeBody}</p>` };
}
