"use client";
/** Contact form → sendContactMessage (rate-limited server action). */
import { useTransition } from "react";
import { Loader2, Send } from "lucide-react";
import { useState } from "react";
import { sendContactMessage } from "@/app/actions/engagement";
import { toast } from "@/components/ui/Toaster";
import { useLocale } from "@/components/store/LocaleProvider";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export function ContactForm({ d }: { d: Dictionary }) {
  const locale = useLocale();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const ok = await sendContactMessage({
        name: form.name,
        email: form.email,
        subject: form.subject || undefined,
        message: form.message,
      });
      if (!ok) { toast(d.common.error, "error"); return; }
      setDone(true);
      toast(d.pages.contactForm.success, "success");
    });
  }

  if (done) {
    return (
      <div className="rounded-xl bg-lime-50 p-6 text-sm font-semibold text-lime-700" data-testid="contact-success">
        {d.pages.contactForm.success}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4" data-testid="contact-form">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{d.pages.contactForm.name}</label>
          <input required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" />
        </div>
        <div>
          <label className="label">{d.pages.contactForm.email}</label>
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input" dir="ltr" />
        </div>
      </div>
      <div>
        <label className="label">{d.pages.contactForm.subject} ({d.common.optional})</label>
        <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input" />
      </div>
      <div>
        <label className="label">{d.pages.contactForm.message}</label>
        <textarea required minLength={10} rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input !h-auto py-2.5" />
      </div>
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        {d.pages.contactForm.send}
      </button>
    </form>
  );
}
