# Game templates (live quizzes)

Members author Kahoot-style quiz templates at `/dashboard/games` and launch
live games on the separate **play app** (`play.<club domain>`). This repo only
handles authoring and launching; gameplay, player join, and realtime live in
the play app.

## Data model

Migrations: `supabase/migrations/20261125100000_game_templates.sql`,
`20261125140000_game_question_types.sql`, and
`20261126100000_game_sessions_results.sql`.

- `game_templates`: title, description, cover, `default_settings`, `status`
  (`draft` | `ready`), `version` (bumped on every save), `created_by`.
- `game_questions`: type, text, image, optional time override, points,
  explanation, and `config` (slider settings).
- `game_question_options`: choice options or puzzle items, ordered by
  `position`.
- `game_sessions`: one row per launch attempt. Kept when a template is
  deleted (`template_id` becomes null). Status is `launching` | `launched` |
  `failed` | `finished` | `expired`, plus `error_code` / `error_message` for
  failures and `results_summary`, `player_count`, `winner_name` from the
  results webhook.
- Storage bucket `games` for cover and question images.

Saves go through the `save_game_template` RPC, so the template, questions, and
options are written in one transaction and `version` is bumped. A save based on
an older version is rejected.

Drafts may be saved incomplete. `ready` templates must pass every rule below,
and only `ready` templates can be started.

## Question types

| Type | Player does | Authoring rules |
| --- | --- | --- |
| `single_choice` | picks one option | 2–6 options, exactly one correct |
| `multi_choice` | selects every correct option | 2–6 options, at least one correct |
| `true_false` | picks صح / خطأ | exactly 2 options, one correct |
| `slider` | picks a number on a range | `min < max`, `step > 0`, at most 1000 steps, answer on a step inside the range, `0 ≤ tolerance ≤ max − min` |
| `puzzle` | drags items into the correct order | 3–6 distinct, non-empty items, entered in the correct order |

All types: non-empty question text, time limit 5–120 s (or the template
default), points 0–2000.

Storage details: puzzle items are stored as options where `position` is the
correct order (`is_correct` is unused). Slider settings are stored in
`game_questions.config` as `{ min, max, step, correctValue, tolerance, unit }`.

## Access rules

`canManageGames` in `src/lib/games-access.ts` is the single rule, used by the
pages, the server actions, and the navigation. It sits on top of the existing
dashboard page grants for `/dashboard/games`:

| Permission | Allows | Granted by |
| --- | --- | --- |
| `games.view` | list templates, open them read-only | owner, or a "view" or "edit" grant |
| `games.manage` | create, edit, delete, duplicate, start | owner, or an "edit" grant |

By default only owners have access. Grant others from the member dialog
(صلاحيات الصفحات → الألعاب).

History pages only need `games.view`. "Rejoin as host" needs `games.manage`
**and** being the session's host (owners can rejoin any session); see
`canRejoinGameSession`.

## Environment

| Variable | Purpose |
| --- | --- |
| `PLAY_APP_URL` | Play app origin (`siraj-play`). |
| `PLAY_APP_SHARED_SECRET` | HMAC secret (≥ 32 chars), the same value as the play app's `PLAY_APP_SHARED_SECRET`. |
| `APP_URL` | This app's origin. The play app's `BASE_APP_URL` must point here so results reach `/api/play/results`. |

Both play variables are optional at boot: "Start game" and "Rejoin" show an
error until they are set, and the results webhook answers `503`.

### Local testing with the real play app

Run the base app on `:3000` and `siraj-play` on `:3001`:

```env
# siraj-v0/.env.local
PLAY_APP_URL=http://localhost:3001
PLAY_APP_SHARED_SECRET=<same value in both apps>

# siraj-play/.env.local
APP_URL=http://localhost:3001
BASE_APP_URL=http://localhost:3000
PLAY_APP_SHARED_SECRET=<same value in both apps>
```

(`siraj-play`'s `dev` script hard-codes `--port 3000`, so start it with
`bun x next dev --port 3001` from the `siraj-play` directory.)

### Dev mock (no play app needed)

A mock play app is built in and is disabled (404) when `NODE_ENV=production`:

```env
PLAY_APP_URL=http://localhost:3000/api/dev/mock-play
```

It mirrors the real contract:

- `POST /api/games` verifies the signature and returns 201 for a new game, 200
  for a replay, and 422 for a reused key with a different body.
- `POST /api/games/{id}/host-link` returns a new host URL, or 404 once the game
  has finished.
- The mock host page has an **End game & send fake results** button. It
  delivers a signed results payload to `/api/play/results`, using up to three
  real members (to show member linking), some bots, and one guest.

> **TODO:** delete `src/app/api/dev/mock-play` and
> `src/lib/play-app/mock-store.ts` (and this section) once every environment
> targets the real play app.

## Session lifecycle

```
launching ──► launched ──► finished   (results webhook, or host-link 404 after results)
    │             └──────► expired    (12 h without results, or host-link 404 without results)
    └──► failed   (start error; see the error table)
```

`expired` (migration `20261126100000_game_sessions_results.sql`) is applied
**lazily**, with no cron. Each time the history list, a session page, or a
template page loads, or "Rejoin" is clicked, a single
`UPDATE … SET status = 'expired' WHERE status = 'launched' AND created_at < now() - 12h`
runs first. Results that arrive later still move an `expired` session to
`finished`.

## Start game contract

`POST ${PLAY_APP_URL}/api/games` with headers:

- `Content-Type: application/json`
- `X-Timestamp`: unix milliseconds
- `X-Signature`: hex `HMAC-SHA256(PLAY_APP_SHARED_SECRET, "${timestamp}.${rawBody}")`
  (`src/lib/play-app/sign.ts`, identical to `siraj-play/src/lib/signature.ts`;
  rejected if the timestamp is off by more than 5 min)
- `Idempotency-Key`: the `game_sessions.idempotency_key`

The body is a `GameSnapshot` (`src/types/game-snapshot.ts`, identical to the
play app's copy). It is an immutable copy of the template at launch time; the
play app never reads this database. `timeLimitSec` is already resolved (the
question override or the template default). Positions are 1-based.

Each question has the common fields (`id`, `position`, `type`, `text`,
`mediaUrl`, `timeLimitSec`, `points`, `explanation`) plus one type-specific
field:

```jsonc
// single_choice | multi_choice | true_false
{ "type": "multi_choice", "options": [{ "id": "…", "position": 1, "text": "…", "isCorrect": true }] }

// puzzle: items listed in the correct order; shuffle before showing
{ "type": "puzzle", "items": [{ "id": "…", "position": 1, "text": "…" }] }

// slider: answers within ±tolerance of correctValue are correct
{ "type": "slider", "slider": { "min": 0, "max": 100, "step": 1, "correctValue": 42, "tolerance": 2, "unit": null } }
```

`settings.shuffleOptions` applies to choice questions only; puzzle items are
always shown shuffled.

Response: `201` (created) or `200` (replay of the same key and body), with
`{ "gameId": string, "pin": string, "hostUrl": string }`. The base app stores
`play_game_id` / `pin`, marks the session `launched`, and redirects the host
to `hostUrl`. That URL carries a token that is only valid for **2 minutes**,
so it is never reused later; see host re-entry.

### Errors and retries

The browser creates one idempotency key per "Start" intent. Every failure
marks the session `failed` and stores `error_code` and `error_message`
(classified in `src/lib/play-app/errors.ts`):

| Play app answer | `error_code` | Shown to the member | Retry |
| --- | --- | --- | --- |
| timeout (10 s), network error | `timeout` / `network` | "try again" | **same key**. The same session row is re-sent with an identical snapshot, so the play app replays a game it may already have created. |
| `5xx` | `server_error` | "service unavailable" | same key |
| `401` (bad signature / clock skew) | `unauthorized` | admin hint: check that `PLAY_APP_SHARED_SECRET` matches in both apps and that the server clock is correct | new key |
| `422` (key reused with a different body) | `idempotency_conflict` | "data changed, retry" | new key |
| other `4xx` (e.g. `400` invalid snapshot) | `rejected` | "rejected" | new key |
| `2xx` with an invalid body | `invalid_response` | "unexpected response" | new key |
| env not set | `config` | "not configured" | new key |

If the template was saved between a same-key failure and its retry, the
server refuses to re-send (it would get a `422`) and the next retry uses a new
key. A double click while launching gets "already starting". Re-sending the
key of a session that is already `launched` returns a fresh host link.

## Host re-entry ("Rejoin as host")

Shown on the history list, the session page, and the template's recent games
for sessions that are `launched` and younger than 12 h, and only to members
who pass `canRejoinGameSession`.

`POST ${PLAY_APP_URL}/api/games/{play_game_id}/host-link`, signed like above
with the body `{}`:

| Answer | Base app does |
| --- | --- |
| `200 { "hostUrl" }` | redirects the browser to `hostUrl` |
| `404` (unknown or finished game) | marks the session `finished` if results arrived, else `expired`, and shows "هذه اللعبة انتهت" |
| `401` / other | shows the classified error (as in the table above); the session is unchanged |

## Results webhook

`POST /api/play/results` (`src/app/api/play/results/route.ts`, logic in
`src/lib/play-app/results-webhook.ts`). It needs no login: `src/proxy.ts`
skips `/api`, and it is a route handler rather than a server action, so no
session or CSRF/Origin check applies. The signature is the only
authentication. The secret and signatures are never logged.

Headers: `Content-Type: application/json`, `X-Timestamp`, `X-Signature`
(same formula, over the raw body). The body (`src/types/game-results.ts`)
looks like this:

```jsonc
{
  "gameId": "…",                       // must equal game_sessions.play_game_id
  "sessionId": "uuid",                 // = snapshot.source.sessionId = game_sessions.id
  "finishedAt": "2026-11-25T12:00:00.000Z",
  "questionCount": 10,
  "players": [
    {
      "provider": "42",                // "42" | "discord" | "guest"
      "providerUserId": "12345",       // 42 id / Discord id / guest: random UUID (not an identity)
      "displayName": "…",              // for guests: the approved nickname
      "rank": 1,                       // ties share a rank
      "score": 8200,
      "correctCount": 9,
      "totalAnswerTimeMs": 41250
    }
  ]
}
```

Guest join is a built-in play-app feature of every game. It is **not** a
template setting: do not add it to `default_settings`, the editor, or the
snapshot. Guest `providerUserId` values are random UUIDs — do not log them or
treat them as durable identities.

Processing order: read the raw body (max 1 MB), verify the timestamp
(±5 min) and signature in constant time, parse with zod, then run one
conditional update (`id = sessionId AND play_game_id = gameId AND status <> 'finished'`).
That update sets `finished`, `finished_at`, `results_summary` (the whole
payload), `player_count`, and `winner_name`.

| Status | When |
| --- | --- |
| `200 { ok: true, alreadyFinished: false }` | results stored |
| `200 { ok: true, alreadyFinished: true }` | already `finished`: nothing changes (the play app's outbox retries until it gets a 2xx) |
| `400` | invalid JSON or schema |
| `401` | missing or invalid signature, or timestamp outside ±5 min |
| `404` | unknown `sessionId`, or `gameId` does not match |
| `413` | body over 1 MB |
| `503` | `PLAY_APP_SHARED_SECRET` not set |

## History

- `/dashboard/games/history`: every session, newest first, 20 per page, with a
  status filter (`?status=`) and an optional `?template=<id>` filter. Columns
  are template (or "قالب محذوف"), host, status, date, players, winner, plus
  Rejoin and details. Player count includes approved guests (they are the only
  guests present in the results payload).
- `/dashboard/games/history/{sessionId}`: session facts, the launch error for
  failed sessions, and the full leaderboard (rank, name, provider, score,
  correct answers, total answer time). Guests appear with a "ضيف" badge and
  their nickname, with no member link. Winner and leaderboard scoring treat
  guests the same as other players.
- Each template page ends with its 5 most recent games and links to the
  filtered history.

**Member linking:** a player whose `provider` is `"42"` or `"discord"` and
whose `providerUserId` matches a member (`42` → `members.ft_connection`,
`discord` → `members.dc_connection`) is shown with the member's name. That
name links to `/dashboard/members/{id}` when the viewer can open the members
page. Guests are never matched to members.
