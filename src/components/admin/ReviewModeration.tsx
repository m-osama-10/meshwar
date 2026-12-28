"use client";
/** Review moderation (approve / delete). */
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { moderateReviewAction, deleteReviewAction } from "@/app/actions/admin";
import { useLocale } from "@/components/store/LocaleProvider";
import { StarRating } from "@/components/ui/primitives";
import type { Dictionary } from "@/lib/i18n/dictionaries";

interface ReviewView {
  id: string; author: string; rating: number; title: string | null; body: string | null;
  approved: boolean; date: string; product: string; slug: string;
}

export function ReviewModeration({ d, reviews }: { d: Dictionary; locale: string; reviews: ReviewView[] }) {
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="space-y-4">
      {reviews.map((r) => (
        <div key={r.id} className={`card p-5 ${r.approved ? "" : "border-sand-300 bg-sand-50/50"}`} data-testid="review-row">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold">{r.author}</span>
                <StarRating value={r.rating} />
                {!r.approved && <span className="badge-sand">{locale === "ar" ? "بانتظار الموافقة" : "Pending"}</span>}
              </div>
              <p className="mt-1 text-[11px] text-charcoal-400">
                {r.product && <a href={`/${locale}/product/${r.slug}`} target="_blank" className="font-semibold text-brand-600">{r.product}</a>}
                {" · "}
                {r.date}
              </p>
              {r.title && <p className="mt-2 text-sm font-semibold text-charcoal-800">{r.title}</p>}
              {r.body && <p className="mt-1 text-sm leading-relaxed text-charcoal-600">{r.body}</p>}
            </div>
            <div className="flex gap-1.5">
              {!r.approved && (
                <button
                  onClick={() => start(async () => { await moderateReviewAction(r.id, true); router.refresh(); })}
                  disabled={pending}
                  className="btn-ghost !p-2 text-lime-700 hover:bg-lime-50"
                  title={locale === "ar" ? "موافقة" : "Approve"}
                >
                  <Check className="size-4" />
                </button>
              )}
              <button
                onClick={() => start(async () => { await deleteReviewAction(r.id); router.refresh(); })}
                disabled={pending}
                className="btn-ghost !p-2 text-coral-600 hover:bg-coral-50"
                title={d.common.delete}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        </div>
      ))}
      {reviews.length === 0 && <p className="py-12 text-center text-sm text-charcoal-400">—</p>}
    </div>
  );
}
