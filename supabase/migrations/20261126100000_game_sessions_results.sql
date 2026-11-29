-- Game sessions: results from the play app, `expired` status, failure codes.
-- - `expired`: launched more than 12 hours ago and never finished (set lazily
--   when the history loads, or when the play app no longer knows the game).
-- - `error_code`: why a launch failed; decides whether a retry may reuse the
--   idempotency key (timeouts / network / 5xx) or needs a new attempt.
-- - `player_count` / `winner_name`: derived from `results_summary` when the
--   results webhook arrives, so the history list doesn't load every payload.

ALTER TABLE public.game_sessions
  DROP CONSTRAINT IF EXISTS game_sessions_status_check;

ALTER TABLE public.game_sessions
  ADD CONSTRAINT game_sessions_status_check
  CHECK (status IN ('launching', 'launched', 'failed', 'finished', 'expired'));

ALTER TABLE public.game_sessions
  ADD COLUMN IF NOT EXISTS error_code TEXT,
  ADD COLUMN IF NOT EXISTS player_count INT,
  ADD COLUMN IF NOT EXISTS winner_name TEXT;

CREATE INDEX IF NOT EXISTS game_sessions_created_idx
  ON public.game_sessions (created_at DESC);

CREATE INDEX IF NOT EXISTS game_sessions_status_created_idx
  ON public.game_sessions (status, created_at DESC);
