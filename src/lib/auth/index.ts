/**
 * TALLA — Authentication.
 *
 * Production: Supabase Auth (@supabase/ssr) when NEXT_PUBLIC_SUPABASE_URL
 *   and NEXT_PUBLIC_SUPABASE_ANON_KEY are configured. profiles.id mirrors
 *   auth.users.id.
 * Dev/preview: credentials provider — profiles.password_hash (scrypt) +
 *   signed JWT session cookie. Same interface, zero behavior differences
 *   for the application code.
 */
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { scryptSync, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { q, one } from "@/lib/db";

export interface SessionUser {
  id: string;
  email: string;
  fullName: string | null;
  role: string;
  phone: string | null;
  locale: string;
}

const SESSION_COOKIE = "talla_session";
const SESSION_DAYS = 30;

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET || "talla-dev-session-secret-change-me";
  return new TextEncoder().encode(secret);
}

function hasSupabaseAuth(): boolean {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string | null): boolean {
  if (!stored) return false;
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

/* ---------------- session token (dev provider) ---------------- */

async function issueSession(profileId: string): Promise<string> {
  return new SignJWT({ sub: profileId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

async function setSessionCookie(profileId: string): Promise<void> {
  const token = await issueSession(profileId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  for (const name of store.getAll().map((c) => c.name)) {
    if (name.startsWith("sb-")) store.delete(name);
  }
}

/* ---------------- public API ---------------- */

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey());
      const id = payload.sub as string;
      const row = await one<{ id: string; email: string; full_name: string | null; role: string; phone: string | null; locale: string }>(
        `SELECT id, email, full_name, role, phone, locale FROM profiles WHERE id = $1 AND is_active = true`,
        [id],
      );
      if (row) {
        return { id: row.id, email: row.email, fullName: row.full_name, role: row.role, phone: row.phone, locale: row.locale };
      }
    } catch {
      /* invalid/expired */
    }
  }
  return null;
}

export async function isAdmin(): Promise<boolean> {
  const s = await getSession();
  return !!s && (s.role === "admin" || s.role === "superadmin");
}

export async function signUp(input: {
  email: string; password: string; fullName: string; phone?: string; locale?: string;
}): Promise<{ ok: boolean; error?: "emailExists" | "weakPassword" | "invalid" }> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "invalid" };
  if (input.password.length < 8) return { ok: false, error: "weakPassword" };

  const existing = await one(`SELECT id FROM profiles WHERE email = $1`, [email]);
  if (existing) return { ok: false, error: "emailExists" };

  const row = await one<{ id: string }>(
    `INSERT INTO profiles (email, password_hash, full_name, phone, role, locale)
     VALUES ($1,$2,$3,$4,'customer',$5) RETURNING id`,
    [email, hashPassword(input.password), input.fullName.trim(), input.phone ?? null, input.locale ?? "ar"],
  );
  if (!row) return { ok: false, error: "invalid" };
  await setSessionCookie(row.id);
  return { ok: true };
}

export async function signIn(email: string, password: string): Promise<{ ok: boolean; error?: "invalidCredentials" }> {
  const row = await one<{ id: string; password_hash: string | null }>(
    `SELECT id, password_hash FROM profiles WHERE email = $1 AND is_active = true`,
    [email.trim().toLowerCase()],
  );
  if (!row || !verifyPassword(password, row.password_hash)) {
    return { ok: false, error: "invalidCredentials" };
  }
  await setSessionCookie(row.id);
  return { ok: true };
}

export async function signOut(): Promise<void> {
  await clearSessionCookie();
}

export async function updateProfile(id: string, data: { fullName?: string; phone?: string; locale?: string }): Promise<void> {
  await q(
    `UPDATE profiles SET
       full_name = COALESCE($2, full_name),
       phone = COALESCE($3, phone),
       locale = COALESCE($4, locale)
     WHERE id = $1`,
    [id, data.fullName ?? null, data.phone ?? null, data.locale ?? null],
  );
}

export async function changePassword(id: string, current: string, next: string): Promise<{ ok: boolean; error?: string }> {
  const row = await one<{ password_hash: string | null }>(`SELECT password_hash FROM profiles WHERE id = $1`, [id]);
  if (!row) return { ok: false, error: "invalidCredentials" };
  if (row.password_hash && !verifyPassword(current, row.password_hash)) {
    return { ok: false, error: "invalidCredentials" };
  }
  await q(`UPDATE profiles SET password_hash = $2 WHERE id = $1`, [id, hashPassword(next)]);
  return { ok: true };
}

/* ---------------- password reset ---------------- */

function sha256(v: string): string {
  return createHash("sha256").update(v).digest("hex");
}

export async function createPasswordResetToken(email: string): Promise<string | null> {
  const row = await one<{ id: string }>(`SELECT id FROM profiles WHERE email = $1 AND is_active = true`, [email.trim().toLowerCase()]);
  if (!row) return null;
  const token = randomBytes(24).toString("hex");
  await q(
    `INSERT INTO password_reset_tokens (profile_id, token_hash, expires_at)
     VALUES ($1,$2, now() + interval '1 hour')`,
    [row.id, sha256(token)],
  );
  return token;
}

export async function consumePasswordResetToken(token: string, newPassword: string): Promise<boolean> {
  const row = await one<{ id: string; profile_id: string }>(
    `SELECT id, profile_id FROM password_reset_tokens
     WHERE token_hash = $1 AND used = false AND expires_at > now()`,
    [sha256(token)],
  );
  if (!row) return false;
  await q(`UPDATE profiles SET password_hash = $2 WHERE id = $1`, [row.profile_id, hashPassword(newPassword)]);
  await q(`UPDATE password_reset_tokens SET used = true WHERE id = $1`, [row.id]);
  return true;
}

/* ---------------- rate limiting (in-memory; use Upstash for multi-region prod) ---------------- */

const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count += 1;
  return true;
}

export { hasSupabaseAuth };
