import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getWishlist } from "@/lib/orders";
import { getProductsByIds } from "@/lib/catalog";
import { ProductCard } from "@/components/store/ProductCard";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { EmptyState } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.wishlist.title, robots: { index: false } };
}

export default async function WishlistPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();

  if (!session) {
    redirect(`/${locale}/login?next=/${locale}/wishlist`);
  }

  const ids = await getWishlist(session.id);
  const items = ids.length ? await getProductsByIds(ids) : [];

  if (!items.length) {
    return (
      <div className="container-meshwar py-16">
        <EmptyState
          icon={<Heart className="size-10" />}
          title={d.wishlist.empty}
          hint={d.wishlist.emptyHint}
          action={<Link href={`/${locale}/shop`} className="btn-primary">{d.cart.emptyCta}</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container-meshwar py-10 sm:py-14">
      <h1 className="mb-8 text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.wishlist.title}</h1>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p, i) => (
          <ProductCard key={p.id} product={p} saved priority={i < 4} />
        ))}
      </div>
    </div>
  );
}
