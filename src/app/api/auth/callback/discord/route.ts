import {
  exchangeDiscordCodeForToken,
  getDiscordAvatarUrl,
  getDiscordUserInfo,
  joinDiscordGuild,
  type DiscordUser,
} from "@/lib/discord-oauth";
import { linkConnectionToSessionMember } from "@/lib/link-connection";
import {
  profileLinkErrorUrl,
  profileLinkedUrl,
} from "@/lib/oauth-state";
import { withOAuthFlow } from "@/lib/oauth-flow";
import { getSession, setSessionCookie } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

enum DcError {
  CONNECTION_FAILED = "connection_failed",
  UPDATE_FAILED = "update_failed",
}

async function dc_connection(data: DiscordUser): Promise<DcError | null> {
  const supabase = await createClient();
  const avatar = getDiscordAvatarUrl(data.id, data.avatar);

  const { error: supabaseError } = await supabase
    .from("dc_connections")
    .upsert(
      {
        id: data.id,
        username: data.username,
        avatar,
        email: data.email ?? null,
      },
      { onConflict: "id" },
    )
    .select();

  if (supabaseError) return DcError.CONNECTION_FAILED;

  const { error: accessUpdateError } = await supabase
    .from("dc_connections")
    .update({
      access_at: new Date().toISOString(),
    })
    .eq("id", data.id);

  if (accessUpdateError) return DcError.UPDATE_FAILED;

  const { error: authorizedUpdateError } = await supabase
    .from("dc_connections")
    .update({
      authorized_at: new Date().toISOString(),
    })
    .eq("id", data.id)
    .is("authorized_at", null);

  if (authorizedUpdateError) return DcError.UPDATE_FAILED;

  return null;
}

export const GET = withOAuthFlow("discord", async (request, { link, redirect }) => {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, "oauth_error", redirect)
          : new URL("/login?error=oauth_error", request.url),
      );
    if (!code)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, "no_code", redirect)
          : new URL("/login?error=no_code", request.url),
      );

    const { access_token } =
      await exchangeDiscordCodeForToken(code);

    const userInfo = await getDiscordUserInfo(access_token);
    if (!userInfo)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, "user_info_error", redirect)
          : new URL("/login?error=user_info_error", request.url),
      );

    await joinDiscordGuild(userInfo.id, access_token);

    const dcError = await dc_connection(userInfo);
    if (dcError)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, dcError, redirect)
          : new URL(`/login?error=${dcError}`, request.url),
      );

    if (link) {
      const session = await getSession();
      const result = await linkConnectionToSessionMember(session, {
        provider: "discord",
        id: userInfo.id,
      });
      if (!result.success) {
        return NextResponse.redirect(
          profileLinkErrorUrl(request.url, result.code, redirect),
        );
      }
      return NextResponse.redirect(
        profileLinkedUrl(request.url, "discord", redirect),
      );
    }

    const avatar = getDiscordAvatarUrl(userInfo.id, userInfo.avatar);

    const sessionData = {
      user: {
        id: userInfo.id,
        login: userInfo.username,
        name: userInfo.global_name ?? userInfo.username,
        email: userInfo.email ?? undefined,
        image: avatar,
      },
      provider: "discord" as const,
    };

    const response = NextResponse.redirect(new URL(redirect, request.url));
    await setSessionCookie(response, sessionData);
    return response;
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=callback_error", request.url),
    );
  }
});
