import { redirect } from "next/navigation";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { readCartToken, getCartState, getShippingRate } from "@/lib/cart";
import { getStoreSettings } from "@/lib/settings";
import { getSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { paymobConfigured } from "@/lib/payments/paymob";
import { CheckoutClient } from "@/components/store/CheckoutClient";
import { EmptyState } from "@/components/ui/primitives";
import { ShoppingBag } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.checkout.title, robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const [session, settings] = await Promise.all([getSession(), getStoreSettings()]);

  const token = await readCartToken();
  const state = token ? await getCartState(session?.id ?? null) : null;
  const items = state?.items ?? [];
  if (!items.length) {
    return (
      <div className="container-meshwar py-16">
        <EmptyState
          icon={<ShoppingBag className="size-10" />}
          title={d.cart.empty}
          hint={d.cart.emptyHint}
          action={<Link href={`/${locale}/shop`} className="btn-primary">{d.cart.emptyCta}</Link>}
        />
      </div>
    );
  }

  const [rateRows, addressRows] = await Promise.all([
    q<Record<string, unknown>>(`SELECT * FROM shipping_rates ORDER BY sort_order`),
    session
      ? q<Record<string, unknown>>(
          `SELECT phone, governorate, city, address_line FROM addresses
           WHERE profile_id = $1 AND is_default = true LIMIT 1`,
          [session.id],
        ).then(async (rows) => {
          if (rows.length) return rows;
          return q<Record<string, unknown>>(
            `SELECT phone, governorate, city, address_line FROM addresses WHERE profile_id = $1 LIMIT 1`,
            [session.id],
          );
        })
      : Promise.resolve([]),
  ]);

  const defaultAddr = addressRows[0] ?? null;

  return (
    <div className="container-meshwar py-10 sm:py-14">
      <h1 className="mb-8 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.checkout.title}</h1>
      <CheckoutClient
        d={d}
        items={items.map((i) => ({
          item_id: i.item_id, slug: i.slug, name_en: i.name_en, name_ar: i.name_ar,
          color_en: i.color_en, color_ar: i.color_ar, size_en: i.size_en, size_ar: i.size_ar,
          image_path: i.image_path, unit_price: i.unit_price, quantity: i.quantity,
        }))}
        subtotal={state!.subtotal}
        discount={state!.discount}
        couponCode={state!.couponCode}
        rates={rateRows.map((r) => ({
          governorate: String(r.governorate),
          fee: Number(r.fee),
          free_threshold: r.free_threshold === null ? null : Number(r.free_threshold),
          cod_fee: Number(r.cod_fee),
          est_days_min: Number(r.est_days_min),
          est_days_max: Number(r.est_days_max),
          is_enabled: Boolean(r.is_enabled),
        }))}
        settings={{
          cod_enabled: settings.cod_enabled,
          card_enabled: settings.card_enabled,
          default_free_threshold: settings.default_free_threshold,
          cod_fee: settings.cod_fee,
        }}
        prefill={
          session
            ? {
                fullName: session.fullName ?? "",
                email: session.email,
                phone: session.phone ?? String(defaultAddr?.phone ?? ""),
              }
            : null
        }
        cardConfigured={paymobConfigured()}
      />
    </div>
  );
}
