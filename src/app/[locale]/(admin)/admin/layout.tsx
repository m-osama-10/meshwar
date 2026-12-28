import { redirect } from "next/navigation";
import Link from "next/link";
import { ExternalLink, LayoutDashboard, Package, ShoppingCart, Users, TicketPercent, Truck, Images, Star, Settings, LogOut } from "lucide-react";
import { getSession } from "@/lib/auth";
import { Logo } from "@/components/brand/Logo";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

const NAV = [
  { href: "", icon: LayoutDashboard, key: "overview" },
  { href: "/products", icon: Package, key: "products" },
  { href: "/orders", icon: ShoppingCart, key: "orders" },
  { href: "/customers", icon: Users, key: "customers" },
  { href: "/coupons", icon: TicketPercent, key: "coupons" },
  { href: "/shipping", icon: Truck, key: "shipping" },
  { href: "/content", icon: Images, key: "banners" },
  { href: "/reviews", icon: Star, key: "reviews" },
  { href: "/settings", icon: Settings, key: "settings" },
] as const;

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();

  // Server-side authority check (middleware only checks cookie existence)
  if (!session || (session.role !== "admin" && session.role !== "superadmin")) {
    redirect(`/${locale}/login?next=/${locale}/admin`);
  }

  return (
    <div className="flex min-h-screen bg-charcoal-100/60" dir={locale === "ar" ? "rtl" : "ltr"}>
      {/* Sidebar */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-60 flex-col bg-charcoal-900 text-ivory lg:flex" data-testid="admin-sidebar">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Logo variant="en" size="sm" light />
          <span className="badge bg-brand-600 text-white">{d.admin.panel}</span>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3" data-testid="admin-nav">
          {NAV.map((item) => (
            <Link
              key={item.key}
              href={`/${locale}/admin${item.href}`}
              className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-ivory/75 transition-colors hover:bg-white/10 hover:text-ivory"
            >
              <item.icon className="size-4.5" />
              {d.admin.sidebar[item.key as keyof typeof d.admin.sidebar]}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 p-3">
          <Link href={`/${locale}`} className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm text-ivory/75 hover:bg-white/10" target="_blank">
            <ExternalLink className="size-4" />
            {d.admin.backToStore}
          </Link>
          <form action={`/${locale}/logout`} method="post">
            <button className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm text-ivory/75 hover:bg-white/10">
              <LogOut className="size-4" />
              {d.nav.logout}
            </button>
          </form>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-h-screen flex-1 flex-col lg:ms-60">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-charcoal-200 bg-white/95 px-4 py-3 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <details className="relative">
              <summary className="btn-ghost cursor-pointer list-none p-2 text-charcoal-900" aria-label={d.nav.menu}>
                <LayoutDashboard className="size-5" />
              </summary>
              <div className="absolute start-0 top-full z-50 mt-1 w-56 rounded-xl border border-charcoal-100 bg-white p-2 shadow-xl">
                {NAV.map((item) => (
                  <Link key={item.key} href={`/${locale}/admin${item.href}`} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">
                    <item.icon className="size-4" />
                    {d.admin.sidebar[item.key as keyof typeof d.admin.sidebar]}
                  </Link>
                ))}
                <Link href={`/${locale}`} target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-sand-100">
                  <ExternalLink className="size-4" /> {d.admin.backToStore}
                </Link>
              </div>
            </details>
            <Logo variant="compact" size="sm" />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            <span className="text-xs text-charcoal-500">{session.email}</span>
            <span className="badge-brand">{session.role}</span>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
