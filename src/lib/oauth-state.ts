/** OAuth `state` helpers — plain redirect path, or `link:<path>` for account linking. */

export function encodeOAuthState(options: {
  redirect?: string;
  link?: boolean;
}): string {
  const redirect =
    options.redirect &&
    options.redirect.startsWith("/") &&
    !options.redirect.startsWith("//")
      ? options.redirect
      : "/";
  return encodeURIComponent(
    options.link ? `link:${redirect}` : redirect,
  );
}

export function parseOAuthState(state: string | null | undefined): {
  link: boolean;
  redirect: string;
} {
  if (!state) return { link: false, redirect: "/" };

  let decoded = state;
  try {
    decoded = decodeURIComponent(state);
  } catch {
    decoded = state;
  }

  if (decoded.startsWith("link:")) {
    const path = decoded.slice("link:".length) || "/profile";
    return {
      link: true,
      redirect:
        path.startsWith("/") && !path.startsWith("//") ? path : "/profile",
    };
  }

  return {
    link: false,
    redirect:
      decoded.startsWith("/") && !decoded.startsWith("//") ? decoded : "/",
  };
}

export function profileLinkErrorUrl(
  requestUrl: string,
  code: string,
  redirect = "/profile",
): URL {
  const url = new URL(redirect, requestUrl);
  url.searchParams.set("link_error", code);
  return url;
}

export function profileLinkedUrl(
  requestUrl: string,
  provider: "42" | "discord" | "google",
  redirect = "/profile",
): URL {
  const url = new URL(redirect, requestUrl);
  url.searchParams.set("linked", provider);
  return url;
}

export type OAuthProvider = "42" | "discord" | "google";

/**
 * Per-browser OAuth flow, kept in an httpOnly cookie between the login start
 * route and the provider callback. Only `nonce` travels through the provider
 * as `state`; the intent (login or link, and where to go next) never leaves
 * the server. A callback whose `state` doesn't match this browser's cookie
 * was started somewhere else (login CSRF, or a forged account-link link) and
 * is rejected.
 */
export type OAuthFlow = {
  nonce: string;
  provider: OAuthProvider;
  link: boolean;
  redirect: string;
};

export const OAUTH_FLOW_COOKIE = "siraj-oauth";
/** Long enough to sign in at the provider, short enough to go stale fast. */
export const OAUTH_FLOW_MAX_AGE_SECONDS = 10 * 60;

function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** A new flow for `provider`, from the client's `state` (redirect / link). */
export function createOAuthFlow(
  provider: OAuthProvider,
  clientState: string | null | undefined,
): OAuthFlow {
  return { nonce: randomNonce(), provider, ...parseOAuthState(clientState) };
}

export function serializeOAuthFlow(flow: OAuthFlow): string {
  return JSON.stringify(flow);
}

function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * The flow this callback belongs to, or null when the cookie is missing or
 * malformed, was started for another provider, or its nonce doesn't match the
 * `state` the provider sent back.
 */
export function verifyOAuthFlow(
  provider: OAuthProvider,
  state: string | null | undefined,
  cookieValue: string | null | undefined,
): Omit<OAuthFlow, "nonce"> | null {
  if (!state || !cookieValue) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(cookieValue);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const flow = parsed as Partial<OAuthFlow>;
  if (
    typeof flow.nonce !== "string" ||
    flow.nonce.length < 32 ||
    flow.provider !== provider ||
    typeof flow.link !== "boolean" ||
    typeof flow.redirect !== "string" ||
    !sameString(flow.nonce, state)
  ) {
    return null;
  }
  // Re-check the redirect even though we wrote it: keep it same-site.
  const safe = flow.redirect.startsWith("/") && !flow.redirect.startsWith("//");
  return {
    provider,
    link: flow.link,
    redirect: safe ? flow.redirect : flow.link ? "/profile" : "/",
  };
}
