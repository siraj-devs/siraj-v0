/**
 * Results webhook: the play app POSTs this to `${BASE_APP_URL}/api/play/results`
 * once a game finishes, signed like every other server-to-server request.
 * Mirrors `siraj-play/src/lib/results/payload.ts`. Dependency-free so it can
 * move into a shared package.
 */

/** Login provider of a player on the play app. */
export type GameResultsProvider = "42" | "discord";

export type GameResultsPlayer = {
  provider: GameResultsProvider;
  /** 42 user id (numeric string) or Discord user id (snowflake). */
  providerUserId: string;
  displayName: string;
  /** 1-based; ties share a rank. */
  rank: number;
  score: number;
  /** Answers with accuracy 1. */
  correctCount: number;
  totalAnswerTimeMs: number;
};

export type GameResultsPayload = {
  gameId: string;
  /** `game_sessions.id` (the snapshot's `source.sessionId`). */
  sessionId: string;
  /** ISO-8601. */
  finishedAt: string;
  questionCount: number;
  /** Ordered by rank. */
  players: GameResultsPlayer[];
};
