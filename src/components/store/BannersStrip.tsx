import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getBanners } from "@/lib/catalog";
import { storageUrl } from "@/lib/storage-url";

export async function BannersStrip({ placement, locale }: { placement: string; locale: string }) {
  const banners = await getBanners(placement);
  if (!banners.length) return null;
  return (
    <div className="container-meshwar pt-8 sm:pt-10">
      <div className="space-y-5">
        {banners.map((b) => (
          <Link
            key={b.id}
            href={`/${locale}${(b.cta_url ?? "/shop").replace(/^\/(ar|en)/, "")}`}
            className="group relative flex min-h-44 items-center overflow-hidden rounded-2xl bg-sand-500"
          >
            {b.image_path && (
              <Image src={storageUrl(b.image_path) ?? ""} alt="" fill sizes="100vw" className="object-cover opacity-35 transition-transform duration-700 group-hover:scale-105" />
            )}
            <div className="relative z-10 p-8 text-charcoal-900 sm:p-10">
              <h2 className="text-xl font-bold sm:text-2xl">{locale === "ar" ? b.title_ar : b.title_en}</h2>
              <p className="mt-1 text-sm text-charcoal-800/80">{locale === "ar" ? b.subtitle_ar : b.subtitle_en}</p>
              {(locale === "ar" ? b.cta_label_ar : b.cta_label_en) && (
                <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-charcoal-900 px-5 py-2 text-xs font-bold text-ivory">
                  {locale === "ar" ? b.cta_label_ar : b.cta_label_en}
                  <ArrowRight className="size-3.5 rtl:rotate-180" />
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
