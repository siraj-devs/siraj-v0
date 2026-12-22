import env from "@/env";
import {
  OAUTH_FLOW_COOKIE,
  OAUTH_FLOW_MAX_AGE_SECONDS,
  createOAuthFlow,
  serializeOAuthFlow,
  verifyOAuthFlow,
  type OAuthFlow,
  type OAuthProvider,
} from "@/lib/oauth-state";
import { NextRequest, NextResponse } from "next/server";

/** Only the auth routes need it; it never reaches pages. */
const COOKIE_PATH = "/api/auth";

/**
 * Login start route: remember the flow in this browser, then send the user to
 * the provider with only the flow's random nonce as `state`.
 */
export function startOAuth(
  request: NextRequest,
  provider: OAuthProvider,
  buildAuthUrl: (state: string) => string,
): NextResponse {
  const flow = createOAuthFlow(
    provider,
    request.nextUrl.searchParams.get("state"),
  );
  const response = NextResponse.redirect(buildAuthUrl(flow.nonce));
  response.cookies.set(OAUTH_FLOW_COOKIE, serializeOAuthFlow(flow), {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    // Lax: sent on the provider's top-level redirect back to the callback.
    sameSite: "lax",
    path: COOKIE_PATH,
    maxAge: OAUTH_FLOW_MAX_AGE_SECONDS,
  });
  return response;
}

/**
 * Wrap a provider callback so it only runs for a flow this browser started.
 * Anything else (a callback link someone sent, a stale or replayed one) goes
 * to the login page without touching sessions or linked accounts. The flow
 * cookie is single-use: it is cleared on every outcome.
 */
export function withOAuthFlow(
  provider: OAuthProvider,
  handler: (
    request: NextRequest,
    flow: Omit<OAuthFlow, "nonce">,
  ) => Promise<NextResponse>,
) {
  return async function GET(request: NextRequest) {
    const flow = verifyOAuthFlow(
      provider,
      request.nextUrl.searchParams.get("state"),
      request.cookies.get(OAUTH_FLOW_COOKIE)?.value,
    );
    const response = flow
      ? await handler(request, flow)
      : NextResponse.redirect(new URL("/login?error=invalid_state", request.url));
    response.cookies.set(OAUTH_FLOW_COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
    return response;
  };
}
