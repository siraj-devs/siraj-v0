/**
 * Signed session tokens: `<payload>.<signature>`, both base64url.
 *
 * The payload is the session JSON plus an `exp` (unix seconds). The signature
 * is HMAC-SHA256 over the encoded payload with `SESSION_SECRET`, so a token
 * cannot be forged or edited without the secret, and stops working after
 * `exp` even if a browser keeps the cookie. Uses Web Crypto so it runs in the
 * proxy and in server code alike.
 */

export const SESSION_COOKIE = "siraj-session";

/** Unsigned per-provider cookies from before signing. Never trusted; cleared. */
export const LEGACY_SESSION_COOKIES = [
  "42-session",
  "dc-session",
  "google-session",
] as const;

/** Every provider gets the same session length: 5 days. */
export const SESSION_MAX_AGE_SECONDS = 5 * 24 * 60 * 60;

const PROVIDERS = new Set(["42", "discord", "google"]);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function hmacKey(secret: string, usage: "sign" | "verify") {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

function isSessionData(value: unknown): value is SessionData {
  if (typeof value !== "object" || value === null) return false;
  const { user, provider } = value as Record<string, unknown>;
  if (typeof provider !== "string" || !PROVIDERS.has(provider)) return false;
  if (typeof user !== "object" || user === null) return false;
  const { id, name, login } = user as Record<string, unknown>;
  return (
    typeof id === "string" &&
    id.length > 0 &&
    typeof name === "string" &&
    typeof login === "string"
  );
}

export async function signSessionToken(
  session: SessionData,
  secret: string,
  now: number = Date.now(),
): Promise<string> {
  const claims = {
    user: session.user,
    provider: session.provider,
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign(
    "HMAC",
    await hmacKey(secret, "sign"),
    encoder.encode(payload),
  );
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

/** The session in a token, or null if it is missing, forged, edited or expired. */
export async function verifySessionToken(
  token: string | null | undefined,
  secret: string,
  now: number = Date.now(),
): Promise<SessionData | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signatureText] = parts;

  const signature = fromBase64Url(signatureText);
  if (!signature || signature.length === 0) return null;
  // crypto.subtle.verify compares in constant time.
  const valid = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret, "verify"),
    signature,
    encoder.encode(payload),
  );
  if (!valid) return null;

  const bytes = fromBase64Url(payload);
  if (!bytes) return null;
  let claims: unknown;
  try {
    claims = JSON.parse(decoder.decode(bytes));
  } catch {
    return null;
  }
  if (typeof claims !== "object" || claims === null) return null;
  const { exp } = claims as { exp?: unknown };
  if (typeof exp !== "number" || exp * 1000 <= now) return null;
  if (!isSessionData(claims)) return null;

  return { user: claims.user, provider: claims.provider };
}
