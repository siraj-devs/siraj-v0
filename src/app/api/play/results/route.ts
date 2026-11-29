import env from "@/env";
import { summarizeResults } from "@/lib/play-app/results";
import {
  handleResultsWebhook,
  type FinishSessionOutcome,
} from "@/lib/play-app/results-webhook";
import { createClient } from "@/lib/supabase/server";
import type { GameResultsPayload } from "@/types/game-results";

/**
 * Results webhook from the play app. Outside `proxy.ts` (its matcher skips
 * `/api`) and not a server action, so there is no session or Origin check:
 * the HMAC signature is the only authentication.
 */
export async function POST(request: Request) {
  return handleResultsWebhook(request, {
    secret: env.PLAY_APP_SHARED_SECRET,
    finishSession,
  });
}

async function finishSession(
  payload: GameResultsPayload,
): Promise<FinishSessionOutcome> {
  const supabase = await createClient();
  const { playerCount, winnerName } = summarizeResults(payload);

  const { data: updated, error } = await supabase
    .from("game_sessions")
    .update({
      status: "finished",
      finished_at: payload.finishedAt,
      results_summary: payload,
      player_count: playerCount,
      winner_name: winnerName,
    })
    .eq("id", payload.sessionId)
    .eq("play_game_id", payload.gameId)
    .neq("status", "finished")
    .select("id");

  if (error) {
    console.error("[play/results] failed to store results:", error.message);
    throw new Error("failed to store results");
  }
  if (updated && updated.length > 0) return "finished";

  const { data: existing } = await supabase
    .from("game_sessions")
    .select("id")
    .eq("id", payload.sessionId)
    .eq("play_game_id", payload.gameId)
    .maybeSingle();
  return existing ? "already_finished" : "not_found";
}
