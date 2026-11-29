import { gameResultsSchema } from "@/lib/play-app/results";
import { verifyPlayAppSignature } from "@/lib/play-app/sign";
import type { GameResultsPayload } from "@/types/game-results";
import { PLAY_APP_HEADERS } from "@/types/game-snapshot";

export const RESULTS_MAX_BODY_BYTES = 1024 * 1024;

export type FinishSessionOutcome = "finished" | "already_finished" | "not_found";

export type ResultsWebhookDeps = {
  secret: string | undefined;
  /**
   * Marks the session finished if `sessionId` exists, its `play_game_id`
   * equals `gameId`, and it isn't finished yet. Must be atomic.
   */
  finishSession: (payload: GameResultsPayload) => Promise<FinishSessionOutcome>;
  now?: () => number;
};

function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

class BodyTooLargeError extends Error {}

/** Reads the body as text, failing fast once it exceeds `maxBytes`. */
async function readBodyWithLimit(request: Request, maxBytes: number) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new BodyTooLargeError();
  }
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * `POST /api/play/results`. No user session: authenticated only by the HMAC
 * signature and timestamp. Idempotent: the play app retries until it gets a
 * 2xx, so a repeated delivery for a finished session is a no-op 200.
 */
export async function handleResultsWebhook(
  request: Request,
  deps: ResultsWebhookDeps,
): Promise<Response> {
  if (!deps.secret) {
    console.error("[play/results] PLAY_APP_SHARED_SECRET is not configured");
    return json(503, { error: "not_configured" });
  }

  let rawBody: string;
  try {
    rawBody = await readBodyWithLimit(request, RESULTS_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return json(413, { error: "payload_too_large" });
    }
    return json(400, { error: "bad_request" });
  }

  const valid = verifyPlayAppSignature({
    secret: deps.secret,
    timestamp: request.headers.get(PLAY_APP_HEADERS.timestamp),
    signature: request.headers.get(PLAY_APP_HEADERS.signature),
    rawBody,
    now: deps.now?.(),
  });
  if (!valid) {
    console.warn("[play/results] rejected: invalid signature or timestamp");
    return json(401, { error: "invalid_signature" });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json(400, { error: "bad_request", message: "invalid JSON" });
  }
  const parsed = gameResultsSchema.safeParse(body);
  if (!parsed.success) {
    return json(400, {
      error: "bad_request",
      message: parsed.error.issues[0]?.message ?? "invalid body",
    });
  }

  const outcome = await deps.finishSession(parsed.data);
  if (outcome === "not_found") return json(404, { error: "not_found" });
  return json(200, { ok: true, alreadyFinished: outcome === "already_finished" });
}
