import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { LoginForm } from "@/components/auth/AuthForms";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getSession } from "@/lib/auth";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.auth.loginTitle };
}

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale: raw } = await params;
  const { next } = await searchParams;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const session = await getSession();
  if (session) redirect(`/${locale}/account`);

  return (
    <div className="container-meshwar flex min-h-[70vh] items-center justify-center py-12">
      <div className="card w-full max-w-md p-8">
        <div className="mb-7 text-center">
          <Logo variant="combined" size="md" className="mb-5 !items-center" />
          <h1 className="text-xl font-bold text-charcoal-900">{d.auth.loginTitle}</h1>
          <p className="mt-1.5 text-sm text-charcoal-500">{d.auth.loginSubtitle}</p>
        </div>
        <LoginForm d={d} next={next} />
      </div>
    </div>
  );
}
