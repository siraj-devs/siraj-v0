import { getGoogleAuthUrl } from "@/lib/google-oauth";
import { startOAuth } from "@/lib/oauth-flow";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    return startOAuth(request, "google", getGoogleAuthUrl);
  } catch (error) {
    console.error("Google OAuth redirect error:", error);
    return NextResponse.redirect(
      new URL("/login?error=oauth_error", request.url),
    );
  }
}
