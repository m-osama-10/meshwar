import { NextResponse, type NextRequest } from "next/server";
import { readDevFile } from "@/lib/storage";
import { getDb, isLocalDb } from "@/lib/db";

/**
 * Dev-only file server for local uploads (.dev-uploads/).
 * In production, images are served directly from Supabase Storage
 * public URLs and this route returns 404.
 */
const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".png": "image/png", ".avif": "image/avif", ".svg": "image/svg+xml",
};

export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!isLocalDb()) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const { path } = await params;
  const rel = path.join("/");
  if (rel.includes("..")) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  await getDb(); // ensure local storage exists
  const file = await readDevFile(rel);
  if (!file) return NextResponse.json({ error: "not-found" }, { status: 404 });

  const ext = "." + (rel.split(".").pop() ?? "").toLowerCase();
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
