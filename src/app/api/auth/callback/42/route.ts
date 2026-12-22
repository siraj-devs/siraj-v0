import { linkConnectionToSessionMember } from "@/lib/link-connection";
import { exchangeCodeForToken, getUserInfo } from "@/lib/oauth";
import {
  profileLinkErrorUrl,
  profileLinkedUrl,
} from "@/lib/oauth-state";
import { withOAuthFlow } from "@/lib/oauth-flow";
import { getSession, setSessionCookie } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

enum FtError {
  CONNECTION_FAILED = "connection_failed",
  UPDATE_FAILED = "update_failed",
}

type FtData = {
  id: number;
  displayname: string;
  login: string;
  image?: { link: string };
};

async function ft_connection(data: FtData): Promise<FtError | null> {
  const supabase = await createClient();

  const { error: supabaseError } = await supabase
    .from("ft_connections")
    .upsert(
      {
        id: data.id,
        name: data.displayname,
        login: data.login,
        avatar: data.image?.link ?? null,
      },
      { onConflict: "id" },
    )
    .select();

  if (supabaseError) return FtError.CONNECTION_FAILED;

  const { error: accessUpdateError } = await supabase
    .from("ft_connections")
    .update({
      access_at: new Date().toISOString(),
    })
    .eq("id", data.id);

  if (accessUpdateError) return FtError.UPDATE_FAILED;

  const { error: authorizedUpdateError } = await supabase
    .from("ft_connections")
    .update({
      authorized_at: new Date().toISOString(),
    })
    .eq("id", data.id)
    .is("authorized_at", null);

  if (authorizedUpdateError) return FtError.UPDATE_FAILED;

  return null;
}

export const GET = withOAuthFlow("42", async (request, { link, redirect }) => {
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

    const { access_token } = await exchangeCodeForToken(code);

    const userInfo = await getUserInfo(access_token);
    if (!userInfo)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, "user_info_error", redirect)
          : new URL("/login?error=user_info_error", request.url),
      );

    const ftError = await ft_connection(userInfo);
    if (ftError)
      return NextResponse.redirect(
        link
          ? profileLinkErrorUrl(request.url, ftError, redirect)
          : new URL(`/login?error=${ftError}`, request.url),
      );

    if (link) {
      const session = await getSession();
      const result = await linkConnectionToSessionMember(session, {
        provider: "42",
        id: userInfo.id,
      });
      if (!result.success) {
        return NextResponse.redirect(
          profileLinkErrorUrl(request.url, result.code, redirect),
        );
      }
      return NextResponse.redirect(
        profileLinkedUrl(request.url, "42", redirect),
      );
    }

    const sessionData = {
      user: {
        id: userInfo.id.toString(),
        login: userInfo.login,
        name: userInfo.displayname,
        image: userInfo.image?.link ?? null,
      },
      provider: "42" as const,
    };

    const response = NextResponse.redirect(new URL(redirect, request.url));
    await setSessionCookie(response, sessionData);
    return response;
  } catch (error) {
    console.error("[42] callback", error);
    const message = error instanceof Error ? error.message : "callback_error";
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(message)}`, request.url),
    );
  }
});
