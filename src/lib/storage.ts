/**
 * TALLA — Image storage.
 *
 * Production: Supabase Storage (buckets: products, banners, avatars).
 *   Paths are stored in PostgreSQL; public URLs are resolved via
 *   NEXT_PUBLIC_SUPABASE_URL. Only service-role server code uploads.
 * Dev/preview: .dev-uploads/ dir served through /api/files/[...path]
 *   (documented fallback — never used in production).
 */
import { promises as fs } from "node:fs";
import * as path from "node:path";

export { storageUrl, BUCKETS } from "./storage-url";
export type { Bucket } from "./storage-url";
import type { Bucket } from "./storage-url";

function supabaseUrl(): string | null {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? null;
}

export function useSupabaseStorage(): boolean {
  return !!(supabaseUrl() && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY));
}

/** Local dev upload root. TALLA_STORAGE_DIR overrides it (e.g. $DATA_DIR/uploads on ZCode Sites). */
function devRoot(): string {
  return path.resolve(
    process.env.TALLA_STORAGE_DIR || path.join(process.cwd(), ".dev-uploads"),
  );
}

export interface UploadedImage {
  path: string;
  width: number;
  height: number;
  bytes: number;
}

const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export function validateImageFile(file: File): string | null {
  if (!ALLOWED.has(file.type)) return "unsupported-type";
  if (file.size > MAX_BYTES) return "too-large";
  if (file.size === 0) return "empty";
  return null;
}

/**
 * Upload an image: optimizes to WebP, generates a 400px thumbnail
 * beside it (path scheme: dir/name.webp + dir/name-thumb.webp).
 */
export async function uploadImage(
  bucket: Bucket,
  file: File,
  options: { dir?: string; maxWidth?: number; maxHeight?: number } = {},
): Promise<UploadedImage | null> {
  const err = validateImageFile(file);
  if (err) return null;

  const buffer = Buffer.from(await file.arrayBuffer());
  const sharp = (await import("sharp")).default;
  const maxWidth = options.maxWidth ?? 1600;
  const maxHeight = options.maxHeight ?? 2000;

  const webp = await sharp(buffer)
    .rotate()
    .resize(maxWidth, maxHeight, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const meta = await sharp(webp).metadata();
  const base = file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]/g, "-").toLowerCase();
  const dir = options.dir ? `${bucket}/${options.dir}` : bucket;
  const pathName = `${dir}/${Date.now()}-${base || "image"}.webp`;

  if (useSupabaseStorage()) {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(
      supabaseUrl()!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    const { error } = await admin.storage.from(bucket).upload(pathName.replace(`${bucket}/`, ""), webp, {
      contentType: "image/webp",
      upsert: true,
    });
    if (error) {
      console.error("[storage] supabase upload failed:", error.message);
      return null;
    }
    const thumb = await sharp(buffer).resize(400, null, { withoutEnlargement: true }).webp({ quality: 70 }).toBuffer();
    await admin.storage.from(bucket).upload(pathName.replace(`${bucket}/`, "").replace(".webp", "-thumb.webp"), thumb, {
      contentType: "image/webp",
      upsert: true,
    });
  } else {
    const dest = path.join(devRoot(), pathName);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, webp);
    const thumb = await sharp(buffer).resize(400, null, { withoutEnlargement: true }).webp({ quality: 70 }).toBuffer();
    await fs.writeFile(dest.replace(".webp", "-thumb.webp"), thumb);
  }

  return { path: pathName, width: meta.width ?? 0, height: meta.height ?? 0, bytes: webp.length };
}

/** Delete an image (and its thumbnail). Never throws. */
export async function deleteImage(pathName: string): Promise<void> {
  if (!pathName || pathName.startsWith("http")) return;
  try {
    if (useSupabaseStorage()) {
      const { createClient } = await import("@supabase/supabase-js");
      const admin = createClient(
        supabaseUrl()!,
        process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY!,
        { auth: { persistSession: false } },
      );
      const bucket = pathName.split("/")[0];
      await admin.storage.from(bucket).remove([
        pathName.replace(`${bucket}/`, ""),
        pathName.replace(`${bucket}/`, "").replace(".webp", "-thumb.webp"),
      ]);
    } else {
      const dest = path.join(devRoot(), pathName);
      await fs.unlink(dest).catch(() => {});
      await fs.unlink(dest.replace(".webp", "-thumb.webp")).catch(() => {});
    }
  } catch (e) {
    console.error("[storage] delete failed", e);
  }
}

/** Move a local dev file when only bytes are known (seeding). */
export async function writeDevFile(pathName: string, bytes: Buffer): Promise<void> {
  const dest = path.join(devRoot(), pathName);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.writeFile(dest, bytes);
}

export async function readDevFile(pathName: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(devRoot(), pathName));
  } catch {
    return null;
  }
}
