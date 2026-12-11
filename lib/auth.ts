/**
 * Admin login password gate.
 *
 * Password comes from the ADMIN_PASSWORD environment variable (set it in
 * Hostinger -> Environment Variables, never in code/chat). When it is not
 * set, the gate is OFF so local development keeps working unchanged;
 * on the public hosted copy it must be set, otherwise anyone who opens
 * the site can post from the connected Facebook IDs.
 *
 * Session cookie: "<expiryMs>.<hmac>" signed with ENCRYPTION_KEY
 * (falling back to the password itself). Uses Web Crypto so the same
 * code runs in Edge middleware and in route handlers.
 */

export const SESSION_COOKIE = "fb_poster_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function adminPassword(): string {
  return (process.env.ADMIN_PASSWORD || "").trim();
}

export function loginGateEnabled(): boolean {
  return adminPassword().length > 0;
}

function secret(): string {
  return (process.env.ENCRYPTION_KEY || "").trim() || adminPassword();
}

function toBase64Url(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let bin = "";
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return toBase64Url(sig);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(): Promise<string> {
  const exp = String(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  return `${exp}.${await sign(exp)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const exp = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expMs = Number(exp);
  if (!Number.isFinite(expMs) || expMs < Date.now()) return false;
  return safeEqual(sig, await sign(exp));
}

/** Constant-time-ish password check (hash both sides first). */
export async function passwordMatches(candidate: string): Promise<boolean> {
  const expected = adminPassword();
  if (!expected || !candidate) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(candidate)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return safeEqual(toBase64Url(a), toBase64Url(b));
}
