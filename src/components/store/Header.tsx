"use client";
/**
 * Meshwar — Store header: announcement bar, responsive navigation,
 * search overlay with suggestions, cart/wishlist/account, language switcher.
 */
import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Search, ShoppingBag, Heart, User, Menu, X, Globe, ChevronDown, Loader2, Sparkles,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { cx } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

export interface HeaderProps {
  locale: Locale;
  d: Dictionary;
  announcement: string | null;
  categories: { slug: string; name_en: string; name_ar: string; parent_slug: string | null; parent_id: string | null; id: string }[];
  collections: { slug: string; name_en: string; name_ar: string }[];
  cartCount: number;
  wishlistCount: number;
  userName: string | null;
  isAdmin: boolean;
}

interface Suggestion { slug: string; name_en: string; name_ar: string; image_path: string | null }

export function Header(props: HeaderProps) {
  const { locale, d, announcement, categories, collections, cartCount, wishlistCount, userName, isAdmin } = props;
  const otherLocale: Locale = locale === "ar" ? "en" : "ar";
  const name = (o: { name_en: string; name_ar: string }) => (locale === "ar" ? o.name_ar : o.name_en);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen) setTimeout(() => searchRef.current?.focus(), 50);
  }, [searchOpen]);

  useEffect(() => {
    if (!query.trim()) { setSuggestions([]); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        const data = await res.json();
        setSuggestions(data.results ?? []);
      } catch { setSuggestions([]); }
      setSearching(false);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  function switchLocale() {
    const segments = pathname.split("/");
    segments[1] = otherLocale;
    startTransition(() => router.push(segments.join("/") || `/${otherLocale}`));
  }

  const topLevel = categories.filter((c) => !c.parent_id);
  const kids = (parentId: string) => categories.filter((c) => c.parent_id === parentId);

  const navLink = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      className={cx(
        "text-sm font-medium text-charcoal-700 transition-colors hover:text-charcoal-900 hover:underline underline-offset-8 decoration-2 decoration-sand-500",
        pathname === href && "text-charcoal-900 underline",
      )}
    >
      {label}
    </Link>
  );

  const women = topLevel.find((c) => c.slug === "women");
  const men = topLevel.find((c) => c.slug === "men");
  const kidsCat = topLevel.find((c) => c.slug === "kids");

  return (
    <header className="sticky top-0 z-50 w-full">
      {announcement && (
        <div className="bg-charcoal-900 px-4 py-2 text-center text-xs font-medium text-ivory">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="size-3.5 text-sand-500" aria-hidden />
            {announcement}
          </span>
        </div>
      )}

      <div className="border-b border-charcoal-100 bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
        <div className="container-meshwar flex h-16 items-center justify-between gap-4">
          {/* Mobile menu button */}
          <button
            className="btn-ghost -ms-2 p-2 lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label={d.nav.menu}
          >
            <Menu className="size-5" />
          </button>

          {/* Logo */}
          <Link href={`/${locale}`} className="shrink-0" aria-label="مشوار — home">
            <Logo variant="compact" size="sm" className="lg:hidden" />
            <Logo variant="combined" size="md" className="max-lg:hidden lg:inline-flex" />
          </Link>

          {/* Desktop nav */}
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main">
            {navLink(`/${locale}`, d.nav.home)}
            {navLink(`/${locale}/shop`, d.nav.shop)}
            {women && (
              <div className="group relative">
                <Link href={`/${locale}/shop/${women.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-charcoal-700 hover:text-charcoal-900">
                  {name(women)}
                </Link>
                {kids(women.id).length > 0 && (
                  <div className="invisible absolute start-0 top-full z-50 w-52 pt-2 opacity-0 transition-all group-hover:visible group-hover:opacity-100">
                    <div className="card overflow-hidden p-2 shadow-lg">
                      {kids(women.id).map((s) => (
                        <Link key={s.slug} href={`/${locale}/shop/${s.slug}`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">
                          {name(s)}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {men && (
              <div className="group relative">
                <Link href={`/${locale}/shop/${men.slug}`} className="inline-flex items-center gap-1 text-sm font-medium text-charcoal-700 hover:text-charcoal-900">
                  {name(men)}
                </Link>
                {kids(men.id).length > 0 && (
                  <div className="invisible absolute start-0 top-full z-50 w-52 pt-2 opacity-0 transition-all group-hover:visible group-hover:opacity-100">
                    <div className="card overflow-hidden p-2 shadow-lg">
                      {kids(men.id).map((s) => (
                        <Link key={s.slug} href={`/${locale}/shop/${s.slug}`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">
                          {name(s)}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            {kidsCat && navLink(`/${locale}/shop/${kidsCat.slug}`, d.nav.kids)}
            {navLink(`/${locale}/new-arrivals`, d.nav.newArrivals)}
            <div className="relative">
              <button
                className="inline-flex items-center gap-1 text-sm font-medium text-charcoal-700 hover:text-charcoal-900"
                onClick={() => setCollectionsOpen((v) => !v)}
                aria-expanded={collectionsOpen}
              >
                {d.nav.collections} <ChevronDown className="size-3.5" />
              </button>
              {collectionsOpen && (
                <div className="absolute start-0 top-full z-50 w-52 pt-2">
                  <div className="card overflow-hidden p-2 shadow-lg">
                    {collections.map((c) => (
                      <Link key={c.slug} href={`/${locale}/collections/${c.slug}`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100" onClick={() => setCollectionsOpen(false)}>
                        {name(c)}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {navLink(`/${locale}/offers`, d.nav.offers)}
            {navLink(`/${locale}/about`, d.nav.about)}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-1">
            <button className="btn-ghost p-2" onClick={() => setSearchOpen(true)} aria-label={d.common.search}>
              <Search className="size-5" />
            </button>

            <Link href={`/${locale}/wishlist`} className="btn-ghost relative max-sm:hidden p-2 sm:inline-flex" aria-label={d.nav.wishlist}>
              <Heart className="size-5" />
              {wishlistCount > 0 && (
                <span className="absolute -end-0.5 -top-0.5 grid size-4.5 min-w-4.5 place-items-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {userName ? (
              <div className="group relative max-sm:hidden sm:block">
                <Link href={`/${locale}/account`} className="btn-ghost inline-flex items-center gap-1.5 p-2" aria-label={d.nav.account}>
                  <User className="size-5" />
                </Link>
                <div className="invisible absolute end-0 top-full w-56 pt-2 opacity-0 transition-all group-hover:visible group-hover:opacity-100">
                  <div className="card overflow-hidden p-2 shadow-lg">
                    <div className="border-b border-charcoal-100 px-3 py-2 text-sm font-semibold text-charcoal-900">{userName}</div>
                    <Link href={`/${locale}/account`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">{d.account.profile}</Link>
                    <Link href={`/${locale}/account/orders`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">{d.account.orders}</Link>
                    <Link href={`/${locale}/wishlist`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">{d.account.wishlist}</Link>
                    {isAdmin && (
                      <Link href={`/${locale}/admin`} className="block rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50">{d.nav.adminPanel}</Link>
                    )}
                    <form action={`/${locale}/logout`} method="post">
                      <button className="w-full rounded-lg px-3 py-2 text-start text-sm text-coral-600 hover:bg-coral-50">{d.nav.logout}</button>
                    </form>
                  </div>
                </div>
              </div>
            ) : (
              <Link href={`/${locale}/login`} className="btn-ghost max-sm:hidden p-2 sm:inline-flex" aria-label={d.nav.login}>
                <User className="size-5" />
              </Link>
            )}

            <Link href={`/${locale}/cart`} className="btn-ghost relative p-2" aria-label={d.nav.cart}>
              <ShoppingBag className="size-5" />
              {cartCount > 0 && (
                <span className="absolute -end-0.5 -top-0.5 grid size-4.5 min-w-4.5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white" data-testid="cart-count">
                  {cartCount}
                </span>
              )}
            </Link>

            <button className="btn-ghost p-2" onClick={switchLocale} aria-label={d.nav.languageName} title={d.nav.languageName}>
              <span className="text-xs font-bold uppercase tracking-wide">{otherLocale}</span>
              <Globe className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Search overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-[60] bg-charcoal-950/40" onClick={() => setSearchOpen(false)}>
          <div className="bg-ivory px-4 pb-6 pt-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="container-meshwar">
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute start-4 top-1/2 size-5 -translate-y-1/2 text-charcoal-400" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && query.trim()) {
                        router.push(`/${locale}/shop?q=${encodeURIComponent(query.trim())}`);
                        setSearchOpen(false);
                      }
                    }}
                    className="input ps-12"
                    placeholder={d.nav.searchPlaceholder}
                    aria-label={d.common.search}
                  />
                  {searching && <Loader2 className="absolute end-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-charcoal-400" />}
                </div>
                <button className="btn-ghost p-2" onClick={() => setSearchOpen(false)} aria-label={d.common.close}>
                  <X className="size-5" />
                </button>
              </div>
              {suggestions.length > 0 && (
                <div className="card mt-3 overflow-hidden">
                  {suggestions.map((s) => (
                    <Link
                      key={s.slug}
                      href={`/${locale}/product/${s.slug}`}
                      className="flex items-center gap-3 border-b border-charcoal-100 px-4 py-2.5 last:border-0 hover:bg-sand-100"
                      onClick={() => setSearchOpen(false)}
                    >
                      {s.image_path && (
                        <Image src={s.image_path} alt="" width={40} height={50} className="h-[50px] w-10 rounded object-cover" />
                      )}
                      <span className="text-sm font-medium">{name(s)}</span>
                    </Link>
                  ))}
                  <button
                    className="w-full bg-sand-100 px-4 py-2.5 text-start text-sm font-semibold text-brand-600 hover:bg-sand-200"
                    onClick={() => { router.push(`/${locale}/shop?q=${encodeURIComponent(query.trim())}`); setSearchOpen(false); }}
                  >
                    {d.common.search} “{query}”
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-charcoal-950/50" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 start-0 flex w-80 max-w-[85vw] flex-col bg-ivory shadow-2xl rtl:inset-y-0">
            <div className="flex items-center justify-between border-b border-charcoal-100 p-4">
              <Logo variant="en" size="md" />
              <button className="btn-ghost p-2" onClick={() => setMobileOpen(false)} aria-label={d.common.close}>
                <X className="size-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-4" aria-label="Mobile">
              <div className="space-y-1">
                {[
                  { href: `/${locale}`, label: d.nav.home },
                  { href: `/${locale}/shop`, label: d.nav.shop },
                  { href: `/${locale}/new-arrivals`, label: d.nav.newArrivals },
                  { href: `/${locale}/offers`, label: d.nav.offers },
                  { href: `/${locale}/about`, label: d.nav.about },
                ].map((l) => (
                  <Link key={l.href} href={l.href} className="block rounded-lg px-3 py-2.5 text-base font-semibold text-charcoal-900 hover:bg-sand-100">
                    {l.label}
                  </Link>
                ))}
                {topLevel.map((c) => (
                  <div key={c.slug} className="rounded-lg">
                    <Link href={`/${locale}/shop/${c.slug}`} className="block px-3 py-2.5 text-base font-semibold text-charcoal-900 hover:bg-sand-100">
                      {name(c)}
                    </Link>
                    <div className="ps-4">
                      {kids(c.id).map((s) => (
                        <Link key={s.slug} href={`/${locale}/shop/${s.slug}`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-600 hover:bg-sand-100">
                          {name(s)}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="pt-2 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.nav.collections}</div>
                {collections.map((c) => (
                  <Link key={c.slug} href={`/${locale}/collections/${c.slug}`} className="block rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">
                    {name(c)}
                  </Link>
                ))}
              </div>
            </nav>
            <div className="border-t border-charcoal-100 p-4">
              {userName ? (
                <div className="space-y-1">
                  <Link href={`/${locale}/account`} className="block rounded-lg px-3 py-2 text-sm font-semibold hover:bg-sand-100">{d.account.title} — {userName}</Link>
                  {isAdmin && <Link href={`/${locale}/admin`} className="block rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50">{d.nav.adminPanel}</Link>}
                  <form action={`/${locale}/logout`} method="post">
                    <button className="w-full rounded-lg px-3 py-2 text-start text-sm text-coral-600 hover:bg-coral-50">{d.nav.logout}</button>
                  </form>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link href={`/${locale}/login`} className="btn-outline flex-1 !py-2.5">{d.nav.login}</Link>
                  <Link href={`/${locale}/register`} className="btn-primary flex-1 !py-2.5">{d.nav.register}</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
