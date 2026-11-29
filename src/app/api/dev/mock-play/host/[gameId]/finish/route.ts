import env from "@/env";
import { mockPlayStore } from "@/lib/play-app/mock-store";
import { signPlayAppRequest } from "@/lib/play-app/sign";
import { createClient } from "@/lib/supabase/server";
import type {
  GameResultsPayload,
  GameResultsPlayer,
} from "@/types/game-results";
import { PLAY_APP_HEADERS } from "@/types/game-snapshot";
import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

type Identity = Pick<GameResultsPlayer, "provider" | "providerUserId" | "displayName">;

/** Up to 3 real members (so member linking can be seen), a few bots, and one guest. */
async function pickIdentities(): Promise<Identity[]> {
  const identities: Identity[] = [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("members")
    .select("name, ft_connection, dc_connection")
    .or("ft_connection.not.is.null,dc_connection.not.is.null")
    .limit(3);
  for (const member of data ?? []) {
    identities.push(
      member.ft_connection != null
        ? {
            provider: "42",
            providerUserId: String(member.ft_connection),
            displayName: member.name,
          }
        : {
            provider: "discord",
            providerUserId: String(member.dc_connection),
            displayName: member.name,
          },
    );
  }
  for (const [index, name] of ["Bot Amina", "Bot Youssef", "Bot Salma"].entries()) {
    identities.push({
      provider: index % 2 === 0 ? "42" : "discord",
      providerUserId: `mock-${index + 1}`,
      displayName: name,
    });
  }
  identities.push({
    provider: "guest",
    providerUserId: randomUUID(),
    displayName: "ضيف تجريبي",
  });
  return identities;
}

function rankPlayers(
  players: Omit<GameResultsPlayer, "rank">[],
): GameResultsPlayer[] {
  return [...players]
    .sort((a, b) => b.score - a.score)
    .map((player, _index, sorted) => ({
      ...player,
      rank: 1 + sorted.filter((other) => other.score > player.score).length,
    }));
}

/**
 * DEV ONLY: ends a mock game and delivers a fake results payload to
 * `POST /api/play/results`, signed exactly like the play app's outbox.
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
    return new NextResponse("PLAY_APP_SHARED_SECRET is not set", { status: 500 });
  }

  const { gameId } = await params;
  const game = mockPlayStore().byGameId.get(gameId);
  if (!game) {
    return new NextResponse("Unknown mock game (dev server restarted?)", {
      status: 404,
    });
  }

  const questionCount = game.snapshot.questions.length;
  const maxPoints = game.snapshot.questions.reduce((sum, q) => sum + q.points, 0);
  const players = rankPlayers(
    (await pickIdentities()).map((identity) => {
      const correctCount = randomInt(0, questionCount + 1);
      return {
        ...identity,
        correctCount,
        score: Math.round((maxPoints * correctCount) / Math.max(1, questionCount)) +
          randomInt(0, 50),
        totalAnswerTimeMs: randomInt(2_000, 15_000) * Math.max(1, questionCount),
      };
    }),
  );

  const payload: GameResultsPayload = {
    gameId,
    sessionId: game.snapshot.source.sessionId,
    finishedAt: new Date().toISOString(),
    questionCount,
    players,
  };

  const rawBody = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const webhookUrl = `${new URL(request.url).origin}/api/play/results`;

  let status = 0;
  let body = "";
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [PLAY_APP_HEADERS.timestamp]: timestamp,
        [PLAY_APP_HEADERS.signature]: signPlayAppRequest(secret, timestamp, rawBody),
      },
      body: rawBody,
      cache: "no-store",
    });
    status = response.status;
    body = await response.text();
  } catch (error) {
    body = error instanceof Error ? error.message : String(error);
  }

  if (status >= 200 && status < 300) game.finishedAt = Date.now();
  console.info(`[mock-play] results for ${gameId} → ${status || "network error"}`);

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>Mock results sent</title></head>
<body style="font-family: system-ui, sans-serif; max-width: 40rem; margin: 2rem auto; padding: 0 1rem;">
  <p style="color:#b45309">Mock play app (development only)</p>
  <h1>Results delivered: ${status || "network error"}</h1>
  <pre dir="ltr" style="white-space:pre-wrap">${escapeHtml(body)}</pre>
  <p><a href="/dashboard/games/history">Open game history</a></p>
  <details><summary>Payload</summary><pre dir="ltr" style="white-space:pre-wrap">${escapeHtml(JSON.stringify(payload, null, 2))}</pre></details>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
