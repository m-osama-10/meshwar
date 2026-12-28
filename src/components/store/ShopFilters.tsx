"use client";
/**
 * Shop filters — URL-state driven (no client store needed).
 * Renders as a sticky sidebar on desktop and a slide-over on mobile.
 */
import { useState, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { X, SlidersHorizontal, Loader2 } from "lucide-react";
import { cx } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";

export interface FilterFacets {
  categories: { slug: string; name_en: string; name_ar: string; parent_id: string | null; id: string }[];
  collections: { slug: string; name_en: string; name_ar: string }[];
  colors: { slug: string; name_en: string; name_ar: string; hex: string }[];
  sizes: { slug: string; name_en: string; name_ar: string; group_name: string }[];
}

const SORTS = ["newest", "price_asc", "price_desc", "popular", "bestselling"] as const;

export function ShopFilters({
  locale, d, facets, lockedCategory,
}: {
  locale: Locale; d: Dictionary; facets: FilterFacets; lockedCategory?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const get = (k: string) => searchParams.get(k) ?? "";
  const getList = (k: string) => (searchParams.get(k) ?? "").split(",").filter(Boolean);

  function push(mutate: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(searchParams.toString());
    mutate(p);
    p.delete("page"); // any filter change resets pagination
    startTransition(() => router.push(`${pathname}?${p.toString()}`, { scroll: false }));
  }

  const toggleMulti = (key: string, value: string) =>
    push((p) => {
      const cur = new Set(getList(key));
      if (cur.has(value)) cur.delete(value); else cur.add(value);
      if (cur.size) p.set(key, [...cur].join(","));
      else p.delete(key);
    });

  const activeCount =
    getList("color").length + getList("size").length +
    (get("collection") ? 1 : 0) + (get("min") ? 1 : 0) + (get("max") ? 1 : 0) +
    (get("sale") ? 1 : 0) + (get("stock") ? 1 : 0);

  const name = (o: { name_en: string; name_ar: string }) => (locale === "ar" ? o.name_ar : o.name_en);
  const topCats = facets.categories.filter((c) => !c.parent_id);
  const subCats = (parentId: string) => facets.categories.filter((c) => c.parent_id === parentId);

  const body = (
    <div className="space-y-7">
      {/* Category */}
      {!lockedCategory && (
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.category}</h4>
          <div className="space-y-1.5">
            <button
              className={cx("block w-full text-start text-sm", !get("category") ? "font-bold text-brand-600" : "text-charcoal-600 hover:text-charcoal-900")}
              onClick={() => push((p) => p.delete("category"))}
            >
              {d.common.all}
            </button>
            {topCats.map((c) => (
              <div key={c.slug}>
                <button
                  className={cx("block w-full text-start text-sm", get("category") === c.slug ? "font-bold text-brand-600" : "text-charcoal-600 hover:text-charcoal-900")}
                  onClick={() => push((p) => p.set("category", c.slug))}
                >
                  {name(c)}
                </button>
                <div className="ms-3 mt-1 space-y-1">
                  {subCats(c.id).map((s) => (
                    <button
                      key={s.slug}
                      className={cx("block w-full text-start text-sm", get("category") === s.slug ? "font-bold text-brand-600" : "text-charcoal-500 hover:text-charcoal-900")}
                      onClick={() => push((p) => p.set("category", s.slug))}
                    >
                      {name(s)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collection */}
      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.collection}</h4>
        <div className="flex flex-wrap gap-2">
          {facets.collections.map((c) => (
            <button
              key={c.slug}
              onClick={() => push((p) => (get("collection") === c.slug ? p.delete("collection") : p.set("collection", c.slug)))}
              className={cx(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                get("collection") === c.slug
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-charcoal-200 bg-white text-charcoal-700 hover:border-charcoal-400",
              )}
            >
              {name(c)}
            </button>
          ))}
        </div>
      </div>

      {/* Color */}
      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.color}</h4>
        <div className="flex flex-wrap gap-2.5">
          {facets.colors.map((c) => (
            <button
              key={c.slug}
              title={name(c)}
              aria-label={name(c)}
              aria-pressed={getList("color").includes(c.slug)}
              onClick={() => toggleMulti("color", c.slug)}
              className={cx(
                "grid size-8 place-items-center rounded-full border-2 transition-all",
                getList("color").includes(c.slug) ? "border-brand-600 scale-110" : "border-transparent hover:border-charcoal-300",
              )}
            >
              <span className="size-6 rounded-full border border-charcoal-200 shadow-inner" style={{ backgroundColor: c.hex }} />
            </button>
          ))}
        </div>
      </div>

      {/* Size */}
      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.size}</h4>
        <div className="flex flex-wrap gap-2">
          {facets.sizes.map((s) => (
            <button
              key={s.slug}
              onClick={() => toggleMulti("size", s.slug)}
              className={cx(
                "min-w-11 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                getList("size").includes(s.slug)
                  ? "border-charcoal-900 bg-charcoal-900 text-ivory"
                  : "border-charcoal-200 bg-white text-charcoal-700 hover:border-charcoal-400",
              )}
            >
              {s.name_en}
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div>
        <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.price}</h4>
        <div className="flex items-center gap-2">
          <input
            type="number" min={0} placeholder="0" defaultValue={get("min")}
            className="input !h-10" aria-label="min"
            onBlur={(e) => push((p) => (e.target.value ? p.set("min", e.target.value) : p.delete("min")))}
            onKeyDown={(e) => { if (e.key === "Enter") { const v = (e.target as HTMLInputElement).value; push((p) => (v ? p.set("min", v) : p.delete("min"))); } }}
          />
          <span className="text-charcoal-400">—</span>
          <input
            type="number" min={0} placeholder="5000" defaultValue={get("max")}
            className="input !h-10" aria-label="max"
            onBlur={(e) => push((p) => (e.target.value ? p.set("max", e.target.value) : p.delete("max")))}
            onKeyDown={(e) => { if (e.key === "Enter") { const v = (e.target as HTMLInputElement).value; push((p) => (v ? p.set("max", v) : p.delete("max"))); } }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-charcoal-400">EGP</p>
      </div>

      {/* Availability */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-wide text-charcoal-400">{d.shop.availability}</h4>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-charcoal-700">
          <input
            type="checkbox" className="size-4 accent-brand-600" checked={get("stock") === "1"}
            onChange={() => push((p) => (get("stock") === "1" ? p.delete("stock") : p.set("stock", "1")))}
          />
          {d.shop.inStockOnly}
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-charcoal-700">
          <input
            type="checkbox" className="size-4 accent-brand-600" checked={get("sale") === "1"}
            onChange={() => push((p) => (get("sale") === "1" ? p.delete("sale") : p.set("sale", "1")))}
          />
          {d.shop.onSaleOnly}
        </label>
      </div>

      {activeCount > 0 && (
        <button
          onClick={() => startTransition(() => router.push(pathname, { scroll: false }))}
          className="text-sm font-semibold text-coral-600 hover:text-coral-700"
        >
          {d.shop.clearFilters} ({activeCount})
        </button>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile trigger */}
      <button onClick={() => setOpen(true)} className="btn-outline !py-2 lg:hidden" data-testid="filters-button">
        <SlidersHorizontal className="size-4" />
        {d.shop.filters}
        {activeCount > 0 && <span className="badge-brand">{activeCount}</span>}
      </button>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block">{body}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-charcoal-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 end-0 flex w-80 max-w-[88vw] flex-col bg-ivory shadow-2xl">
            <div className="flex items-center justify-between border-b border-charcoal-100 p-4">
              <h3 className="font-bold">{d.shop.filters}</h3>
              <div className="flex items-center gap-2">
                {pending && <Loader2 className="size-4 animate-spin text-charcoal-400" />}
                <button className="btn-ghost p-2" onClick={() => setOpen(false)} aria-label={d.common.close}>
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{body}</div>
            <div className="border-t border-charcoal-100 p-4">
              <button className="btn-primary w-full" onClick={() => setOpen(false)}>{d.common.apply}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function SortSelect({ locale, d }: { locale: Locale; d: Dictionary }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const labels: Record<string, string> = {
    newest: d.shop.sortNewest,
    price_asc: d.shop.sortPriceAsc,
    price_desc: d.shop.sortPriceDesc,
    popular: d.shop.sortPopular,
    bestselling: d.shop.sortBestSelling,
  };

  return (
    <div className="relative inline-flex items-center">
      {pending && <Loader2 className="absolute -start-6 size-4 animate-spin text-charcoal-400" />}
      <select
        aria-label={d.shop.sort}
        value={searchParams.get("sort") ?? "newest"}
        onChange={(e) => {
          const p = new URLSearchParams(searchParams.toString());
          if (e.target.value === "newest") p.delete("sort"); else p.set("sort", e.target.value);
          p.delete("page");
          startTransition(() => router.push(`${pathname}?${p.toString()}`, { scroll: false }));
        }}
        className="h-10 cursor-pointer rounded-full border border-charcoal-200 bg-white px-4 pe-8 text-sm font-medium text-charcoal-800 focus:outline-none focus:ring-2 focus:ring-brand-100"
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>{labels[s]}</option>
        ))}
      </select>
    </div>
  );
}
