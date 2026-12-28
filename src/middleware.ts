import { NextRequest, NextResponse } from "next/server";
import { locales, defaultLocale, isValidLocale } from "@/lib/i18n/config";

const LOCALE_COOKIE = "MESHWAR_LOCALE";

function detectLocale(req: NextRequest): string {
  const cookie = req.cookies.get(LOCALE_COOKIE)?.value;
  if (cookie && isValidLocale(cookie)) return cookie;
  const header = req.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const lang = part.trim().split(";")[0].toLowerCase();
    if (lang.startsWith("ar")) return "ar";
    if (lang.startsWith("en")) return "en";
  }
  return defaultLocale;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Public API routes, webhooks and Next internals pass through untouched.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname.match(/\.(svg|png|jpg|jpeg|webp|ico|txt|xml|json|woff2?)$/)
  ) {
    return NextResponse.next();
  }

  const seg = pathname.split("/")[1];

  // Root → serve detected locale directly (preview gateways require
  // a 200 at /; links still point at the canonical /{locale}/... paths)
  if (pathname === "/") {
    const locale = detectLocale(req);
    return NextResponse.rewrite(new URL(`/${locale}`, req.url));
  }

  // /admin → default locale admin
  if (seg === "admin") {
    const locale = detectLocale(req);
    return NextResponse.redirect(new URL(`/${locale}${pathname}`, req.url));
  }

  // /[locale]/... — set locale cookie, guard admin lightly (real auth server-side)
  if (seg && isValidLocale(seg)) {
    const rest = pathname.split("/").slice(2).join("/");
    const locale = seg;
    const res = NextResponse.next();

    if (req.cookies.get(LOCALE_COOKIE)?.value !== locale) {
      res.cookies.set(LOCALE_COOKIE, locale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }

    if (rest.startsWith("admin")) {
      const cookieStr = req.headers.get("cookie") ?? "";
      const hasSession =
        req.cookies.has("talla_session") ||
        cookieStr.split(";").some((c) => {
          const name = c.trim().split("=")[0] ?? "";
          return name.includes("sb-") && name.includes("auth-token");
        });
      if (!hasSession) {
        return NextResponse.redirect(new URL(`/${locale}/login?next=${encodeURIComponent(pathname)}`, req.url));
      }
    }
    return res;
  }

  // Unknown first segment → prefix locale
  const locale = detectLocale(req);
  return NextResponse.redirect(new URL(`/${locale}${pathname}`, req.url));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image).*)"],
};
