import Link from "next/link";
import { cx } from "@/lib/format";

/**
 * Meshwar — مَشوار wordmark with the gold hanger mark and the tagline
 * «لبس كل مشوار». Pure typography + inline SVG (no image assets needed).
 */

function HangerMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M14.2 5.4a2.2 2.2 0 1 0-4.4 0c0 1.1.7 1.7 2.2 2.7" />
      <path d="M12 8.1 3.8 13.5a1.5 1.5 0 0 0 .9 2.8h14.6a1.5 1.5 0 0 0 .9-2.8L12 8.1Z" />
    </svg>
  );
}

export function Logo({
  variant = "combined",
  size = "md",
  light = false,
  className,
}: {
  variant?: "combined" | "ar" | "en" | "compact";
  size?: "sm" | "md" | "lg" | "xl";
  light?: boolean;
  className?: string;
}) {
  const sizes = {
    sm: { ar: "text-lg", en: "text-sm", sub: "text-[9px]", icon: "size-4" },
    md: { ar: "text-2xl", en: "text-base", sub: "text-[10px]", icon: "size-5" },
    lg: { ar: "text-4xl", en: "text-2xl", sub: "text-xs", icon: "size-7" },
    xl: { ar: "text-6xl", en: "text-4xl", sub: "text-sm", icon: "size-10" },
  }[size];
  const color = light ? "text-ivory" : "text-charcoal-900";
  const sub = light ? "text-sand-300" : "text-sand-700";
  const mark = <HangerMark className={cx(sizes.icon, "shrink-0 text-sand-700", light && "text-sand-300")} />;

  if (variant === "compact") {
    return (
      <span className={cx("inline-flex items-center gap-1.5", className)} aria-label="مشوار | Meshwar">
        {mark}
        <span className={cx(sizes.ar, "font-bold leading-none", color)}>مَشوار</span>
      </span>
    );
  }

  if (variant === "ar") {
    return (
      <span className={cx("inline-flex flex-col items-center", className)}>
        <span className={cx(sizes.ar, "font-bold leading-tight", color)}>مَشوار</span>
        <span className={cx(sizes.sub, "font-semibold leading-none", sub, size === "lg" || size === "xl" ? "mt-1.5 block" : "sr-only")}>
          لبس كل مشوار
        </span>
      </span>
    );
  }

  if (variant === "en") {
    return (
      <span className={cx("inline-flex flex-col items-center", className)}>
        <span className={cx(sizes.en, "font-bold uppercase tracking-[0.3em] leading-tight", color)}>MESHWAR</span>
        <span className={cx(sizes.sub, "font-semibold leading-none", sub, size === "lg" || size === "xl" ? "mt-1.5 block" : "sr-only")}>
          Outfits for Every Journey
        </span>
      </span>
    );
  }

  return (
    <span className={cx("inline-flex items-center gap-2", className)} aria-label="مشوار | Meshwar — لبس كل مشوار">
      {mark}
      <span className="inline-flex flex-col items-start">
        <span className={cx(sizes.ar, "font-bold leading-none", color)}>مَشوار</span>
        <span className={cx(sizes.sub, "font-semibold leading-none mt-1", sub)}>لبس كل مشوار</span>
      </span>
    </span>
  );
}

export function LogoLink({
  href,
  ...rest
}: { href?: string } & React.ComponentProps<typeof Logo>) {
  return (
    <Link href={href ?? "/"} className="inline-flex" aria-label="مشوار | Meshwar — home">
      <Logo {...rest} />
    </Link>
  );
}
