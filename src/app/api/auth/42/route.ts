import { get42AuthUrl } from "@/lib/oauth";
import { startOAuth } from "@/lib/oauth-flow";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    return startOAuth(request, "42", get42AuthUrl);
  } catch (error) {
    console.error("OAuth redirect error:", error);
    return NextResponse.redirect(
      new URL("/login?error=oauth_error", request.url),
    );
  }
}
