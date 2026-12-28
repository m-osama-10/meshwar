import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";
import { formatDate } from "@/lib/format";
import { ReviewModeration } from "@/components/admin/ReviewModeration";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.admin.sidebar.reviews, robots: { index: false } };
}

export default async function AdminReviewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  if (!(await isAdmin())) redirect(`/${locale}/login?next=/${locale}/admin/reviews`);

  const rows = await q<Record<string, unknown>>(
    `SELECT r.id, r.author_name, r.rating, r.title, r.body, r.is_approved, r.created_at,
            p.name_en AS product_en, p.name_ar AS product_ar, p.slug
     FROM reviews r LEFT JOIN products p ON p.id = r.product_id
     ORDER BY r.is_approved ASC, r.created_at DESC LIMIT 200`,
  );

  return (
    <div data-testid="admin-reviews">
      <h1 className="mb-6 text-xl font-bold text-charcoal-900 sm:text-2xl">{d.admin.sidebar.reviews}</h1>
      <ReviewModeration
        d={d}
        locale={locale}
        reviews={rows.map((r) => ({
          id: String(r.id),
          author: String(r.author_name),
          rating: Number(r.rating),
          title: (r.title as string) ?? null,
          body: (r.body as string) ?? null,
          approved: Boolean(r.is_approved),
          date: formatDate(String(r.created_at), locale),
          product: locale === "ar" ? String(r.product_ar ?? "") : String(r.product_en ?? ""),
          slug: String(r.slug ?? ""),
        }))}
      />
    </div>
  );
}
