// Session-cookie helpers that work in both the Node server runtime and the
// edge middleware runtime (Web Crypto only — no node:crypto, no dependencies).

export const COOKIE_NAME = "hotel_session";
export const SESSION_DAYS = 7;

export function authSecret(): string {
  return process.env.AUTH_SECRET || "dev-insecure-secret-change-me";
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmacHex(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(authSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toHex(new Uint8Array(sig));
}

// Constant-time-ish equality for equal-length hex strings.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type Session = { userId: string; role: string };

// Token shape: `${userId}.${role}.${expiresAtMs}.${hmacHex(userId.role.exp)}`.
// The role is carried in the signed token so the proxy can gate routes by role
// without a database lookup. A role change takes effect on the next sign-in.
export async function createToken(userId: string, role: string): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 86_400_000;
  const sig = await hmacHex(`${userId}.${role}.${exp}`);
  return `${userId}.${role}.${exp}.${sig}`;
}

// Returns the session if the token is well-formed, unexpired and correctly
// signed; otherwise null.
export async function verifyToken(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, role, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!userId || !role || !Number.isFinite(exp) || Date.now() > exp) return null;
  const expected = await hmacHex(`${userId}.${role}.${expStr}`);
  return safeEqual(expected, sig) ? { userId, role } : null;
}
