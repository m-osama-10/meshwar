"use server";
/**
 * TALLA — Checkout server action: places the order via the atomic
 * place_order() DB function, then initiates payment if needed.
 * NEVER trusts client prices — everything is recomputed in the DB.
 */
import { headers } from "next/headers";
import { getSession, rateLimit } from "@/lib/auth";
import { readCartToken, getCartState, getShippingRate } from "@/lib/cart";
import { placeOrder } from "@/lib/orders";
import { checkoutSchema, fieldErrors } from "@/lib/validators";
import { queueEmail, orderConfirmationEmail } from "@/lib/emails";
import { initiateCardPayment } from "@/lib/payments/paymob";

export interface CheckoutResult {
  ok: boolean;
  fieldErrors?: Record<string, string>;
  reason?: string;
  redirectUrl?: string;      // external Paymob iframe or local test gateway
  orderNumber?: string;
}

export async function placeOrderAction(
  _prev: unknown,
  formData: FormData,
): Promise<CheckoutResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`checkout:${ip}`, 10, 60 * 1000)) {
    return { ok: false, reason: "rateLimited" };
  }

  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? "").replace(/[\s-]/g, ""),
    governorate: String(formData.get("governorate") ?? ""),
    city: String(formData.get("city") ?? ""),
    addressLine: String(formData.get("addressLine") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    paymentMethod: String(formData.get("paymentMethod") ?? "cod"),
    agree: formData.get("agree") === "on" || formData.get("agree") === "true",
    couponCode: String(formData.get("couponCode") ?? ""),
  };

  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrors(parsed.error), reason: "validation" };
  }
  const input = parsed.data;
  const locale = String(formData.get("locale") ?? "ar") === "ar" ? "ar" : "en";

  const session = await getSession();
  const cartToken = await readCartToken();
  if (!cartToken) return { ok: false, reason: "cartEmpty" };

  // Pre-check governorate deliverability for a clean UX message
  const rate = await getShippingRate(input.governorate);
  if (!rate) return { ok: false, reason: "governorateUnknown" };
  if (!rate.is_enabled) return { ok: false, reason: "governorateDisabled" };

  const result = await placeOrder({
    cartToken,
    profileId: session?.id ?? null,
    customer: {
      full_name: input.fullName,
      email: input.email,
      phone: input.phone,
      governorate: input.governorate,
      city: input.city,
      address_line: input.addressLine,
      notes: input.notes || undefined,
      locale,
    },
    paymentMethod: input.paymentMethod,
    couponCode: input.couponCode || undefined,
  });

  if (!result.ok) {
    return { ok: false, reason: result.reason, fieldErrors: result.sku ? { _: result.sku } : undefined };
  }

  // Confirmation email (localized per order locale)
  const order = await (async () => {
    const { getOrderByNumber } = await import("@/lib/orders");
    return getOrderByNumber(result.orderNumber!);
  })();
  if (order) {
    const tpl = orderConfirmationEmail({
      order_number: order.order_number,
      customer_name: order.customer_name,
      grand_total: order.grand_total,
      payment_method: order.payment_method,
      email: order.email,
    }, locale);
    await queueEmail(order.email, tpl.subject, tpl.html, locale);
  }

  // Card payments → redirect to Paymob iframe (or test gateway)
  if (input.paymentMethod === "card") {
    try {
      const initiation = await initiateCardPayment({
        id: result.orderId,
        order_number: result.orderNumber!,
        grand_total: result.grandTotal,
        email: input.email,
        customer_name: input.fullName,
        phone: input.phone,
        governorate: input.governorate,
        city: input.city,
        address_line: input.addressLine,
      });
      return { ok: true, redirectUrl: initiation.redirectUrl, orderNumber: result.orderNumber };
    } catch (e) {
      console.error("[checkout] payment initiation failed", e);
      // Order exists but payment couldn't start → user can retry from confirmation page
      return { ok: true, orderNumber: result.orderNumber, reason: "paymentInitiationFailed" };
    }
  }

  return { ok: true, orderNumber: result.orderNumber };
}

/** Re-initiate card payment for an existing pending order (confirmation page). */
export async function retryCardPayment(orderNumber: string): Promise<{ ok: boolean; redirectUrl?: string; reason?: string }> {
  const { getOrderByNumber } = await import("@/lib/orders");
  const order = await getOrderByNumber(orderNumber);
  if (!order) return { ok: false, reason: "notFound" };
  if (order.payment_status === "paid") return { ok: false, reason: "alreadyPaid" };
  if (order.payment_method !== "card") return { ok: false, reason: "notCard" };
  try {
    const initiation = await initiateCardPayment({
      id: order.id,
      order_number: order.order_number,
      grand_total: order.grand_total,
      email: order.email,
      customer_name: order.customer_name,
      phone: order.phone,
      governorate: order.governorate,
      city: order.city,
      address_line: order.address_line,
    });
    return { ok: true, redirectUrl: initiation.redirectUrl };
  } catch {
    return { ok: false, reason: "error" };
  }
}
