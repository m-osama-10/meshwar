"use client";
/**
 * Minimal event-based toaster — no provider needed.
 * Call `toast(message, type)` from any client component.
 */
import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";
interface ToastItem { id: number; message: string; type: ToastType }

export function toast(message: string, type: ToastType = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("talla-toast", { detail: { message, type } }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { message: string; type: ToastType };
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-3), { id, message: detail.message, type: detail.type }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3500);
    };
    window.addEventListener("talla-toast", handler);
    return () => window.removeEventListener("talla-toast", handler);
  }, []);

  return (
    <div className="fixed bottom-4 start-1/2 z-[100] flex -translate-x-1/2 rtl:translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className="animate-fade-up flex items-center gap-2 rounded-full bg-charcoal-900 px-4 py-2.5 text-sm font-medium text-ivory shadow-lg"
        >
          {t.type === "success" && <CheckCircle2 className="size-4 text-lime-500" />}
          {t.type === "error" && <AlertCircle className="size-4 text-coral-500" />}
          {t.type === "info" && <Info className="size-4 text-brand-100" />}
          <span>{t.message}</span>
          <button
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
            className="ms-1 rounded-full p-0.5 hover:bg-white/10" aria-label="dismiss"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
