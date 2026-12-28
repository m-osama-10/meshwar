"use client";
/** Account profile form + password change form. */
import { useActionState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { updateProfileAction, changePasswordAction } from "@/app/actions/account";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function ProfileForm({ d, fullName, phone, email }: { d: Dictionary; fullName: string; phone: string; email: string }) {
  const locale = useLocale();
  const [state, action, pending] = useActionState(updateProfileAction, { ok: false } as { ok: boolean; error?: string });

  useEffect(() => {
    if (state.ok) toast(d.account.saved, "success");
    else if (state.error) toast(locale === "ar" ? "تحقق من البيانات المدخلة" : "Check the entered data", "error");
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} className="space-y-4" data-testid="profile-form">
      <input type="hidden" name="locale" value={locale} />
      <div>
        <label className="label">{d.account.fullName}</label>
        <input name="fullName" defaultValue={fullName} required minLength={3} className="input" data-testid="profile-name" />
      </div>
      <div>
        <label className="label">{d.account.phone}</label>
        <input name="phone" defaultValue={phone} className="input" placeholder="01012345678" dir="ltr" />
      </div>
      <div>
        <label className="label">{d.account.email}</label>
        <input value={email} disabled className="input bg-charcoal-100" dir="ltr" />
        <p className="mt-1 text-[11px] text-charcoal-400">{d.account.emailNoEdit}</p>
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.common.save}
      </button>
    </form>
  );
}

export function PasswordForm({ d }: { d: Dictionary }) {
  const locale = useLocale();
  const [state, action, pending] = useActionState(changePasswordAction, { ok: false } as { ok: boolean; error?: string });

  useEffect(() => {
    if (state.ok) {
      toast(locale === "ar" ? "تم تغيير كلمة المرور" : "Password changed", "success");
      (document.getElementById("password-form") as HTMLFormElement)?.reset();
    } else if (state.error) {
      const msgs: Record<string, string> = {
        weakPassword: d.auth.errors.weakPassword,
        passwordMatch: d.account.passwordMismatch,
        invalidCredentials: d.auth.errors.invalidCredentials,
      };
      toast(msgs[state.error] ?? d.common.error, "error");
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} id="password-form" className="space-y-4">
      <div>
        <label className="label">{d.account.currentPassword}</label>
        <input name="currentPassword" type="password" required className="input" autoComplete="current-password" dir="ltr" />
      </div>
      <div>
        <label className="label">{d.account.newPassword}</label>
        <input name="newPassword" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </div>
      <div>
        <label className="label">{d.account.confirmPassword}</label>
        <input name="confirmPassword" type="password" required minLength={8} className="input" autoComplete="new-password" dir="ltr" />
      </div>
      <button type="submit" disabled={pending} className="btn-dark">
        {pending ? <Loader2 className="size-4 animate-spin" /> : d.account.changePassword}
      </button>
    </form>
  );
}
