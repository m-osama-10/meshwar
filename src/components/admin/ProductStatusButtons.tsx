"use client";
/** Product status quick-switch in admin list. */
import { useTransition } from "react";
import { Archive, ArchiveRestore, EyeOff, Eye } from "lucide-react";
import { setProductStatusAction } from "@/app/actions/admin";

export function ProductStatusButtons({ productId, status, labels }: {
  productId: string; status: string;
  labels: { activate: string; deactivate: string; archive: string; unarchive: string };
}) {
  const [pending, start] = useTransition();

  return (
    <div className="flex items-center gap-1.5" aria-busy={pending}>
      {(status === "active" || status === "archived") && (
        <button
          title={labels.deactivate}
          onClick={() => start(() => setProductStatusAction(productId, "inactive").then(() => undefined))}
          className="btn-ghost !p-1.5 text-sand-700 hover:bg-sand-100"
        >
          <EyeOff className="size-4" />
        </button>
      )}
      {(status === "inactive" || status === "archived") && (
        <button
          title={labels.activate}
          onClick={() => start(() => setProductStatusAction(productId, "active").then(() => undefined))}
          className="btn-ghost !p-1.5 text-lime-700 hover:bg-lime-50"
        >
          <Eye className="size-4" />
        </button>
      )}
      {status !== "archived" && (
        <button
          title={labels.archive}
          onClick={() => start(() => setProductStatusAction(productId, "archived").then(() => undefined))}
          className="btn-ghost !p-1.5 text-charcoal-400 hover:bg-charcoal-100"
        >
          <Archive className="size-4" />
        </button>
      )}
    </div>
  );
}
