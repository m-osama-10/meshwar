import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { listAdminCustomers } from "@/app/actions/admin";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatEGP, formatDate } from "@/lib/format";
import { CustomerRowActions } from "@/components/admin/CustomerRowActions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.customers, robots: { index: false } };
}

export default async function AdminCustomersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { locale: raw } = await params;
  const { q: search } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/customers`);

  const customers = await listAdminCustomers(search ?? "");

  return (
    <div data-testid="admin-customers">
      <h1 className="mb-6 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.customers}</h1>

      <form method="get" className="card mb-5 flex gap-3 p-4">
        <input name="q" defaultValue={search ?? ""} className="input !h-10 flex-1" placeholder={d.admin.orders.searchPlaceholder} />
        <button className="btn-dark !py-2.5 text-sm">{d.common.search}</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead>
            <tr className="border-b border-charcoal-100">
              <th className="table-th">{d.account.fullName}</th>
              <th className="table-th">{d.account.email}</th>
              <th className="table-th">{d.account.phone}</th>
              <th className="table-th">{d.admin.orders.title}</th>
              <th className="table-th">{d.common.total}</th>
              <th className="table-th">{d.common.date}</th>
              <th className="table-th"></th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={String(c.id)} className="border-b border-charcoal-50 last:border-0" data-testid="customer-row">
                <td className="table-td">
                  <p className="text-sm font-semibold">{(c.full_name as string) ?? "—"}</p>
                  <p className="text-[11px] text-charcoal-400">{(c.role as string) === "customer" ? "Customer" : ((c.role as string) ?? "—")}</p>
                </td>
                <td className="table-td font-mono text-xs" dir="ltr">{String(c.email ?? "")}</td>
                <td className="table-td font-mono text-xs" dir="ltr">{(c.phone as string) ?? "—"}</td>
                <td className="table-td price-num">{Number(c.order_count)}</td>
                <td className="table-td price-num font-semibold">{formatEGP(Number(c.total_spent), locale)}</td>
                <td className="table-td text-xs text-charcoal-500">{formatDate(String(c.created_at), locale)}</td>
                <td className="table-td">
                  <CustomerRowActions
                    profileId={String(c.id)}
                    isActive={Boolean(c.is_active)}
                    role={String(c.role)}
                    labels={{ block: d.common.delete, unblock: d.admin.products.statusActive, promote: d.admin.sidebar.admins }}
                  />
                </td>
              </tr>
            ))}
            {customers.length === 0 && (
              <tr><td colSpan={7} className="table-td py-10 text-center text-charcoal-400">—</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
