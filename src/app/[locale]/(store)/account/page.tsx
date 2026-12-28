import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, Heart, MapPin, User, LogOut, LayoutDashboard } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getAccountSummary } from "@/app/actions/account";
import { ProfileForm, PasswordForm } from "@/components/account/AccountForms";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.account.title, robots: { index: false } };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/${locale}/account`);

  const summary = await getAccountSummary(session.id);
  const isAdmin = session.role === "admin" || session.role === "superadmin";

  const tiles = [
    { href: `/${locale}/account/orders`, icon: Package, label: d.account.orders, count: summary.orderCount },
    { href: `/${locale}/wishlist`, icon: Heart, label: d.account.wishlist, count: summary.wishlistCount },
    { href: `/${locale}/account/addresses`, icon: MapPin, label: d.account.addresses, count: summary.addressCount },
  ];

  return (
    <div className="container-meshwar py-10 sm:py-14" data-testid="account-page">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.account.title}</h1>
          <p className="mt-1.5 text-sm text-charcoal-500">{d.account.welcome.replace("{name}", session.fullName ?? session.email)}</p>
        </div>
        <form action={`/${locale}/logout`} method="post">
          <button className="btn-outline !py-2.5 text-sm" data-testid="logout-button">
            <LogOut className="size-4" />
            {d.account.logout}
          </button>
        </form>
      </div>

      {isAdmin && (
        <Link href={`/${locale}/admin`} className="card mb-6 flex items-center gap-3 border-brand-100 bg-brand-50 p-4 transition-colors hover:bg-brand-100">
          <LayoutDashboard className="size-5 text-brand-600" />
          <span className="text-sm font-bold text-brand-700">{d.nav.adminPanel}</span>
        </Link>
      )}

      {/* Quick tiles */}
      <div className="mb-10 grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
            <span className="grid size-11 place-items-center rounded-full bg-sand-100">
              <t.icon className="size-5 text-sand-700" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold text-charcoal-900">{t.label}</span>
              <span className="price-num text-xs text-charcoal-500">{t.count}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold">
            <User className="size-5 text-brand-600" />
            {d.account.profileInfo}
          </h2>
          <ProfileForm d={d} fullName={session.fullName ?? ""} phone={session.phone ?? ""} email={session.email} />
        </section>
        <section className="card p-6">
          <h2 className="mb-5 text-lg font-bold">{d.account.changePassword}</h2>
          <PasswordForm d={d} />
        </section>
      </div>
    </div>
  );
}
