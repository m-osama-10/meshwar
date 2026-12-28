import Link from "next/link";
import { Instagram, Facebook, Mail, Phone, MapPin, Banknote, CreditCard } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { NewsletterForm } from "@/components/store/NewsletterForm";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import type { StoreSettings } from "@/lib/settings";

export function Footer({
  locale, d, settings,
}: {
  locale: Locale; d: Dictionary; settings: StoreSettings;
}) {
  const year = new Date().getFullYear();
  const help = [
    { href: `/${locale}/contact`, label: d.footer.contactUs },
    { href: `/${locale}/pages/faq`, label: d.footer.faq },
    { href: `/${locale}/pages/shipping-policy`, label: d.footer.shippingPolicy },
    { href: `/${locale}/pages/returns`, label: d.footer.returnsPolicy },
  ];
  const about = [
    { href: `/${locale}/about`, label: d.footer.aboutLinks },
    { href: `/${locale}/pages/privacy`, label: d.footer.privacyPolicy },
    { href: `/${locale}/pages/terms`, label: d.footer.terms },
    { href: `/${locale}/pages/faq`, label: d.footer.faq },
  ];
  const shop = [
    { href: `/${locale}/shop`, label: d.nav.shop },
    { href: `/${locale}/new-arrivals`, label: d.nav.newArrivals },
    { href: `/${locale}/collections`, label: d.nav.collections },
    { href: `/${locale}/offers`, label: d.nav.offers },
  ];

  return (
    <footer className="mt-16 border-t border-charcoal-100 bg-ivory-dark">
      <div className="container-meshwar grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <Logo variant="combined" size="md" />
          <p className="max-w-sm text-sm leading-relaxed text-charcoal-500">{d.footer.about}</p>
          <NewsletterForm locale={locale} compact hint={d.footer.newsletterMini} />
          <div className="flex items-center gap-3 pt-1">
            {settings.instagram_url && (
              <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="btn-ghost p-2">
                <Instagram className="size-5" />
              </a>
            )}
            {settings.facebook_url && (
              <a href={settings.facebook_url} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="btn-ghost p-2">
                <Facebook className="size-5" />
              </a>
            )}
            {settings.tiktok_url && (
              <a href={settings.tiktok_url} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="btn-ghost p-2">
                <svg viewBox="0 0 24 24" className="size-5 fill-current"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 1 1-2.31-2.83v-3.5a6.37 6.37 0 1 0 5.76 6.33V7.69a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.12Z"/></svg>
              </a>
            )}
            {settings.whatsapp && (
              <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="btn-ghost p-2">
                <svg viewBox="0 0 24 24" className="size-5 fill-current"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.94L2 22l5.18-1.5A9.9 9.9 0 1 0 12.04 2Zm5.83 14.13c-.25.7-1.45 1.34-2 1.4-.5.06-1.13.09-1.82-.11-.42-.13-.96-.31-1.65-.6-2.9-1.25-4.8-4.16-4.94-4.35-.15-.2-1.18-1.57-1.18-3s.75-2.12 1.02-2.41c.26-.29.58-.36.77-.36h.55c.18 0 .42-.06.65.5.24.57.82 1.98.9 2.12.07.14.12.31.02.5-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.14-.3.3-.13.6.18.29.8 1.3 1.7 2.12 1.17 1.04 2.15 1.36 2.45 1.5.3.15.48.12.65-.07.18-.2.72-.84.91-1.13.19-.29.38-.24.64-.14.26.09 1.68.79 1.96.94.29.14.48.21.55.33.07.11.07.65-.18 1.35Z"/></svg>
              </a>
            )}
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-charcoal-900">{d.footer.shopLinks}</h3>
          <ul className="space-y-2">
            {shop.map((l) => (
              <li key={l.href}><Link href={l.href} className="text-sm text-charcoal-500 hover:text-charcoal-900">{l.label}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-charcoal-900">{d.footer.helpLinks}</h3>
          <ul className="space-y-2">
            {help.map((l) => (
              <li key={l.href}><Link href={l.href} className="text-sm text-charcoal-500 hover:text-charcoal-900">{l.label}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-charcoal-900">{d.footer.aboutLinks}</h3>
          <ul className="space-y-2">
            {about.map((l) => (
              <li key={l.href}><Link href={l.href} className="text-sm text-charcoal-500 hover:text-charcoal-900">{l.label}</Link></li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 text-sm text-charcoal-500">
            {settings.support_phone && (
              <a href={`tel:${settings.support_phone}`} className="flex items-center gap-2 hover:text-charcoal-900">
                <Phone className="size-4" /> <span dir="ltr">{settings.support_phone}</span>
              </a>
            )}
            {settings.support_email && (
              <a href={`mailto:${settings.support_email}`} className="flex items-center gap-2 hover:text-charcoal-900">
                <Mail className="size-4" /> {settings.support_email}
              </a>
            )}
            {settings.address && (
              <span className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0" /> {settings.address}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-charcoal-200/60">
        <div className="container-meshwar flex flex-col items-center justify-between gap-3 py-5 sm:flex-row">
          <p className="text-xs text-charcoal-500">{d.footer.copyright.replace("{year}", String(year))} — {d.footer.madeInEgypt}</p>
          <div className="flex items-center gap-3 text-xs text-charcoal-500">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-charcoal-200 bg-white px-3 py-1.5">
              <Banknote className="size-3.5 text-lime-700" /> {d.footer.codNote}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-charcoal-200 bg-white px-3 py-1.5">
              <CreditCard className="size-3.5 text-brand-600" /> Visa · Mastercard · Meeza
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
