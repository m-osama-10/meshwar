"use client";
import { useState, useTransition } from "react";
import { Loader2, Mail, Check } from "lucide-react";
import { subscribeNewsletter } from "@/app/actions/engagement";
import { toast } from "@/components/ui/Toaster";

export function NewsletterForm({
  locale, compact = false, hint,
}: {
  locale: string; compact?: boolean; hint?: string;
}) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const messages = {
    ar: {
      placeholder: "بريدك الإلكتروني",
      button: "اشترك",
      success: "تم! أهلاً بك في الدائرة.",
      duplicate: "هذا البريد مشترك بالفعل.",
      invalid: "برجاء إدخال بريد إلكتروني صحيح.",
    },
    en: {
      placeholder: "Your email address",
      button: "Subscribe",
      success: "You're in! Welcome to the circle.",
      duplicate: "This email is already subscribed.",
      invalid: "Please enter a valid email address.",
    },
  }[locale === "ar" ? "ar" : "en"];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await subscribeNewsletter(email, locale);
      if (!result.ok) { toast(messages.invalid, "error"); return; }
      if (result.duplicate) { toast(messages.duplicate, "info"); return; }
      setDone(true);
      toast(messages.success);
      setEmail("");
    });
  }

  if (done) {
    return (
      <div className="flex items-center gap-2 rounded-full bg-lime-100 px-4 py-3 text-sm font-semibold text-lime-700">
        <Check className="size-4" /> {messages.success}
      </div>
    );
  }

  return (
    <div className={compact ? "max-w-sm" : "w-full max-w-md"}>
      {hint && <p className="mb-3 text-sm text-charcoal-500">{hint}</p>}
      <form onSubmit={submit} className="flex gap-2">
        <div className="relative flex-1">
          <Mail className="absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-charcoal-400" />
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder={messages.placeholder} className="input ps-10" aria-label={messages.placeholder}
          />
        </div>
        <button type="submit" disabled={pending} className="btn-dark shrink-0 !px-5">
          {pending ? <Loader2 className="size-4 animate-spin" /> : messages.button}
        </button>
      </form>
    </div>
  );
}
