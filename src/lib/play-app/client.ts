import env from "@/env";
import { PlayAppError } from "@/lib/play-app/errors";
import { signPlayAppRequest } from "@/lib/play-app/sign";
import {
  PLAY_APP_HEADERS,
  type CreateGameResponse,
  type GameSnapshot,
} from "@/types/game-snapshot";
import { z } from "zod";

export { PlayAppError } from "@/lib/play-app/errors";

const httpUrl = z
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "must be http(s)");

const createGameSchema = z.object({
  gameId: z.string().min(1).max(200),
  pin: z.string().min(1).max(32),
  hostUrl: httpUrl,
});

const hostLinkSchema = z.object({ hostUrl: httpUrl });

/** Signed POST to the play app. Server-only. */
async function signedPost<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  {
    headers = {},
    timeoutMs = 10_000,
  }: { headers?: Record<string, string>; timeoutMs?: number } = {},
): Promise<T> {
  const baseUrl = env.PLAY_APP_URL;
  const secret = env.PLAY_APP_SHARED_SECRET;
  if (!baseUrl || !secret) {
    throw new PlayAppError(
      "PLAY_APP_URL / PLAY_APP_SHARED_SECRET are not configured",
      "config",
    );
  }

  const rawBody = JSON.stringify(body);
  const timestamp = String(Date.now());
  const url = `${baseUrl.replace(/\/+$/, "")}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [PLAY_APP_HEADERS.timestamp]: timestamp,
        [PLAY_APP_HEADERS.signature]: signPlayAppRequest(
          secret,
          timestamp,
          rawBody,
        ),
        ...headers,
      },
      body: rawBody,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new PlayAppError(`Play app timed out after ${timeoutMs}ms`, "timeout");
    }
    throw new PlayAppError(
      `Play app unreachable: ${error instanceof Error ? error.message : String(error)}`,
      "network",
    );
  }

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 500);
    throw new PlayAppError(
      `Play app responded ${response.status} to ${path}: ${detail}`,
      "http",
      response.status,
    );
  }

  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) {
    throw new PlayAppError(
      `Play app returned an invalid body for ${path}`,
      "invalid_response",
    );
  }
  return parsed.data;
}

/** `POST /api/games`: 201 created, 200 replay, 422 key reused with another body. */
export function createPlayGame(
  snapshot: GameSnapshot,
  idempotencyKey: string,
): Promise<CreateGameResponse> {
  return signedPost("/api/games", snapshot, createGameSchema, {
    headers: { [PLAY_APP_HEADERS.idempotencyKey]: idempotencyKey },
  });
}

/** `POST /api/games/{id}/host-link` (empty JSON body): 404 when the game is over. */
export function requestHostLink(playGameId: string): Promise<{ hostUrl: string }> {
  return signedPost(
    `/api/games/${encodeURIComponent(playGameId)}/host-link`,
    {},
    hostLinkSchema,
  );
}
