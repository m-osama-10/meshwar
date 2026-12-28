import { MessageCircle, Mail, MapPin, Phone } from "lucide-react";
import { getStoreSettings } from "@/lib/settings";
import { ContactForm } from "@/components/store/ContactForm";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const d = getDictionary(isValidLocale(raw) ? raw : defaultLocale);
  return { title: d.pages.contact.title };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isValidLocale(raw) ? raw : defaultLocale;
  const d = getDictionary(locale);
  const settings = await getStoreSettings();

  const whatsappLink = settings.whatsapp
    ? `https://wa.me/${settings.whatsapp.replace(/^0/, "20")}`
    : null;

  return (
    <div className="container-meshwar max-w-5xl py-12 sm:py-16">
      <h1 className="text-2xl font-bold tracking-tight text-charcoal-900 sm:text-3xl">{d.pages.contact.title}</h1>
      <p className="mt-2 text-sm text-charcoal-500">{d.pages.contactForm.hours}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="card p-6 sm:p-8">
          <ContactForm d={d} />
        </div>

        <aside className="space-y-4">
          {whatsappLink && (
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-md" data-testid="contact-whatsapp">
              <span className="grid size-11 place-items-center rounded-full bg-lime-100">
                <MessageCircle className="size-5 text-lime-700" />
              </span>
              <span>
                <span className="block text-sm font-bold text-charcoal-900">{d.pages.contactForm.whatsapp}</span>
                <span className="block font-mono text-xs text-charcoal-500" dir="ltr">{settings.support_phone ?? settings.whatsapp}</span>
              </span>
            </a>
          )}
          {settings.support_email && (
            <a href={`mailto:${settings.support_email}`} className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
              <span className="grid size-11 place-items-center rounded-full bg-brand-100">
                <Mail className="size-5 text-brand-700" />
              </span>
              <span>
                <span className="block text-sm font-bold text-charcoal-900">{d.account.email}</span>
                <span className="block font-mono text-xs text-charcoal-500" dir="ltr">{settings.support_email}</span>
              </span>
            </a>
          )}
          {settings.address && (
            <div className="card flex items-start gap-4 p-5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sand-200">
                <MapPin className="size-5 text-sand-700" />
              </span>
              <span>
                <span className="block text-sm font-bold text-charcoal-900">{locale === "ar" ? "العنوان" : "Address"}</span>
                <span className="block text-xs leading-relaxed text-charcoal-500">{settings.address}</span>
              </span>
            </div>
          )}
          {settings.support_phone && (
            <div className="card flex items-center gap-4 p-5">
              <span className="grid size-11 place-items-center rounded-full bg-sand-200">
                <Phone className="size-5 text-sand-700" />
              </span>
              <span>
                <span className="block text-sm font-bold text-charcoal-900">{d.pages.contactForm.phone}</span>
                <span className="block font-mono text-xs text-charcoal-500" dir="ltr">{settings.support_phone}</span>
              </span>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
