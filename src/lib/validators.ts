/**
 * Meshwar — Zod validators (server-side + shared with forms).
 * Error keys map to dictionary `validation` / localized messages in the UI.
 */
import { z } from "zod";
import { GOVERNORATES, EGYPT_PHONE_REGEX } from "@/lib/i18n/config";

const govIds = GOVERNORATES.map((g) => g.id);

export const egyptPhone = z
  .string()
  .trim()
  .regex(EGYPT_PHONE_REGEX, "phone");

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(3, "nameRequired").max(120),
  email: z.string().trim().email("emailInvalid").max(200),
  phone: egyptPhone,
  governorate: z.string().refine((v) => govIds.includes(v), "governorateRequired"),
  city: z.string().trim().min(2, "cityRequired").max(120),
  addressLine: z.string().trim().min(10, "addressRequired").max(500),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  paymentMethod: z.enum(["cod", "card"]),
  agree: z.literal(true, { errorMap: () => ({ message: "mustAgree" }) }),
  couponCode: z.string().trim().max(40).optional().or(z.literal("")),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("emailInvalid"),
  password: z.string().min(1, "required"),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(3, "nameRequired").max(120),
  email: z.string().trim().email("emailInvalid"),
  phone: egyptPhone.optional().or(z.literal("")),
  password: z.string().min(8, "weakPassword"),
  confirmPassword: z.string().min(8),
}).refine((d) => d.password === d.confirmPassword, { message: "passwordMatch", path: ["confirmPassword"] });

export const resetRequestSchema = z.object({
  email: z.string().trim().email("emailInvalid"),
});

export const resetConfirmSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8, "weakPassword"),
  confirmPassword: z.string().min(8),
}).refine((d) => d.password === d.confirmPassword, { message: "passwordMatch", path: ["confirmPassword"] });

export const reviewSchema = z.object({
  productId: z.string().uuid(),
  authorName: z.string().trim().min(2, "nameRequired").max(80),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  body: z.string().trim().min(5, "min").max(2000).optional().or(z.literal("")),
});

export const newsletterSchema = z.object({
  email: z.string().trim().email("emailInvalid"),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "nameRequired").max(120),
  email: z.string().trim().email("emailInvalid"),
  subject: z.string().trim().max(150).optional().or(z.literal("")),
  message: z.string().trim().min(10, "addressShort").max(3000),
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).optional().or(z.literal("")),
  governorate: z.string().refine((v) => govIds.includes(v), "governorateRequired"),
  city: z.string().trim().min(2, "cityRequired").max(120),
  addressLine: z.string().trim().min(10, "addressRequired").max(500),
  phone: egyptPhone.optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
  isDefault: z.boolean().optional(),
});

/** Flatten zod errors into { field: messageKey } */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
