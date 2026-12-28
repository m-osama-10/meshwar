export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export function isValidLocale(v: string): v is Locale {
  return (locales as readonly string[]).includes(v);
}

export function dir(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** Egypt's 27 governorates with localized names (display order roughly north → south). */
export const GOVERNORATES: { id: string; en: string; ar: string }[] = [
  { id: "cairo", en: "Cairo", ar: "القاهرة" },
  { id: "giza", en: "Giza", ar: "الجيزة" },
  { id: "alexandria", en: "Alexandria", ar: "الإسكندرية" },
  { id: "qalyubia", en: "Qalyubia", ar: "القليوبية" },
  { id: "port_said", en: "Port Said", ar: "بورسعيد" },
  { id: "suez", en: "Suez", ar: "السويس" },
  { id: "ismailia", en: "Ismailia", ar: "الإسماعيلية" },
  { id: "damietta", en: "Damietta", ar: "دمياط" },
  { id: "dakahlia", en: "Dakahlia", ar: "الدقهلية" },
  { id: "sharqia", en: "Sharqia", ar: "الشرقية" },
  { id: "monufia", en: "Monufia", ar: "المنوفية" },
  { id: "gharbia", en: "Gharbia", ar: "الغربية" },
  { id: "beheira", en: "Beheira", ar: "البحيرة" },
  { id: "kafr_el_sheikh", en: "Kafr El Sheikh", ar: "كفر الشيخ" },
  { id: "fayoum", en: "Fayoum", ar: "الفيوم" },
  { id: "beni_suef", en: "Beni Suef", ar: "بني سويف" },
  { id: "minya", en: "Minya", ar: "المنيا" },
  { id: "asyut", en: "Asyut", ar: "أسيوط" },
  { id: "sohag", en: "Sohag", ar: "سوهاج" },
  { id: "qena", en: "Qena", ar: "قنا" },
  { id: "luxor", en: "Luxor", ar: "الأقصر" },
  { id: "aswan", en: "Aswan", ar: "أسوان" },
  { id: "red_sea", en: "Red Sea", ar: "البحر الأحمر" },
  { id: "new_valley", en: "New Valley", ar: "الوادي الجديد" },
  { id: "matrouh", en: "Matrouh", ar: "مطروح" },
  { id: "north_sinai", en: "North Sinai", ar: "شمال سيناء" },
  { id: "south_sinai", en: "South Sinai", ar: "جنوب سيناء" },
];

export function governorateName(id: string, locale: Locale): string {
  const g = GOVERNORATES.find((g) => g.id === id);
  return g ? g[locale] : id;
}

/** Egyptian mobile: 010/011/012/015 + 8 digits, tolerates +20 / 20 / 0 prefixes. */
export const EGYPT_PHONE_REGEX = /^(?:\+?20)?0?(10|11|12|15)\d{8}$/;

export function normalizeEgyptPhone(raw: string): string {
  const digits = raw.replace(/[\s-]/g, "");
  const m = digits.match(EGYPT_PHONE_REGEX);
  if (!m) return raw;
  return `+20${m[1]}${digits.slice(-8)}`;
}
