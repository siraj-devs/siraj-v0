import type { GameSessionListItem, LeaderboardRow } from "@/app/actions/games";
import {
  StatusBadge,
  type BadgeTone,
} from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/empty-state";
import { RejoinGameButton } from "@/components/games/rejoin-game-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GAME_SESSION_STATUS_LABELS,
  type GameSessionStatus,
} from "@/lib/games";
import { GAMES_PATH } from "@/lib/games-access";
import {
  CheckCircle2,
  Clock,
  Gamepad2,
  Hourglass,
  Loader2,
  Radio,
  Trophy,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const GAME_HISTORY_PATH = `${GAMES_PATH}/history`;

export const GAME_SESSION_STATUS_STYLES: Record<
  GameSessionStatus,
  { tone: BadgeTone; icon: ReactNode }
> = {
  launching: { tone: "amber", icon: <Loader2 className="size-3" /> },
  launched: { tone: "sky", icon: <Radio className="size-3" /> },
  failed: { tone: "rose", icon: <XCircle className="size-3" /> },
  finished: { tone: "emerald", icon: <CheckCircle2 className="size-3" /> },
  expired: { tone: "slate", icon: <Hourglass className="size-3" /> },
};

export function GameSessionStatusBadge({
  status,
}: {
  status: GameSessionStatus;
}) {
  const style = GAME_SESSION_STATUS_STYLES[status];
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
    return <span className="text-muted-foreground">قالب محذوف</span>;
  }
  return (
    <Link
      href={`${GAMES_PATH}/${session.templateId}`}
      className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
    >
      {session.templateTitle}
    </Link>
  );
}

export function GameSessionsTable({
  sessions,
  showTemplate = true,
  emptyTitle = "لا ألعاب بعد",
  emptyDescription,
  emptyAction,
}: {
  sessions: GameSessionListItem[];
  showTemplate?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}) {
  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={<Gamepad2 />}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70">
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              {showTemplate && <th className="px-4 py-3 text-start font-medium">القالب</th>}
              <th className="px-4 py-3 text-start font-medium">المضيف</th>
              <th className="px-4 py-3 text-start font-medium">الحالة</th>
              <th className="px-4 py-3 text-start font-medium">التاريخ</th>
              <th className="px-4 py-3 text-start font-medium">اللاعبون</th>
              <th className="px-4 py-3 text-start font-medium">الفائز</th>
              <th className="px-4 py-3 text-end font-medium">
                <span className="sr-only">إجراءات</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/70">
            {sessions.map((session) => (
              <tr key={session.id} className="transition-colors hover:bg-muted/30">
                {showTemplate && (
                  <td className="px-4 py-3">
                    <TemplateTitle session={session} />
                  </td>
                )}

                <td className="px-4 py-3 text-foreground">
                  {session.hostName ?? (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <GameSessionStatusBadge status={session.status} />
                </td>

                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {formatSessionDate(session.createdAt)}
                </td>

                <td className="px-4 py-3 text-foreground tabular-nums">
                  {session.playerCount ?? (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  {session.winnerName ? (
                    <span className="inline-flex items-center gap-1.5 text-foreground">
                      <Trophy className="size-3.5 text-primary" />
                      {session.winnerName}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>

                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    {session.canRejoin && (
                      <RejoinGameButton sessionId={session.id} />
                    )}

                    <Button asChild variant="ghost" size="sm">
                      <Link href={`${GAME_HISTORY_PATH}/${session.id}`}>
                        التفاصيل
                      </Link>
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="divide-y divide-border/70 md:hidden">
        {sessions.map((session) => (
          <div key={session.id} className="space-y-3 p-4">
            {showTemplate && <TemplateTitle session={session} />}

            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-foreground">
                {session.hostName ?? <span className="text-muted-foreground">—</span>}
              </span>

              <GameSessionStatusBadge status={session.status} />
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">التاريخ</p>
                <p className="mt-1 text-muted-foreground">
                  {formatSessionDate(session.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">اللاعبون</p>
                <p className="mt-1 text-muted-foreground tabular-nums">
                  {session.playerCount ?? "—"}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground">الفائز</p>
                <p className="mt-1 flex items-center gap-1.5 text-foreground">
                  {session.winnerName ? (
                    <>
                      <Trophy className="size-3.5 text-primary" />
                      {session.winnerName}
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-3">
              {session.canRejoin && <RejoinGameButton sessionId={session.id} />}

              <Button asChild variant="ghost" size="sm">
                <Link href={`${GAME_HISTORY_PATH}/${session.id}`}>
                  التفاصيل
                </Link>
              </Button>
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
      <EmptyState
        icon={<Trophy />}
        title="لا نتائج بعد"
        description="يظهر ترتيب اللاعبين هنا فور وصول نتائج اللعبة."
      />
    );
  }

  return (
    <div className="max-w-full overflow-x-auto rounded-2xl border border-border/70">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-muted/40 text-xs text-muted-foreground">
          <tr>
            <th className="w-16 px-4 py-3 text-start font-medium">الترتيب</th>
            <th className="px-4 py-3 text-start font-medium">اللاعب</th>
            <th className="px-4 py-3 text-start font-medium">الحساب</th>
            <th className="px-4 py-3 text-start font-medium">النقاط</th>
            <th className="px-4 py-3 text-start font-medium">الإجابات الصحيحة</th>
            <th className="px-4 py-3 text-start font-medium">الوقت الكلي</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((row) => (
            <tr
              key={`${row.provider}:${row.providerUserId}`}
              className={row.rank === 1 ? "bg-primary/5" : undefined}
            >
              <td className="px-4 py-3 font-medium text-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  {row.rank === 1 && (
                    <Trophy className="size-3.5 text-primary" />
                  )}
                  {row.rank}
                </span>
              </td>
              <td className="px-4 py-3">
                {row.member && memberHref ? (
                  <Link
                    href={memberHref(row.member.id)}
                    className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
                  >
                    {row.member.name}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">
                    {row.member?.name ?? row.displayName}
                  </span>
                )}
                {row.member && row.member.name !== row.displayName && (
                  <span className="ms-2 text-xs text-muted-foreground">
                    <bdi>{row.displayName}</bdi>
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <Badge variant="muted">{PROVIDER_LABELS[row.provider]}</Badge>
              </td>
              <td className="px-4 py-3 font-medium text-foreground tabular-nums">
                {row.score}
              </td>
              <td className="px-4 py-3 text-foreground tabular-nums">
                {row.correctCount}
                {questionCount != null && ` / ${questionCount}`}
              </td>
              <td className="px-4 py-3 text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5 text-muted-foreground" />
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
