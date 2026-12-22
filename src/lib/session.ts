import env from "@/env";
import {
  LEGACY_SESSION_COOKIES,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session-token";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

/** The signed-in session, or null when the cookie is missing, forged or expired. */
export async function getSession(): Promise<SessionData | null> {
  try {
    const cookieStore = await cookies();
    return await verifySessionToken(
      cookieStore.get(SESSION_COOKIE)?.value,
      env.SESSION_SECRET,
    );
  } catch (error) {
    console.error("Error getting session:", error);
    return null;
  }
}

/** Sign the user in on `response`: same 5-day session for every provider. */
export async function setSessionCookie(
  response: NextResponse,
  session: SessionData,
) {
  response.cookies.set(
    SESSION_COOKIE,
    await signSessionToken(session, env.SESSION_SECRET),
    {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    },
  );
  for (const name of LEGACY_SESSION_COOKIES) response.cookies.delete(name);
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  for (const name of LEGACY_SESSION_COOKIES) cookieStore.delete(name);
}
