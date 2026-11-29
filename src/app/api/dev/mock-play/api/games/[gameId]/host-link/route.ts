import env from "@/env";
import { mockPlayStore } from "@/lib/play-app/mock-store";
import { verifyPlayAppSignature } from "@/lib/play-app/sign";
import { PLAY_APP_HEADERS } from "@/types/game-snapshot";
import { NextResponse } from "next/server";

/**
 * DEV ONLY: fake `POST ${PLAY_APP_URL}/api/games/{gameId}/host-link`.
 * Signed like every play-app call (body `{}`); 404 once the game finished.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ gameId: string }> },
) {
  if (env.NODE_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }

  const secret = env.PLAY_APP_SHARED_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "PLAY_APP_SHARED_SECRET is not set" },
      { status: 500 },
    );
  }

  const rawBody = await request.text();
  const valid = verifyPlayAppSignature({
    secret,
    timestamp: request.headers.get(PLAY_APP_HEADERS.timestamp),
    signature: request.headers.get(PLAY_APP_HEADERS.signature),
    rawBody,
  });
  if (!valid) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const { gameId } = await params;
  const game = mockPlayStore().byGameId.get(gameId);
  if (!game || game.finishedAt !== null) {
    return NextResponse.json({ error: "game_not_found" }, { status: 404 });
  }

  return NextResponse.json({ hostUrl: game.response.hostUrl });
}
