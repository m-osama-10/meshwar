import { Star } from "lucide-react";
import { cx, formatEGP } from "@/lib/format";
import type { Locale } from "@/lib/i18n/config";

export function StarRating({ value, count, size = "sm", className }: {
  value: number; count?: number; size?: "sm" | "md"; className?: string;
}) {
  const s = size === "md" ? "size-4" : "size-3.5";
  return (
    <span className={cx("inline-flex items-center gap-1", className)} aria-label={`${value}/5`}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            className={cx(s, i <= Math.round(value) ? "fill-sand-600 text-sand-600" : "fill-charcoal-200 text-charcoal-200")}
          />
        ))}
      </span>
      {count != null && count > 0 && <span className="text-xs text-charcoal-500">({count})</span>}
    </span>
  );
}

export function PriceTag({ regular, sale, locale, size = "md" }: {
  regular: number; sale?: number | null; locale: Locale; size?: "sm" | "md" | "lg";
}) {
  const hasSale = sale != null && sale < regular;
  const discount = hasSale ? Math.round(((regular - sale!) / regular) * 100) : 0;
  const textSize = size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <span className="inline-flex items-baseline gap-2">
      <span className={cx("price-num font-bold", hasSale ? "text-coral-600" : "text-charcoal-900", textSize)}>
        {formatEGP(hasSale ? sale! : regular, locale)}
      </span>
      {hasSale && (
        <>
          <span className={cx("price-num text-charcoal-400 line-through", size === "lg" ? "text-sm" : "text-xs")}>
            {formatEGP(regular, locale)}
          </span>
          {size !== "sm" && <span className="badge-coral">-{discount}%</span>}
        </>
      )}
    </span>
  );
}

export function QuantityInput({ value, onChange, max = 20, disabled }: {
  value: number; onChange: (v: number) => void; max?: number; disabled?: boolean;
}) {
  return (
    <div className="inline-flex h-11 items-center rounded-full border border-charcoal-200 bg-white" data-testid="quantity-input">
      <button
        type="button" disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        className="grid size-11 place-items-center text-lg text-charcoal-700 disabled:opacity-30 hover:text-charcoal-900"
        aria-label="-"
      >−</button>
      <span className="price-num w-8 text-center text-sm font-semibold">{value}</span>
      <button
        type="button" disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className="grid size-11 place-items-center text-lg text-charcoal-700 disabled:opacity-30 hover:text-charcoal-900"
        aria-label="+"
      >+</button>
    </div>
  );
}

export function EmptyState({ icon, title, hint, action }: {
  icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-charcoal-200 bg-white/60 px-6 py-16 text-center">
      {icon && <div className="text-charcoal-300">{icon}</div>}
      <h3 className="text-lg font-bold text-charcoal-900">{title}</h3>
      {hint && <p className="max-w-sm text-sm text-charcoal-500">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="space-y-3">
      <div className="skeleton aspect-[3/4] w-full" />
      <div className="skeleton h-4 w-3/4" />
      <div className="skeleton h-4 w-1/3" />
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}
