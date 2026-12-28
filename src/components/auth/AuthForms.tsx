"use client";
/**
 * Auth forms (login / register / forgot / reset) — one file, four modes.
 * Uses React 19 useActionState with server actions.
 */
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import {
  loginAction, registerAction, requestPasswordResetAction, resetPasswordAction,
} from "@/app/actions/auth";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const errText = (d: Dictionary, key?: string): string => {
  const e = d.auth.errors as Record<string, string>;
  const map: Record<string, string> = {
    invalidCredentials: e.invalidCredentials,
    emailExists: e.emailExists,
    weakPassword: e.weakPassword,
    rateLimited: e.rateLimited,
    passwordMatch: d.account.passwordMismatch,
    resetInvalid: d.auth.resetInvalid,
    invalid: e.invalidCredentials,
  };
  return (key && (map[key] ?? e[key])) || d.common.error;
};

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

export function LoginForm({ d, next }: { d: Dictionary; next?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState(loginAction, { ok: false } as { ok: boolean; error?: string; redirect?: string });

  useEffect(() => {
    if (state.ok) {
      toast(locale === "ar" ? "تم تسجيل الدخول" : "Welcome back", "success");
      router.push(state.redirect ?? `/${locale}/account`);
      router.refresh();
    } else if (state.error) {
      toast(errText(d, state.error), "error");
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} className="space-y-4" data-testid="login-form">
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="locale" value={locale} />
      <Field label={d.auth.email}>
        <input name="email" type="email" required className="input" autoComplete="email" dir="ltr" />
      </Field>
      <Field label={d.auth.password}>
        <input name="password" type="password" required className="input" autoComplete="current-password" dir="ltr" />
      </Field>
      <div className="flex items-center justify-between">
        <Link href={`/${locale}/forgot-password`} className="text-xs font-semibold text-brand-600 hover:text-brand-700">
          {d.auth.forgotPassword}
        </Link>
      </div>
      <button type="submit" disabled={pending} className="btn-primary w-full" data-testid="login-submit">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.auth.signIn}
      </button>
      <p className="text-center text-sm text-charcoal-500">
        {d.auth.noAccount}{" "}
        <Link href={`/${locale}/register`} className="font-semibold text-brand-600 hover:text-brand-700">
          {d.auth.signUp}
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ d }: { d: Dictionary }) {
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState(registerAction, { ok: false } as { ok: boolean; error?: string });

  useEffect(() => {
    if (state.ok) {
      toast(locale === "ar" ? "تم إنشاء حسابك بنجاح" : "Account created", "success");
      router.push(`/${locale}/account`);
      router.refresh();
    } else if (state.error) {
      toast(errText(d, state.error), "error");
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} className="space-y-4" data-testid="register-form">
      <input type="hidden" name="locale" value={locale} />
      <Field label={d.auth.fullName}>
        <input name="fullName" required minLength={3} className="input" autoComplete="name" />
      </Field>
      <Field label={d.auth.email}>
        <input name="email" type="email" required className="input" autoComplete="email" dir="ltr" />
      </Field>
      <Field label={d.auth.phone}>
        <input name="phone" type="tel" className="input" placeholder="01012345678" autoComplete="tel" dir="ltr" />
      </Field>
      <Field label={d.auth.password}>
        <input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </Field>
      <Field label={d.auth.confirmPassword}>
        <input name="confirmPassword" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </Field>
      <button type="submit" disabled={pending} className="btn-primary w-full" data-testid="register-submit">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.auth.signUp}
      </button>
      <p className="text-center text-sm text-charcoal-500">
        {d.auth.haveAccount}{" "}
        <Link href={`/${locale}/login`} className="font-semibold text-brand-600 hover:text-brand-700">
          {d.auth.signIn}
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ d }: { d: Dictionary }) {
  const locale = useLocale();
  const [state, action, pending] = useActionState(requestPasswordResetAction, { ok: false } as { ok: boolean; devLink?: string });

  if (state.ok) {
    return (
      <div className="space-y-4" data-testid="reset-sent">
        <div className="rounded-xl bg-lime-50 p-4 text-sm leading-relaxed text-lime-700">
          {d.auth.resetSent}
        </div>
        {state.devLink && (
          <div className="rounded-xl border border-sand-300 bg-sand-100 p-4 text-sm">
            <p className="mb-2 font-semibold text-sand-700">
              {locale === "ar" ? "(وضع التطوير) رابط إعادة التعيين:" : "(Dev mode) reset link:"}
            </p>
            <a href={state.devLink} className="break-all font-medium text-brand-600 underline" dir="ltr">
              {state.devLink}
            </a>
          </div>
        )}
        <Link href={`/${locale}/login`} className="btn-dark w-full">{d.auth.signIn}</Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <p className="text-sm text-charcoal-500">{d.auth.resetSubtitle}</p>
      <Field label={d.auth.email}>
        <input name="email" type="email" required className="input" autoComplete="email" dir="ltr" />
      </Field>
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.auth.resetButton}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ d, token }: { d: Dictionary; token: string }) {
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState(resetPasswordAction, { ok: false } as { ok: boolean; error?: string });

  useEffect(() => {
    if (state.ok) {
      toast(d.auth.resetSuccess, "success");
      router.push(`/${locale}/login`);
    } else if (state.error) {
      toast(errText(d, state.error), "error");
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label={d.auth.password}>
        <input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </Field>
      <Field label={d.auth.confirmPassword}>
        <input name="confirmPassword" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </Field>
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.auth.resetButton}
      </button>
    </form>
  );
}
