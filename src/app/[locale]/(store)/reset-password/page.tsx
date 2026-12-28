import { Logo } from "@/components/brand/Logo";
import { ResetPasswordForm } from "@/components/auth/AuthForms";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.auth.resetNewTitle };
}

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale: raw } = await params;
  const { token } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);

  return (
    <div className="container-meshwar flex min-h-[70vh] items-center justify-center py-12">
      <div className="card w-full max-w-md p-8">
        <div className="mb-7 text-center">
          <Logo variant="combined" size="md" className="mb-5 !items-center" />
          <h1 className="text-xl font-bold text-charcoal-900">{d.auth.resetNewTitle}</h1>
        </div>
        {token ? (
          <ResetPasswordForm d={d} token={token} />
        ) : (
          <p className="rounded-xl bg-coral-50 p-4 text-sm text-coral-700">{d.auth.resetInvalid}</p>
        )}
      </div>
    </div>
  );
}
