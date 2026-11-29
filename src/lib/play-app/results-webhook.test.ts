import { describe, expect, it } from "bun:test";
import type { GameResultsPayload } from "@/types/game-results";
import {
  handleResultsWebhook,
  RESULTS_MAX_BODY_BYTES,
  type FinishSessionOutcome,
} from "./results-webhook";
import { signPlayAppRequest } from "./sign";

const secret = "s".repeat(40);
const now = 1_764_000_000_000;
const sessionId = "6f1c1d2e-3b4a-4c5d-8e9f-0a1b2c3d4e5f";
const gameId = "game-123";

const payload: GameResultsPayload = {
  gameId,
  sessionId,
  finishedAt: "2026-11-25T12:00:00.000Z",
  questionCount: 3,
  players: [
    {
      provider: "42",
      providerUserId: "12345",
      displayName: "Amina",
      rank: 1,
      score: 2500,
      correctCount: 3,
      totalAnswerTimeMs: 9000,
    },
    {
      provider: "discord",
      providerUserId: "998877665544332211",
      displayName: "Youssef",
      rank: 2,
      score: 1200,
      correctCount: 2,
      totalAnswerTimeMs: 14000,
    },
  ],
};

/** In-memory session table mimicking the route's conditional update. */
function memoryStore() {
  const sessions = new Map([
    [sessionId, { playGameId: gameId, status: "launched", results: null as unknown }],
  ]);
  let writes = 0;
  return {
    sessions,
    writes: () => writes,
    finishSession: async (p: GameResultsPayload): Promise<FinishSessionOutcome> => {
      const row = sessions.get(p.sessionId);
      if (!row || row.playGameId !== p.gameId) return "not_found";
      if (row.status === "finished") return "already_finished";
      writes += 1;
      row.status = "finished";
      row.results = p;
      return "finished";
    },
  };
}

function signedRequest(
  rawBody: string,
  {
    timestamp = String(now),
    signature,
    headers = {},
  }: { timestamp?: string; signature?: string; headers?: Record<string, string> } = {},
) {
  return new Request("http://localhost/api/play/results", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Timestamp": timestamp,
      "X-Signature": signature ?? signPlayAppRequest(secret, timestamp, rawBody),
      ...headers,
    },
    body: rawBody,
  });
}

async function send(request: Request, store = memoryStore()) {
  const response = await handleResultsWebhook(request, {
    secret,
    finishSession: store.finishSession,
    now: () => now,
  });
  return { status: response.status, body: await response.json(), store };
}

describe("POST /api/play/results", () => {
  it("stores results for a valid signed payload", async () => {
    const { status, body, store } = await send(signedRequest(JSON.stringify(payload)));
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, alreadyFinished: false });
    expect(store.sessions.get(sessionId)?.status).toBe("finished");
    expect(store.sessions.get(sessionId)?.results).toEqual(payload);
  });

  it("is idempotent: a replayed delivery returns 200 without writing again", async () => {
    const store = memoryStore();
    const rawBody = JSON.stringify(payload);
    await send(signedRequest(rawBody), store);
    const replay = await send(signedRequest(rawBody), store);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual({ ok: true, alreadyFinished: true });
    expect(store.writes()).toBe(1);
  });

  it("rejects a bad signature, a tampered body, and a missing signature with 401", async () => {
    const rawBody = JSON.stringify(payload);
    const wrongSecret = signPlayAppRequest("w".repeat(40), String(now), rawBody);
    expect((await send(signedRequest(rawBody, { signature: wrongSecret }))).status).toBe(401);

    const tampered = new Request("http://localhost/api/play/results", {
      method: "POST",
      headers: {
        "X-Timestamp": String(now),
        "X-Signature": signPlayAppRequest(secret, String(now), rawBody),
      },
      body: rawBody.replace("2500", "9999"),
    });
    const result = await send(tampered);
    expect(result.status).toBe(401);
    expect(result.store.writes()).toBe(0);

    const unsigned = new Request("http://localhost/api/play/results", {
      method: "POST",
      body: rawBody,
    });
    expect((await send(unsigned)).status).toBe(401);
  });

  it("rejects a stale or future timestamp (replay window) with 401", async () => {
    const rawBody = JSON.stringify(payload);
    const stale = String(now - 6 * 60 * 1000);
    const future = String(now + 6 * 60 * 1000);
    expect((await send(signedRequest(rawBody, { timestamp: stale }))).status).toBe(401);
    expect((await send(signedRequest(rawBody, { timestamp: future }))).status).toBe(401);
  });

  it("accepts and stores a payload that includes a guest player", async () => {
    const withGuest: GameResultsPayload = {
      ...payload,
      players: [
        ...payload.players,
        {
          provider: "guest",
          providerUserId: "a1b2c3d4-e5f6-4789-a012-3456789abcde",
          displayName: "Nour",
          rank: 3,
          score: 800,
          correctCount: 1,
          totalAnswerTimeMs: 18000,
        },
      ],
    };
    const { status, body, store } = await send(signedRequest(JSON.stringify(withGuest)));
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, alreadyFinished: false });
    expect(store.sessions.get(sessionId)?.results).toEqual(withGuest);
  });

  it("rejects invalid JSON and schema violations with 400", async () => {
    expect((await send(signedRequest("{not json"))).status).toBe(400);

    const missingPlayers = { ...payload, players: undefined };
    expect((await send(signedRequest(JSON.stringify(missingPlayers)))).status).toBe(400);

    const badSession = { ...payload, sessionId: "not-a-uuid" };
    expect((await send(signedRequest(JSON.stringify(badSession)))).status).toBe(400);

    const badProvider = {
      ...payload,
      players: [{ ...payload.players[0], provider: "google" }],
    };
    expect((await send(signedRequest(JSON.stringify(badProvider)))).status).toBe(400);
  });

  it("returns 404 for an unknown session or a gameId mismatch", async () => {
    const unknown = { ...payload, sessionId: "00000000-0000-4000-8000-000000000000" };
    expect((await send(signedRequest(JSON.stringify(unknown)))).status).toBe(404);

    const mismatch = { ...payload, gameId: "other-game" };
    expect((await send(signedRequest(JSON.stringify(mismatch)))).status).toBe(404);
  });

  it("returns 413 for bodies over 1 MB, before checking the signature", async () => {
    const huge = "x".repeat(RESULTS_MAX_BODY_BYTES + 1);
    const declared = signedRequest(huge);
    expect((await send(declared)).status).toBe(413);

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(huge));
        controller.close();
      },
    });
    const undeclared = new Request("http://localhost/api/play/results", {
      method: "POST",
      headers: { "X-Timestamp": String(now), "X-Signature": "0".repeat(64) },
      body: stream,
      // @ts-expect-error `duplex` is required by fetch for streamed bodies
      duplex: "half",
    });
    expect((await send(undeclared)).status).toBe(413);
  });

  it("returns 503 when the shared secret is not configured", async () => {
    const response = await handleResultsWebhook(signedRequest(JSON.stringify(payload)), {
      secret: undefined,
      finishSession: async () => "finished",
    });
    expect(response.status).toBe(503);
  });
});
