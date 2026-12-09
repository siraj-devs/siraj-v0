import type { GameSessionListItem, LeaderboardRow } from "@/app/actions/games";
import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import { RejoinGameButton } from "@/components/games/rejoin-game-button";
import {
  GAME_SESSION_STATUS_LABELS,
  type GameSessionStatus,
} from "@/lib/games";
import { GAMES_PATH } from "@/lib/games-access";
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Loader2,
  Radio,
  Trophy,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const GAME_HISTORY_PATH = `${GAMES_PATH}/history`;

const STATUS_STYLES: Record<
  GameSessionStatus,
  { tone: BadgeTone; icon: ReactNode }
> = {
  launching: { tone: "sky", icon: <Loader2 className="size-3" /> },
  launched: { tone: "violet", icon: <Radio className="size-3" /> },
  failed: { tone: "rose", icon: <XCircle className="size-3" /> },
  finished: { tone: "emerald", icon: <CheckCircle2 className="size-3" /> },
  expired: { tone: "slate", icon: <Hourglass className="size-3" /> },
};

export function GameSessionStatusBadge({
  status,
}: {
  status: GameSessionStatus;
}) {
  const style = STATUS_STYLES[status];
  return (
    <StatusBadge
      tone={style.tone}
      size="sm"
      icon={style.icon}
      label={GAME_SESSION_STATUS_LABELS[status]}
    />
  );
}

export function formatSessionDate(value: string) {
  return new Date(value).toLocaleString("ar-MA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(ms: number) {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)} ث`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} د ${Math.round(seconds % 60)} ث`;
}

export function TemplateTitle({ session }: { session: GameSessionListItem }) {
  if (!session.templateId || session.templateTitle == null) {
    return <span className="text-slate-400 italic">قالب محذوف</span>;
  }
  return (
    <Link
      href={`${GAMES_PATH}/${session.templateId}`}
      className="font-medium text-slate-900 hover:text-violet-700 hover:underline"
    >
      {session.templateTitle}
    </Link>
  );
}

export function GameSessionsTable({
  sessions,
  showTemplate = true,
  emptyLabel = "لا توجد ألعاب بعد.",
}: {
  sessions: GameSessionListItem[];
  showTemplate?: boolean;
  emptyLabel?: string;
}) {
  if (sessions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Desktop table */}
      <div className="hidden md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
            <tr>
              {showTemplate && <th className="px-4 py-3 text-start">القالب</th>}
              <th className="px-4 py-3 text-start">المضيف</th>
              <th className="px-4 py-3 text-start">الحالة</th>
              <th className="px-4 py-3 text-start">التاريخ</th>
              <th className="px-4 py-3 text-start">اللاعبون</th>
              <th className="px-4 py-3 text-start">الفائز</th>
              <th className="px-4 py-3 text-end">
                <span className="sr-only">إجراءات</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {sessions.map((session) => (
              <tr key={session.id} className="hover:bg-slate-50/60">
                {showTemplate && (
                  <td className="px-4 py-3">
                    <TemplateTitle session={session} />
                  </td>
                )}

                <td className="px-4 py-3 text-slate-700">
                  {session.hostName ?? (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <GameSessionStatusBadge status={session.status} />
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                  {formatSessionDate(session.createdAt)}
                </td>

                <td className="px-4 py-3 text-slate-700 tabular-nums">
                  {session.playerCount ?? (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  {session.winnerName ? (
                    <span className="inline-flex items-center gap-1.5 text-slate-800">
                      <Trophy className="size-3.5 text-amber-500" />
                      {session.winnerName}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    {session.canRejoin && (
                      <RejoinGameButton sessionId={session.id} />
                    )}

                    <Link
                      href={`${GAME_HISTORY_PATH}/${session.id}`}
                      className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-50"
                    >
                      التفاصيل
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="divide-y divide-slate-100 md:hidden">
        {sessions.map((session) => (
          <div key={session.id} className="space-y-3 p-4">
            {showTemplate && <TemplateTitle session={session} />}

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-800">
                {session.hostName ?? <span className="text-slate-400">—</span>}
              </span>

              <GameSessionStatusBadge status={session.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-slate-400">التاريخ</p>
                <p className="mt-1 text-slate-600">
                  {formatSessionDate(session.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">اللاعبون</p>
                <p className="mt-1 text-slate-600 tabular-nums">
                  {session.playerCount ?? "—"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">الفائز</p>
                <p className="mt-1 flex items-center gap-1.5 text-slate-700">
                  {session.winnerName ? (
                    <>
                      <Trophy className="size-3.5 text-amber-500" />
                      {session.winnerName}
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              {session.canRejoin && <RejoinGameButton sessionId={session.id} />}

              <Link
                href={`${GAME_HISTORY_PATH}/${session.id}`}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-50"
              >
                التفاصيل
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const PROVIDER_LABELS: Record<LeaderboardRow["provider"], string> = {
  "42": "42",
  discord: "Discord",
  guest: "ضيف",
};

export function GameLeaderboard({
  rows,
  questionCount,
  memberHref,
}: {
  rows: LeaderboardRow[];
  questionCount: number | null;
  /** `null` when the viewer can't open member pages. */
  memberHref: ((memberId: number) => string) | null;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
        لم تصل نتائج هذه اللعبة.
      </div>
    );
  }

  return (
    <div className="max-w-full overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
          <tr>
            <th className="w-16 px-4 py-3 text-start">الترتيب</th>
            <th className="px-4 py-3 text-start">اللاعب</th>
            <th className="px-4 py-3 text-start">الحساب</th>
            <th className="px-4 py-3 text-start">النقاط</th>
            <th className="px-4 py-3 text-start">الإجابات الصحيحة</th>
            <th className="px-4 py-3 text-start">الوقت الكلي</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={`${row.provider}:${row.providerUserId}`}
              className={row.rank === 1 ? "bg-amber-50/50" : undefined}
            >
              <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  {row.rank === 1 && (
                    <Trophy className="size-3.5 text-amber-500" />
                  )}
                  {row.rank}
                </span>
              </td>
              <td className="px-4 py-3">
                {row.member && memberHref ? (
                  <Link
                    href={memberHref(row.member.id)}
                    className="font-medium text-slate-900 hover:text-violet-700 hover:underline"
                  >
                    {row.member.name}
                  </Link>
                ) : (
                  <span className="font-medium text-slate-900">
                    {row.member?.name ?? row.displayName}
                  </span>
                )}
                {row.member && row.member.name !== row.displayName && (
                  <span className="ms-2 text-xs text-slate-400" dir="auto">
                    {row.displayName}
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {PROVIDER_LABELS[row.provider]}
                </span>
              </td>
              <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                {row.score}
              </td>
              <td className="px-4 py-3 text-slate-700 tabular-nums">
                {row.correctCount}
                {questionCount != null && ` / ${questionCount}`}
              </td>
              <td className="px-4 py-3 text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-slate-400" />
                  {formatDuration(row.totalAnswerTimeMs)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
