import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isValidLocale, defaultLocale } from "@/lib/i18n/config";

export default function LocaleNotFound() {
  // not-found pages can't read params — detect from headers is overkill;
  // render bilingual content (Arabic default per brand).
  void getDictionary; void isValidLocale; void defaultLocale;
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 py-16">
      <div className="text-center">
        <Logo variant="combined" size="md" className="mb-8 !items-center" />
        <p className="text-6xl font-bold text-charcoal-300">404</p>
        <h1 className="mt-4 text-xl font-bold text-charcoal-900">
          الصفحة غير موجودة — Page not found
        </h1>
        <p className="mt-2 text-sm text-charcoal-500">
          الرابط الذي طلبته غير موجود أو تم نقله.
          <br />
          The page you requested doesn&apos;t exist or has moved.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/ar/shop" className="btn-primary">تسوق</Link>
          <Link href="/en/shop" className="btn-outline">Shop</Link>
        </div>
      </div>
    </div>
  );
}
