import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { readCartToken, getCartState } from "@/lib/cart";
import { getStoreSettings } from "@/lib/settings";
import { CartClient } from "@/components/store/CartClient";
import { EmptyState } from "@/components/ui/primitives";
import { ShoppingBag } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.cart.title };
}

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const settings = await getStoreSettings();
  const token = await readCartToken();
  const state = token ? await getCartState(null) : null;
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

  return (
    <div className="container-meshwar py-10 sm:py-14">
      <h1 className="mb-8 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.cart.title}</h1>
      <CartClient
        d={d}
        items={items.map((i) => ({
          item_id: i.item_id, product_id: i.product_id, slug: i.slug,
          name_en: i.name_en, name_ar: i.name_ar, sku: i.sku,
          color_en: i.color_en, color_ar: i.color_ar, size_en: i.size_en, size_ar: i.size_ar,
          image_path: i.image_path, unit_price: i.unit_price, quantity: i.quantity,
          maxAvailable: Math.max(i.on_hand - i.reserved, 0),
          variant_is_active: i.variant_is_active, product_status: i.product_status,
        }))}
        subtotal={state!.subtotal}
        discount={state!.discount}
        couponCode={state!.couponCode}
        couponError={state!.couponError}
        freeThreshold={settings.default_free_threshold}
      />
    </div>
  );
}
