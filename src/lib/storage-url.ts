/**
 * TALLA — client-safe storage URL resolution.
 * (Split from storage.ts so client components can import it without
 * pulling node:fs / sharp into the browser bundle.)
 */

export const BUCKETS = ["products", "banners", "avatars", "site"] as const;
export type Bucket = (typeof BUCKETS)[number];

function supabaseUrl(): string | null {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? null;
}

/** Resolve a storage path ("products/tee.webp") to a public URL. */
export function storageUrl(pathName: string | null | undefined): string | null {
  if (!pathName) return null;
  if (pathName.startsWith("http://") || pathName.startsWith("https://")) return pathName;
  if (supabaseUrl() && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    return `${supabaseUrl()}/storage/v1/object/public/${pathName}`;
  }
  return `/api/files/${pathName}`;
}
