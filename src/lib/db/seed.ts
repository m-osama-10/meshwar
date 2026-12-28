/**
 * Meshwar — Catalog seed (dev/demo). Idempotent via marker row.
 * Creates categories, collections, 16 products with color/size
 * variants, per-combo inventory, size charts, images (webp via
 * sharp into local dev storage), an admin user and 30 days of
 * demo orders so the dashboard has data.
 *
 * In production the same catalog can be seeded against Supabase:
 *   npm run db:seed   (see docs/supabase-setup.md)
 */
import { promises as fs } from "node:fs";
import * as path from "node:path";
import type { DbClient } from "./index";
import { isLocalDb } from "./index";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface ProductDef {
  slug: string; sku: string; nameEn: string; nameAr: string;
  descEn: string; descAr: string;
  cat: string; sub: string;
  price: number; sale?: number;
  fabricEn: string; fabricAr: string;
  careEn: string; careAr: string;
  tags: string[];
  featured?: boolean; bestseller?: boolean; newArrival?: boolean;
  colors: string[]; sizes: string[];
  collections: string[];
  chart?: "women-dress" | "men-shirt" | "kids";
}

export const PRODUCTS: ProductDef[] = [
  {
    slug: "ivory-linen-midi-dress", sku: "MSHW01",
    nameEn: "Ivory Linen Midi Dress", nameAr: "فستان كتان ميدي عاجي",
    descEn: "A breathable linen midi dress with a removable belt and side pockets. Cut to flow with every step — from morning errands to evening plans.",
    descAr: "فستان كتان ميدي مريح مع حزام قابل للفصل وجيوب جانبية. قصّة تنساب مع كل خطوة — من الشغل للسهرة.",
    cat: "women", sub: "dresses", price: 1890, sale: 1450,
    fabricEn: "100% Egyptian linen, 180gsm. Breathable, softens with every wash.",
    fabricAr: "100% كتان مصري، 180gsm. مريح وناعم أكثر مع كل غسلة.",
    careEn: "Machine wash cold, gentle cycle. Hang dry in shade. Warm iron if needed.",
    careAr: "غسيل بارد بدورة لطيفة. تجفيف بالتعليق بعيداً عن الشمس. كوي دافئ عند الحاجة.",
    tags: ["linen", "summer", "dress", "sale", "work", "travel"], featured: true, newArrival: true,
    colors: ["beige", "terracotta"], sizes: ["xs", "s", "m", "l", "xl"],
    collections: ["summer-linen", "sunset-edition"], chart: "women-dress",
  },
  {
    slug: "silk-touch-blouse", sku: "MSHW02",
    nameEn: "Silk Touch Blouse", nameAr: "بلوزة لمسة حرير",
    descEn: "A fluid blouse with a subtle sheen and pearl buttons. The piece that makes jeans look intentional.",
    descAr: "بلوزة انسيابية بلمسة لامعة خفيفة وأزرار لؤلؤ. القطعة اللي تخلّي الجينز شكله مُنسّق.",
    cat: "women", sub: "tops", price: 1250,
    fabricEn: "Silk-touch satin weave, 120gsm. Cool on skin, drapes beautifully.",
    fabricAr: "نسيج ساتان بلمسة الحرير، 120gsm. بارد على البشرة وينساب بسلاسة.",
    careEn: "Hand wash cold or dry clean. Do not wring. Cool iron inside out.",
    careAr: "غسيل يدوي بارد أو تنظيف جاف. لا تعصر. كوي بارد من الداخل.",
    tags: ["blouse", "elegant", "office", "work"], newArrival: true,
    colors: ["white", "beige"], sizes: ["xs", "s", "m", "l", "xl"],
    collections: ["city-essentials"],
  },
  {
    slug: "everyday-cotton-top", sku: "MSHW03",
    nameEn: "Everyday Cotton Top", nameAr: "توب قطن يومي",
    descEn: "The top you'll reach for daily. Mid-weight Egyptian cotton with a flattering straight cut.",
    descAr: "التوب اللي هتختاريه كل يوم. قطن مصري متوسط الثقل بقصّة مستقيمة عملية.",
    cat: "women", sub: "tops", price: 690, sale: 490,
    fabricEn: "100% combed Egyptian cotton, 200gsm. Pre-shrunk.",
    fabricAr: "100% قطن مصري ممشط، 200gsm. معالج ضد الانكماش.",
    careEn: "Machine wash cold. Tumble dry low. Reshape while damp.",
    careAr: "غسيل بارد. نشر آلي حرارة منخفضة. أعطيه شكله وهو مبلول.",
    tags: ["cotton", "basic", "sale", "daily"], bestseller: true,
    colors: ["beige", "white", "black"], sizes: ["xs", "s", "m", "l", "xl"],
    collections: ["city-essentials"],
  },
  {
    slug: "wide-leg-linen-pants", sku: "MSHW04",
    nameEn: "Wide-Leg Linen Pants", nameAr: "بنطلون كتان واسع",
    descEn: "High-waisted wide-leg pants in airy linen. Tailored enough for work, breezy enough for the coast.",
    descAr: "بنطلون واسع بخصر عالي من كتان خفيف. رسمي للشغل ومريح للبحر.",
    cat: "women", sub: "pants", price: 1150,
    fabricEn: "Washed linen blend (85% linen, 15% viscose). Airy with a soft drape.",
    fabricAr: "مزيج كتان مغسول (85% كتان، 15% فيسكوز). خفيف وينساب بسلاسة.",
    careEn: "Machine wash cold, gentle. Hang dry. Steam to refresh.",
    careAr: "غسيل بارد بدورة لطيفة. تجفيف بالتعليق. بخار للتنعيم.",
    tags: ["linen", "pants", "summer", "work", "travel"], newArrival: true,
    colors: ["beige", "black"], sizes: ["xs", "s", "m", "l", "xl", "xxl"],
    collections: ["summer-linen", "sunset-edition"], chart: "women-dress",
  },
  {
    slug: "cloud-knit-cardigan", sku: "MSHW05",
    nameEn: "Cloud Knit Cardigan", nameAr: "كارديجان سحابي",
    descEn: "An oversized cardigan in a cloud-soft knit. Corozo buttons and deep pockets.",
    descAr: "كارديجان واسع بتريكو ناعم كالسحاب. أزرار كوروزو وجيوب عميقة.",
    cat: "women", sub: "knitwear", price: 1390,
    fabricEn: "Recycled cotton-blend knit, 380gsm. Chunky but breathable.",
    fabricAr: "تريكو مخلوط بقطن معاد تدويره، 380gsm. سميك ومريح في نفس الوقت.",
    careEn: "Hand wash cold, dry flat. Do not hang.",
    careAr: "غسيل يدوي بارد، تجفيف أفقي. لا تعلقه.",
    tags: ["knit", "cardigan", "cozy", "daily", "travel"], featured: true,
    colors: ["beige", "grey"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["city-essentials"],
  },
  {
    slug: "pleated-midi-skirt", sku: "MSHW06",
    nameEn: "Pleated Midi Skirt", nameAr: "جيبة بليسيه ميدي",
    descEn: "Crisp knife pleats with an elastic waistband that moves when you do.",
    descAr: "بليسيه دقيق مع خصر مطاطي بيتحرك معاكي.",
    cat: "women", sub: "skirts", price: 980, sale: 740,
    fabricEn: "Recycled polyester twill, 150gsm. Holds pleats wash after wash.",
    fabricAr: "تويل بوليستر معاد تدويره، 150gsm. يحافظ على البليسيه بعد كل غسلة.",
    careEn: "Machine wash cold. Hang dry. No ironing needed.",
    careAr: "غسيل بارد. تجفيف بالتعليق. مش محتاجة كوي.",
    tags: ["skirt", "pleated", "sale", "work", "daily"],
    colors: ["navy", "black"], sizes: ["xs", "s", "m", "l", "xl"],
    collections: ["sunset-edition"],
  },
  {
    slug: "oxford-cotton-shirt", sku: "MSHM01",
    nameEn: "Oxford Cotton Shirt", nameAr: "قميص أكسفورد قطن",
    descEn: "A proper oxford with a soft collar and mother-of-pearl buttons. Smart without trying.",
    descAr: "أكسفورد محترم بياقة ناعمة وأزرار صدف. شيك من غير تكلف.",
    cat: "men", sub: "shirts", price: 1190,
    fabricEn: "Yarn-dyed oxford cotton, 160gsm. Softens over time.",
    fabricAr: "قطن أكسفورد مصبوغ بالخيط، 160gsm. بينعّم مع الوقت.",
    careEn: "Machine wash cold. Hang dry. Warm iron.",
    careAr: "غسيل بارد. تجفيف بالتعليق. كوي دافئ.",
    tags: ["shirt", "oxford", "office", "work", "travel"], bestseller: true,
    colors: ["white", "light-blue"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["city-essentials"], chart: "men-shirt",
  },
  {
    slug: "heavyweight-tee", sku: "MSHM02",
    nameEn: "Heavyweight Tee", nameAr: "تيشيرت قطن ثقيل",
    descEn: "A structured 240gsm tee with a boxy fit and ribbed collar that keeps its shape.",
    descAr: "تيشيرت 240gsm بتركيبة ثابتة وقصّة مربعة بياقة مضلعة مش بتتشد.",
    cat: "men", sub: "tshirts", price: 540, sale: 390,
    fabricEn: "240gsm ring-spun cotton. Garment-dyed for depth.",
    fabricAr: "قطن رينغ-سبن 240gsm. مصبوغ بعد الخياطة لألوان أعمق.",
    careEn: "Machine wash cold. Tumble dry low.",
    careAr: "غسيل بارد. نشر آلي حرارة منخفضة.",
    tags: ["tee", "basic", "sale", "daily", "travel"], bestseller: true,
    colors: ["black", "white", "olive"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["city-essentials"],
  },
  {
    slug: "tailored-chino", sku: "MSHM03",
    nameEn: "Tailored Chino", nameAr: "بنطلون شينو",
    descEn: "A clean tapered chino with hidden comfort stretch and a garment-washed finish.",
    descAr: "شينو نحيف الأطراف بمرونة مخفية ولمسة غسيل نهائية.",
    cat: "men", sub: "pants", price: 1090,
    fabricEn: "Cotton twill with 2% elastane, 280gsm. Garment washed.",
    fabricAr: "تويل قطن مع 2% إيلاستان، 280gsm. مغسول بعد الخياطة.",
    careEn: "Machine wash cold. Tumble dry low. Warm iron.",
    careAr: "غسيل بارد. نشر آلي حرارة منخفضة. كوي دافئ.",
    tags: ["chino", "pants", "work", "daily", "travel"],
    colors: ["beige", "navy"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["city-essentials"],
  },
  {
    slug: "navy-overshirt", sku: "MSHM04",
    nameEn: "Navy Overshirt", nameAr: "قميص جاكيت كحلي",
    descEn: "The layer that works all year. Brushed twill overshirt with twin chest pockets.",
    descAr: "الطبقة اللي تنفع طول السنة. قميص جاكيت تويل ناعم بجيبين على الصدر.",
    cat: "men", sub: "outerwear", price: 1490,
    fabricEn: "Brushed cotton twill, 300gsm. Softens beautifully.",
    fabricAr: "تويل قطن مُنعّم، 300gsm. بينعّم مع الاستخدام.",
    careEn: "Machine wash cold. Hang dry.",
    careAr: "غسيل بارد. تجفيف بالتعليق.",
    tags: ["overshirt", "layer", "travel", "work"], featured: true, newArrival: true,
    colors: ["navy", "beige"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["sunset-edition"], chart: "men-shirt",
  },
  {
    slug: "pique-polo", sku: "MSHM05",
    nameEn: "Pique Polo", nameAr: "بولو بيكيه",
    descEn: "A pique polo with a tipped collar — weekend-ready, office-acceptable.",
    descAr: "بولو بيكيه بياقة كلاسيكية — مناسب للويكند والشغل.",
    cat: "men", sub: "tshirts", price: 740,
    fabricEn: "Cotton pique, 220gsm. Two-button placket.",
    fabricAr: "قطن بيكيه، 220gsm. رقبة بزرين.",
    careEn: "Machine wash cold. Reshape collar while damp.",
    careAr: "غسيل بارد. أعطِ الياقة شكلها وهو مبلول.",
    tags: ["polo", "cotton", "work", "daily"],
    colors: ["olive", "navy", "white"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["city-essentials"],
  },
  {
    slug: "essential-hoodie", sku: "MSHM06",
    nameEn: "Essential Hoodie", nameAr: "هودي أساسي",
    descEn: "A mid-weight hoodie with a double-layer hood and kangaroo pocket. No logos, just comfort.",
    descAr: "هودي متوسط الثقل بقبعة مزدوجة وجيب أمامي. بدون لوجوهات، مجرد راحة.",
    cat: "men", sub: "outerwear", price: 1290,
    fabricEn: "Brushed fleece cotton blend, 350gsm. Ribbed cuffs.",
    fabricAr: "فليس قطني مُنعّم، 350gsm. أكمام مضلعة.",
    careEn: "Machine wash cold inside out. Tumble dry low.",
    careAr: "غسيل بارد من الداخل للخارج. نشر آلي حرارة منخفضة.",
    tags: ["hoodie", "winter", "daily", "travel"], newArrival: true,
    colors: ["grey", "black"], sizes: ["s", "m", "l", "xl", "xxl"],
    collections: ["sunset-edition"],
  },
  {
    slug: "kids-cotton-tee", sku: "MSHK01",
    nameEn: "Kids Cotton Tee", nameAr: "تيشيرت أطفال قطن",
    descEn: "Soft, tag-free cotton tee that survives everything kids do.",
    descAr: "تيشيرت قطن ناعم بدون برشوات يتحمّل كل حاجة الأطفال بيعملوها.",
    cat: "kids", sub: "boys", price: 320,
    fabricEn: "100% ring-spun cotton, 180gsm. Tag-free neck print.",
    fabricAr: "100% قطن رينغ-سبن، 180gsm. بدون برشوات.",
    careEn: "Machine wash warm. Tumble dry low.",
    careAr: "غسيل دافئ. نشر آلي حرارة منخفضة.",
    tags: ["kids", "basic", "daily"],
    colors: ["white", "beige"], sizes: ["2y-3y", "4y-5y", "6y-7y", "8y-9y", "10y-11y"],
    collections: ["little-meshwar"],
  },
  {
    slug: "terracotta-kids-dress", sku: "MSHK02",
    nameEn: "Terracotta Kids Dress", nameAr: "فستان أطفال طيني",
    descEn: "A twirl-approved cotton dress with puff sleeves and pockets for treasures.",
    descAr: "فستان قطن بيوقف لعرض الحركات بأكمام منفوخة وجيوب للكنوز.",
    cat: "kids", sub: "girls", price: 480, sale: 360,
    fabricEn: "Cotton poplin, 130gsm. Soft-washed.",
    fabricAr: "بوبلين قطن، 130gsm. مغسول لنعومة أكثر.",
    careEn: "Machine wash warm. Hang dry.",
    careAr: "غسيل دافئ. تجفيف بالتعليق.",
    tags: ["kids", "dress", "sale", "daily"], bestseller: true,
    colors: ["terracotta", "navy"], sizes: ["2y-3y", "4y-5y", "6y-7y", "8y-9y", "10y-11y"],
    collections: ["little-meshwar", "sunset-edition"],
  },
  {
    slug: "kids-chino-shorts", sku: "MSHK03",
    nameEn: "Kids Chino Shorts", nameAr: "شورت أطفال شينو",
    descEn: "Adjustable-waist chino shorts that grow with them.",
    descAr: "شورت شينو بخصر قابل للتعديل بينمو معاهم.",
    cat: "kids", sub: "boys", price: 340,
    fabricEn: "Cotton twill, 240gsm. Adjustable inner waistband.",
    fabricAr: "تويل قطن، 240gsm. خصر داخلي قابل للتعديل.",
    careEn: "Machine wash warm. Tumble dry low.",
    careAr: "غسيل دافئ. نشر آلي حرارة منخفضة.",
    tags: ["kids", "shorts", "daily"],
    colors: ["beige", "navy"], sizes: ["2y-3y", "4y-5y", "6y-7y", "8y-9y", "10y-11y"],
    collections: ["little-meshwar"],
  },
  {
    slug: "kids-bomber-jacket", sku: "MSHK04",
    nameEn: "Kids Bomber Jacket", nameAr: "جاكيت أطفال بومبر",
    descEn: "A lightweight bomber with ribbed trims and a zipper guard for little fingers.",
    descAr: "بومبر خفيف بأطراف مضلعة وحماية سحّاب للصوابع الصغيرة.",
    cat: "kids", sub: "boys", price: 720,
    fabricEn: "Quilted cotton shell, 260gsm. Lined body.",
    fabricAr: "قشرة قطن مبطنة، 260gsm. البطن مبطّن.",
    careEn: "Machine wash cold. Hang dry.",
    careAr: "غسيل بارد. تجفيف بالتعليق.",
    tags: ["kids", "jacket", "daily", "travel"], featured: true,
    colors: ["navy", "olive"], sizes: ["4y-5y", "6y-7y", "8y-9y", "10y-11y"],
    collections: ["little-meshwar"],
  },
];

const SIZE_CHARTS: Record<string, Array<{ size: string; chest: number; waist: number; length?: number; shoulder?: number; hip?: number }>> = {
  "women-dress": [
    { size: "XS", chest: 80, waist: 62, hip: 88, length: 122 },
    { size: "S", chest: 84, waist: 66, hip: 92, length: 123 },
    { size: "M", chest: 88, waist: 70, hip: 96, length: 124 },
    { size: "L", chest: 94, waist: 76, hip: 102, length: 125 },
    { size: "XL", chest: 100, waist: 82, hip: 108, length: 126 },
    { size: "XXL", chest: 106, waist: 88, hip: 114, length: 127 },
  ],
  "men-shirt": [
    { size: "S", chest: 100, shoulder: 43, length: 68, waist: 92 },
    { size: "M", chest: 105, shoulder: 45, length: 70, waist: 97 },
    { size: "L", chest: 110, shoulder: 47, length: 72, waist: 102 },
    { size: "XL", chest: 115, shoulder: 49, length: 74, waist: 107 },
    { size: "XXL", chest: 120, shoulder: 51, length: 76, waist: 112 },
  ],
  kids: [
    { size: "2-3Y", chest: 56, waist: 53, length: 40 },
    { size: "4-5Y", chest: 60, waist: 56, length: 44 },
    { size: "6-7Y", chest: 64, waist: 59, length: 48 },
    { size: "8-9Y", chest: 68, waist: 62, length: 52 },
    { size: "10-11Y", chest: 72, waist: 65, length: 56 },
  ],
};

const CATEGORIES: { slug: string; en: string; ar: string; parent?: string; image?: string }[] = [
  { slug: "women", en: "Women", ar: "نسائي", image: "site/cat-women.jpg" },
  { slug: "men", en: "Men", ar: "رجالي", image: "site/cat-men.jpg" },
  { slug: "kids", en: "Kids", ar: "أطفال", image: "site/cat-kids.jpg" },
  { slug: "dresses", en: "Dresses", ar: "فساتين", parent: "women" },
  { slug: "tops", en: "Tops & Blouses", ar: "توبس وبلوزات", parent: "women" },
  { slug: "pants-women", en: "Pants", ar: "بنطلونات", parent: "women" },
  { slug: "skirts", en: "Skirts", ar: "جيبات", parent: "women" },
  { slug: "knitwear", en: "Knitwear", ar: "تريكو", parent: "women" },
  { slug: "shirts", en: "Shirts", ar: "قمصان", parent: "men" },
  { slug: "tshirts", en: "T-Shirts & Polos", ar: "تيشيرتات وبولو", parent: "men" },
  { slug: "pants-men", en: "Pants", ar: "بنطلونات", parent: "men" },
  { slug: "outerwear", en: "Outerwear", ar: "جاكيتات", parent: "men" },
  { slug: "girls", en: "Girls", ar: "بناتي", parent: "kids" },
  { slug: "boys", en: "Boys", ar: "أولادي", parent: "kids" },
];

const COLLECTIONS: { slug: string; en: string; ar: string; descEn: string; descAr: string; seasonal?: boolean; image?: string }[] = [
  { slug: "summer-linen", en: "Linen Line", ar: "خط الكتان", descEn: "Breathable linen for the long Egyptian summer.", descAr: "كتان مريح للصيف المصري الطويل.", seasonal: true, image: "products/w-dress-ivory" },
  { slug: "city-essentials", en: "City Essentials", ar: "أساسيات المدينة", descEn: "The everyday pieces that never miss.", descAr: "قطع اليوم اللي مش بتغلط.", image: "products/m-shirt-oxford" },
  { slug: "little-meshwar", en: "Little Meshwar", ar: "مشوار الصغار", descEn: "Comfortable, wash-proof pieces for small humans.", descAr: "قطع مريحة وتتحمّل الغسيل للصغار.", image: "products/k-dress-terracotta" },
  { slug: "sunset-edition", en: "Sunset Edition", ar: "إصدار الغروب", descEn: "Warm tones for golden-hour plans.", descAr: "ألوان دافئة لموعد الغروب.", seasonal: true, image: "products/w-pants-linen" },
];

/** Deterministic pseudo-random stock from SKU string (stable across reseeds) */
function stockFor(sku: string): number {
  let h = 0;
  for (let i = 0; i < sku.length; i++) h = (h * 31 + sku.charCodeAt(i)) >>> 0;
  const v = h % 28; // 0..27
  return v < 3 ? 0 : v; // a few zero-stock combos to demo availability
}

const ZERO_STOCK = new Set(["MSHW01-BEIGE-XS", "MSHM02-OLIVE-XXL", "MSHK02-NAVY-6Y-7Y"]);

/** product slug → file name (without extension) under db/seed-images/products/ */
const PRODUCT_IMAGE_FILES: Record<string, string> = {
  "ivory-linen-midi-dress": "w-dress-ivory",
  "silk-touch-blouse": "w-blouse-silk",
  "everyday-cotton-top": "w-top-beige",
  "wide-leg-linen-pants": "w-pants-linen",
  "cloud-knit-cardigan": "w-knit-cardigan",
  "pleated-midi-skirt": "w-skirt-navy",
  "oxford-cotton-shirt": "m-shirt-oxford",
  "heavyweight-tee": "m-tee-black",
  "tailored-chino": "m-chino-beige",
  "navy-overshirt": "m-overshirt-navy",
  "pique-polo": "m-polo-olive",
  "essential-hoodie": "m-hoodie-grey",
  "kids-cotton-tee": "k-tee-white",
  "terracotta-kids-dress": "k-dress-terracotta",
  "kids-chino-shorts": "k-shorts-beige",
  "kids-bomber-jacket": "k-jacket-navy",
};

async function prepareImages(db: DbClient): Promise<Map<string, { path: string; width: number; height: number }>> {
  void db;
  const result = new Map<string, { path: string; width: number; height: number }>();
  const srcRoot = path.resolve(process.cwd(), "db/seed-images");
  const local = isLocalDb();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || null;
  const toStorage = !local && !!supabaseUrl && !!supabaseKey;
  if (!local && !toStorage) {
    console.warn("[seed] WARNING: remote database without Supabase storage config — seeded image paths will be null");
    return result;
  }

  let admin: { storage: { from: (b: string) => { upload: (p: string, buf: Buffer, o: Record<string, unknown>) => Promise<{ error: { message: string } | null }> } } } | null = null;
  if (toStorage) {
    const { createClient } = await import("@supabase/supabase-js");
    admin = createClient(supabaseUrl!, supabaseKey!, { auth: { persistSession: false } }) as unknown as NonNullable<typeof admin>;
  }

  const outDir = process.env.TALLA_STORAGE_DIR
    ? path.resolve(process.env.TALLA_STORAGE_DIR)
    : path.resolve(process.cwd(), ".dev-uploads");
  const sharp = (await import("sharp")).default;

  /**
   * Convert db/seed-images/<srcRel>.jpg → webp and register under key
   * `outRel`. Local dev writes to .dev-uploads/; a remote (Supabase)
   * seed uploads straight to Storage buckets. `landscape` skips the
   * tall 3:4 crop.
   */
  async function convert(srcRel: string, outRel: string, landscape = false): Promise<string | null> {
    const src = path.join(srcRoot, `${srcRel}.jpg`);
    try {
      await fs.access(src);
    } catch {
      console.warn(`[seed] missing image ${srcRel}`);
      return null;
    }
    const outPath = `${outRel}.webp`;
    const buf = landscape
      ? await sharp(src).resize(1600, null, { withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
      : await sharp(src).resize(1200, 1600, { fit: "cover", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    if (admin) {
      const slash = outPath.indexOf("/");
      const bucket = outPath.slice(0, slash);
      const objectPath = outPath.slice(slash + 1);
      const { error } = await admin.storage.from(bucket).upload(objectPath, buf, {
        contentType: "image/webp",
        upsert: true,
      });
      if (error) {
        console.error(`[seed] storage upload failed for ${outPath}:`, error.message);
        return null;
      }
    } else {
      const dest = path.join(outDir, outPath);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, buf);
    }
    const meta = await sharp(buf).metadata();
    result.set(outRel, { path: outPath, width: meta.width ?? 1200, height: meta.height ?? 1600 });
    return outPath;
  }

  // Products: read from the mapped file, register under BOTH the file key
  // (used by collections + instagram) and the product-slug key.
  for (const p of PRODUCTS) {
    const file = PRODUCT_IMAGE_FILES[p.slug] ?? p.slug;
    await convert(`products/${file}`, `products/${file}`);
    if (file !== p.slug) {
      const hit = result.get(`products/${file}`);
      if (hit) result.set(`products/${p.slug}`, hit);
    }
  }
  // Category tiles (landscape)
  for (const c of CATEGORIES) {
    if (!c.image) continue;
    const base = c.image.split("/").pop()!.replace(/\.jpg$/, "");
    await convert(`site/${base}`, `site/${base}`, true);
  }
  // Collections reference product-file keys (already converted above)
  for (const c of COLLECTIONS) {
    if (!c.image) continue;
    const file = c.image.replace(/\.jpg$/, "");
    if (!result.has(file)) await convert(file, file);
  }
  // Hero, atelier, sale + seasonal banners (landscape)
  for (const rel of ["site/hero", "site/atelier", "site/occ-daily", "site/occ-work", "site/occ-travel", "banners/sale", "banners/seasonal"]) {
    await convert(rel, rel, true);
  }
  return result;
}

export async function seedCatalog(db: DbClient): Promise<void> {
  console.log("[seed] preparing images…");
  const imgs = await prepareImages(db);
  const img = (rel: string): string | null => imgs.get(rel)?.path ?? null;

  /* Admin + demo customer (dev credentials, documented) */
  const adminPass = process.env.SEED_ADMIN_PASSWORD || "Meshwar2026!";
  const { scryptSync, randomBytes } = await import("node:crypto");
  const hash = (pw: string) => {
    const salt = randomBytes(16).toString("hex");
    return `${salt}:${scryptSync(pw, salt, 64).toString("hex")}`;
  };
  await db.query(
    `INSERT INTO profiles (email, password_hash, full_name, phone, role, locale)
     VALUES ('admin@meshwar.eg', $1, 'Meshwar Store Owner', '+201000000001', 'superadmin', 'ar')
     ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'superadmin'`,
    [hash(adminPass)],
  );
  await db.query(
    `INSERT INTO profiles (email, password_hash, full_name, phone, role, locale)
     VALUES ('sara@example.com', $1, 'Sara Ahmed', '+201200000002', 'customer', 'ar')
     ON CONFLICT (email) DO NOTHING`,
    [hash("Customer2026!")],
  );

  /* Categories */
  const catIds = new Map<string, string>();
  for (const c of CATEGORIES) {
    const parent = c.parent ? catIds.get(c.parent) : null;
    const image = c.image ? img(`site/${c.image.split("/").pop()!.replace(/\.jpg$/, "")}`) : null;
    const row = await db.query<{ id: string }>(
      `INSERT INTO categories (slug, name_en, name_ar, image_path, parent_id, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,true)
       ON CONFLICT (slug) DO UPDATE SET name_en=$2, name_ar=$3, image_path=$4, parent_id=$5
       RETURNING id`,
      [c.slug, c.en, c.ar, image, parent, CATEGORIES.indexOf(c)],
    );
    catIds.set(c.slug, row[0].id);
  }

  /* Collections */
  const colIds = new Map<string, string>();
  for (const c of COLLECTIONS) {
    const image = c.image ? img(c.image) : null;
    const row = await db.query<{ id: string }>(
      `INSERT INTO collections (slug, name_en, name_ar, description_en, description_ar, image_path,
         is_seasonal, starts_at, ends_at, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7, now() - interval '5 days', now() + interval '60 days', true, $8)
       ON CONFLICT (slug) DO UPDATE SET name_en=$2, name_ar=$3, description_en=$4, description_ar=$5,
         image_path=$6, is_seasonal=$7
       RETURNING id`,
      [c.slug, c.en, c.ar, c.descEn, c.descAr, image, !!c.seasonal, COLLECTIONS.indexOf(c)],
    );
    colIds.set(c.slug, row[0].id);
  }

  /* Colors + sizes lookup */
  const colors = await db.query<{ id: string; slug: string }>(`SELECT id, slug FROM colors`);
  const sizes = await db.query<{ id: string; slug: string }>(`SELECT id, slug FROM sizes`);
  const colorId = (slug: string) => colors.find((c) => c.slug === slug)?.id ?? null;
  const sizeId = (slug: string) => sizes.find((s) => s.slug === slug)?.id ?? null;

  /* Banners */
  const heroImg = img("site/hero");
  const saleImg = img("banners/sale");
  const seasonalImg = img("banners/seasonal");
  await db.query(`DELETE FROM banners`);
  await db.query(
    `INSERT INTO banners (placement, title_en, title_ar, subtitle_en, subtitle_ar,
      cta_label_en, cta_label_ar, cta_url, image_path, sort_order, is_active) VALUES
     ('hero', 'Outfits for every journey.', 'لبس كل مشوار.',
      'The new fall-winter collection fits every step of your day', 'تشكيلة الخريف والشتاء الجديدة تناسب كل خطوة في يومك',
      'Shop the New Collection', 'تسوّق التشكيلة الجديدة', '/new-arrivals', $1, 1, true),
     ('mid', 'Mid-Season Sale — Up to 30% off', 'تخفيضات منتصف الموسم — خصم حتى 30%',
      'Selected pieces, online only', 'قطع مختارة، أونلاين فقط',
      'Shop the Sale', 'تسوق العروض', '/offers', $2, 1, true),
     ('mid', 'The Linen Line', 'خط الكتان',
      'Breathable linen for the long summer', 'كتان مريح للصيف الطويل',
      'Discover', 'اكتشف', '/collections/summer-linen', $3, 2, true)`,
    [heroImg, saleImg, seasonalImg],
  );

  /* Instagram gallery */
  const igSources = ["products/w-dress-ivory", "products/m-tee-black", "products/w-pants-linen",
    "products/k-dress-terracotta", "products/m-polo-olive", "products/w-knit-cardigan",
    "products/k-tee-white", "products/m-overshirt-navy"];
  const igPaths = igSources.map((s) => img(s)).filter(Boolean) as string[];
  await db.query(`UPDATE store_settings SET instagram_images = $1 WHERE id = 1`, [igPaths]);

  /* Products + variants + inventory + images */
  for (const p of PRODUCTS) {
    const catId = catIds.get(p.sub) ?? catIds.get(p.cat) ?? null;
    const imagePath = img(`products/${p.slug}`);
    const prod = await db.query<{ id: string }>(
      `INSERT INTO products (slug, sku_base, name_en, name_ar, category_id, status,
         is_featured, is_bestseller, is_new_arrival, regular_price, sale_price,
         fabric_en, fabric_ar, care_en, care_ar, tags)
       VALUES ($1,$2,$3,$4,$5,'active',$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       ON CONFLICT (slug) DO UPDATE SET name_en=$3, name_ar=$4, category_id=$5,
         is_featured=$6, is_bestseller=$7, is_new_arrival=$8, regular_price=$9,
         sale_price=$10, fabric_en=$11, fabric_ar=$12, care_en=$13, care_ar=$14,
         tags=$15, updated_at=now()
       RETURNING id`,
      [p.slug, p.sku, p.nameEn, p.nameAr, catId, !!p.featured, !!p.bestseller, !!p.newArrival,
        p.price, p.sale ?? null, p.fabricEn, p.fabricAr, p.careEn, p.careAr, p.tags],
    );
    const pid = prod[0].id;

    await db.query(
      `INSERT INTO product_translations (product_id, locale, name, description)
       VALUES ($1,'en',$2,$3), ($1,'ar',$4,$5)
       ON CONFLICT (product_id, locale) DO UPDATE SET name=$2, description=$3`,
      [pid, p.nameEn, p.descEn, p.nameAr, p.descAr],
    );

    for (const col of p.collections) {
      const cid = colIds.get(col);
      if (cid) {
        await db.query(
          `INSERT INTO product_collections (product_id, collection_id)
           VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [pid, cid],
        );
      }
    }

    await db.query(`DELETE FROM product_images WHERE product_id = $1`, [pid]);
    if (imagePath) {
      await db.query(
        `INSERT INTO product_images (product_id, path, alt, is_primary, sort_order, width, height)
         VALUES ($1,$2,$3,true,0,$4,$5)`,
        [pid, imagePath, `${p.nameEn} — مشوار`, 1200, 1600],
      );
    }

    await db.query(`DELETE FROM product_variants WHERE product_id = $1`, [pid]);
    for (const color of p.colors) {
      for (const size of p.sizes) {
        const sku = `${p.sku}-${color.toUpperCase()}-${size.toUpperCase().replace("Y-", "Y")}`.replace(/-/g, "-");
        const qty = ZERO_STOCK.has(sku) ? 0 : stockFor(sku);
        const vr = await db.query<{ id: string }>(
          `INSERT INTO product_variants (product_id, sku, color_id, size_id, is_active)
           VALUES ($1,$2,$3,$4,true) RETURNING id`,
          [pid, sku, colorId(color), sizeId(size)],
        );
        await db.query(
          `INSERT INTO inventory (variant_id, on_hand, low_stock_threshold)
           VALUES ($1,$2,$3) ON CONFLICT (variant_id) DO UPDATE SET on_hand=$2`,
          [vr[0].id, qty, 3],
        );
      }
    }

    if (p.chart) {
      await db.query(
        `INSERT INTO size_charts (product_id, data) VALUES ($1,$2)
         ON CONFLICT (product_id) DO UPDATE SET data=$2`,
        [pid, SIZE_CHARTS[p.chart] as unknown as Record<string, unknown>],
      );
    }
  }

  /* Demo orders (last 30 days) for dashboard analytics — opt-in only
     (SEED_DEMO_ORDERS=true); a real store seeds a clean order book. */
  if (process.env.SEED_DEMO_ORDERS === "true") {
    await seedDemoOrders(db);
  } else {
    console.log("[seed] demo orders skipped (set SEED_DEMO_ORDERS=true to include)");
  }

  console.log("[seed] catalog seeded:", PRODUCTS.length, "products");
}

async function seedDemoOrders(db: DbClient): Promise<void> {
  const existing = await db.query<{ c: number }>(`SELECT count(*)::int AS c FROM orders`);
  if (existing[0] && existing[0].c > 0) return;

  const items = await db.query<{
    variant_id: string; product_id: string; sku: string;
    name_en: string; name_ar: string; price: string;
    color_en: string; color_ar: string; size_en: string; size_ar: string; image_path: string;
  }>(
    `SELECT pv.id AS variant_id, p.id AS product_id, pv.sku, p.name_en, p.name_ar,
            COALESCE(p.sale_price, p.regular_price) AS price,
            c.name_en AS color_en, c.name_ar AS color_ar, s.name_en AS size_en, s.name_ar AS size_ar,
            (SELECT path FROM product_images i WHERE i.product_id = p.id AND is_primary LIMIT 1) AS image_path
     FROM product_variants pv
     JOIN products p ON p.id = pv.product_id
     LEFT JOIN colors c ON c.id = pv.color_id
     LEFT JOIN sizes s ON s.id = pv.size_id
     WHERE pv.is_active`,
  );
  if (items.length === 0) return;

  const customers = [
    { name: "Sara Ahmed", email: "sara@example.com", phone: "+201200000002", gov: "cairo", city: "Nasr City" },
    { name: "Omar Khaled", email: "omar@example.com", phone: "+201100000003", gov: "alexandria", city: "Smouha" },
    { name: "Nada Mostafa", email: "nada@example.com", phone: "+201120000004", gov: "giza", city: "Zamalek" },
    { name: "Youssef Ali", email: "youssef@example.com", phone: "+201010000005", gov: "dakahlia", city: "Mansoura" },
    { name: "Mariam Hosny", email: "mariam@example.com", phone: "+201550000006", gov: "aswan", city: "Aswan City" },
  ];
  const statuses = ["delivered", "delivered", "delivered", "shipped", "processing", "confirmed", "pending", "cancelled"];
  const rates = await db.query<{ governorate: string; fee: string }>(`SELECT governorate, fee FROM shipping_rates WHERE is_enabled`);
  const sara = await db.query<{ id: string }>(`SELECT id FROM profiles WHERE email = 'sara@example.com'`);

  for (let i = 0; i < 34; i++) {
    const cust = customers[i % customers.length];
    const daysAgo = Math.floor((i * 30) / 34);
    const placedAt = `now() - interval '${daysAgo} days' - interval '${(i % 10) * 47} minutes'`;
    const status = statuses[i % statuses.length];
    const method = i % 3 === 0 ? "card" : "cod";
    const nItems = 1 + (i % 3);
    let subtotal = 0;
    const chosen: typeof items = [];
    for (let j = 0; j < nItems; j++) {
      const it = items[(i * 7 + j * 5) % items.length];
      chosen.push(it);
    }
    const qty = 1 + (i % 2);
    subtotal = chosen.reduce((s, it) => s + parseFloat(it.price) * qty, 0);
    const rate = rates.find((r) => r.governorate === cust.gov) ?? rates[0];
    const shipping = parseFloat(rate.fee);
    const discount = i % 5 === 0 ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
    const grand = subtotal - discount + shipping;
    const orderNumber = `MSW-${String(260101 + i)}-${(1000 + i).toString(36).toUpperCase().slice(0, 4)}`;
    const payStatus = status === "delivered" || status === "shipped" ? (method === "cod" ? "paid" : "paid") : (method === "card" ? "pending" : "unpaid");
    const profileId = cust.email === "sara@example.com" && sara[0] ? sara[0].id : null;

    const ord = await db.query<{ id: string }>(
      `INSERT INTO orders (order_number, profile_id, email, customer_name, phone, governorate, city,
         address_line, locale, subtotal, discount_total, shipping_fee, grand_total,
         payment_method, payment_status, status, placed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ar',$9,$10,$11,$12,$13,$14,$15, ${placedAt})
       RETURNING id`,
      [orderNumber, profileId, cust.email, cust.name, cust.phone, cust.gov, cust.city,
        `${cust.city}, Building ${10 + i}, Floor ${1 + (i % 5)}`, subtotal, discount, shipping, grand,
        method, payStatus, status],
    );
    for (const it of chosen) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, variant_id, product_name_en, product_name_ar,
           sku, color_en, color_ar, size_en, size_ar, image_path, quantity, unit_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [ord[0].id, it.product_id, it.variant_id, it.name_en, it.name_ar, it.sku,
          it.color_en, it.color_ar, it.size_en, it.size_ar, it.image_path, qty, it.price,
          parseFloat(it.price) * qty],
      );
    }
    await db.query(`INSERT INTO order_events (order_id, type, message) VALUES ($1,'created','Demo seed order')`, [ord[0].id]);
  }
}
