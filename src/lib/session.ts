/* The admin session: a signed cookie set on sign-in and checked by src/proxy.ts on every request.
   Server only. The email, password and signing secret come from environment variables. */

export const SESSION_COOKIE = "ccadmin_session";
export const SESSION_DAYS = 7;

const enc = new TextEncoder();

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** ADMIN_EMAIL, ADMIN_PASSWORD and SESSION_SECRET, or null when any is missing. */
export function adminConfig() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const secret = process.env.SESSION_SECRET;
  return email && password && secret ? { email, password, secret } : null;
}

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** Compares two strings in constant time by comparing their HMACs. */
export async function sameSecret(a: string, b: string, secret: string) {
  const [x, y] = await Promise.all([hmac(secret, a), hmac(secret, b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** A token holding the admin email and an expiry, signed with SESSION_SECRET. */
export async function createSessionToken(email: string, secret: string) {
  const payload = b64url(enc.encode(JSON.stringify({ e: email, x: Date.now() + SESSION_DAYS * 86_400_000 })));
  return `${payload}.${b64url(await hmac(secret, payload))}`;
}

/** True when the token was signed with SESSION_SECRET, is for ADMIN_EMAIL and hasn't expired. */
export async function verifySessionToken(token: string | undefined) {
  const config = adminConfig();
  if (!token || !config) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  try {
    if (b64url(await hmac(config.secret, payload)) !== sig) return false;
    const { e, x } = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { e: string; x: number };
    return e === config.email && Date.now() < x;
  } catch {
    return false;
  }
}
