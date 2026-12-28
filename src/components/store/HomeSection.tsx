import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

/** Shared section header used across the homepage and listing pages. */
export function SectionHeader({ title, subtitle, href, cta }: {
  title: string; subtitle?: string; href?: string; cta?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        <h2 className="section-title">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-charcoal-500">{subtitle}</p>}
      </div>
      {href && cta && (
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
        >
          {cta}
          <ArrowRight className="hidden size-4 transition-transform group-hover:translate-x-0.5 ltr:inline rtl:hidden" />
          <ArrowLeft className="inline size-4 transition-transform group-hover:-translate-x-0.5 rtl:inline rtl:rotate-180 ltr:hidden" />
        </Link>
      )}
    </div>
  );
}
