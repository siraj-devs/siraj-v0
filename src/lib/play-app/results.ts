import type {
  GameResultsPayload,
  GameResultsPlayer,
} from "@/types/game-results";
import { z } from "zod";

const playerSchema = z.object({
  provider: z.enum(["42", "discord", "guest"]),
  providerUserId: z.string().min(1).max(100),
  displayName: z.string().max(200),
  rank: z.number().int().min(1),
  score: z.number().int().min(0),
  correctCount: z.number().int().min(0),
  totalAnswerTimeMs: z.number().int().min(0),
}) satisfies z.ZodType<GameResultsPlayer>;

export const gameResultsSchema = z.object({
  gameId: z.string().min(1).max(200),
  sessionId: z.uuid(),
  finishedAt: z.iso.datetime({ offset: true }),
  questionCount: z.number().int().min(0),
  players: z.array(playerSchema).max(5000),
}) satisfies z.ZodType<GameResultsPayload>;

/** Values stored next to `results_summary` for the history list. */
export function summarizeResults(payload: GameResultsPayload) {
  const winner = [...payload.players].sort((a, b) => a.rank - b.rank)[0];
  return {
    playerCount: payload.players.length,
    winnerName: winner?.displayName ?? null,
  };
}

/** Defensive read of a stored `results_summary` (older rows, manual edits). */
export function readStoredResults(raw: unknown): GameResultsPayload | null {
  const parsed = gameResultsSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
