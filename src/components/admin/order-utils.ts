import { GOVERNORATES } from "@/lib/i18n/config";
import { cx, formatDateTime, formatEGP } from "@/lib/format";

export { cx, formatDateTime, formatEGP };

export function governorateLabel(id: string, locale: string): string {
  const g = GOVERNORATES.find((g) => g.id === id);
  return g ? g[locale === "ar" ? "ar" : "en"] : id;
}
