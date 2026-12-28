import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { q } from "@/lib/db";
import { AddressBook } from "@/components/account/AddressBook";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.account.addresses, robots: { index: false } };
}

export default async function AddressesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/${locale}/account/addresses`);

  const rows = await q<Record<string, unknown>>(
    `SELECT id, label, governorate, city, address_line, phone, is_default
     FROM addresses WHERE profile_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [session.id],
  );

  return (
    <div className="container-meshwar max-w-4xl py-10 sm:py-14">
      <nav className="mb-6 text-xs text-charcoal-500">
        <a href={`/${locale}/account`} className="hover:text-charcoal-900">{d.account.title}</a>
        <span className="mx-2">/</span>
        <span className="font-medium text-charcoal-800">{d.account.addresses}</span>
      </nav>
      <AddressBook
        d={d}
        addresses={rows.map((r) => ({
          id: String(r.id),
          label: (r.label as string) ?? null,
          governorate: String(r.governorate),
          city: String(r.city),
          address_line: String(r.address_line),
          phone: (r.phone as string) ?? null,
          is_default: Boolean(r.is_default),
        }))}
      />
    </div>
  );
}
