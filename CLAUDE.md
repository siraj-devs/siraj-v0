# CLAUDE.md

Siraj (سراج) is a student club platform. It has a public site, member login (42 / Discord / Google OAuth), an admin dashboard (members, calendar, finance, courses, sessions, games, etc.) and a learner portal. The UI is Arabic and RTL.

## Stack

- Next.js 16 (App Router, Turbopack, Server Actions), React 19, TypeScript strict
- Supabase (Postgres) through `@supabase/ssr`. Migrations live in `supabase/migrations/`
- Tailwind v4 with shadcn/ui ("new-york") primitives in `src/components/ui`. Icons come from Phosphor and Lucide
- Env is validated with zod through `@t3-oss/env-nextjs` in `src/env.ts`
- Bun is the package manager and test runner (`bun:test`)

## Commands

```bash
bun install
bun run db:start      # local Supabase (needs Docker); put printed keys in .env.local
bun run dev           # http://localhost:3000
bun run build         # production build
bun run lint          # eslint (next/core-web-vitals + next/typescript)
bun run typecheck     # tsc --noEmit
bun run test          # bun test src
bun test src/lib/play-app/sign.test.ts   # single file
bunx supabase db reset                   # re-apply all migrations locally
```

Copy `.env.example` to `.env.local`. `src/env.ts` fails at startup if a required var is missing, and the OAuth vars for all three providers are required. For live games, set `PLAY_APP_URL=http://localhost:3000/api/dev/mock-play` to use the built-in mock. See `docs/GAMES.md`.

## Layout

- `src/app/(app)/`: pages. Under it, `dashboard/*` is the admin area, `portal/*` is learner-facing, and there are public pages (`join`, `login`, `courses`, `sessions`, ...)
- `src/app/actions/*.ts`: `"use server"` actions, one file per domain. This is where reads and writes go
- `src/app/api/`: OAuth routes (`auth/{42,discord,google}` + callbacks), play-app results webhook, dev mock play app
- `src/proxy.ts`: Next middleware. It handles maintenance mode, disabled pages, and the auth/permission gates for `/dashboard`, `/portal`, `/sessions/*`
- `src/lib/`: domain logic and helpers, as framework-free as possible. Covers permissions, members, courses, tasks, the play-app client, and the Supabase clients in `lib/supabase/{server,client}.ts`
- `src/components/`: feature components (`*-manager.tsx` is the dashboard CRUD UI). Subfolders group features, and `ui/` holds the shadcn primitives
- `src/index.d.ts`: global ambient types (`SessionData`, `MemberRole`, `Submission`, ...)
- `docs/GAMES.md`: the play-app integration contract (HMAC signing, results webhook, session lifecycle)
- `docs/WHATSAPP.md`: phone verification through the club's WhatsApp number (Meta setup, webhook, flow)

## Conventions

- **Auth is custom, not Supabase Auth.** The session is one signed cookie, `siraj-session` (HMAC-SHA256 with `SESSION_SECRET`, 5-day expiry inside the signed payload; see `@/lib/session-token`). Read it with `getSession()` and set it with `setSessionCookie()` from `@/lib/session`. Never trust or read the cookie value directly.
- **The server Supabase client uses the secret key, so it bypasses RLS.** Every server action must check authorization itself, using the guards in `@/lib/auth-guards` (`requirePageAccess`, `requirePageEdit`, ...). Dashboard pages call `gateDashboardPage(path)` from `@/lib/dashboard-gate`.
- **Permissions** come from the member role (`owner > admin > participant > veteran > newcomer`) plus per-page grants (`PageGrant { path, access: "view" | "edit" }`, see `@/lib/page-permissions`). A new dashboard page must be added to `GRANTABLE_DASHBOARD_PAGES` and the access helpers in `@/lib/dashboard-access`.
- **Members of the other gender are hidden from everyone except owners**, in teams and club tasks too. Filter with `canSeePerson` (`@/lib/club-people`) on the server, and send only a count of who was left out.
- **Two kinds of tasks.** `class_tasks` (`@/lib/tasks`, `/portal/tasks`) are repeating homework for a course class. `club_tasks` (`@/lib/club-tasks`, `/dashboard/tasks`, `/portal/tasks/club`) are the club's own work; who can do what is in `club-tasks/access.ts`. The dashboard is where they are managed; the portal only lets members update the status of their own.
- **Server action results** use the shape `{ success: true, ... } | { success: false; error: string }`. Error messages shown to users are in Arabic. After mutations, call `revalidatePath(...)`.
- **Pages** are async server components. They fetch data by calling actions and pass it to a `"use client"` component.
- Import with the `@/*` alias (maps to `src/*`). Files are kebab-case and exports are named.
- Prettier runs with organize-imports and the tailwind class-sorting plugins. Use 2-space indent and double quotes.
- **UI work follows [DESIGN.md](DESIGN.md).** Read it before building or restyling any page or component: colors, typography, components, layout, and RTL rules all live there. Items marked "(suggested)" are the agreed direction for patterns the code doesn't have yet.
- Tests are colocated as `*.test.ts` next to pure logic in `src/lib`.
- New migrations go in `supabase/migrations/YYYYMMDDHHMMSS_description.sql`. Never edit migrations that already exist.
- Commit messages use conventional-ish prefixes (`feat:`, `refactor:`, `fix:`, `chore:`).
- Never credit Claude or any AI tool in commits or pull requests: no `Co-Authored-By` trailer and no "Generated with" line.
- Never commit `.env*` files. Only `.env.example` is tracked.
