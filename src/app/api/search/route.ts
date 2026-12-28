import { NextResponse, type NextRequest } from "next/server";
import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const term = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);
  if (term.length < 2) return NextResponse.json({ results: [] });
  try {
    const rows = await q<Record<string, unknown>>(
      `SELECT p.slug, p.name_en, p.name_ar,
              (SELECT path FROM product_images pi WHERE pi.product_id = p.id
               ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_path
       FROM products p
       WHERE p.status = 'active'
         AND (p.name_en ILIKE $1 OR p.name_ar ILIKE $1 OR p.sku_base ILIKE $1
              OR EXISTS (SELECT 1 FROM product_translations pt
                         WHERE pt.product_id = p.id AND pt.name ILIKE $1))
       ORDER BY p.sales_count DESC LIMIT 6`,
      [`%${term}%`],
    );
    return NextResponse.json({ results: rows });
  } catch {
    return NextResponse.json({ results: [] });
  }
}
