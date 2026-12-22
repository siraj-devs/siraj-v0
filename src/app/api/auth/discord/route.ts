import { getDiscordAuthUrl } from "@/lib/discord-oauth";
import { startOAuth } from "@/lib/oauth-flow";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    return startOAuth(request, "discord", getDiscordAuthUrl);
  } catch (error) {
    console.error("Discord OAuth redirect error:", error);
    return NextResponse.redirect(
      new URL("/login?error=oauth_error", request.url),
    );
  }
}
