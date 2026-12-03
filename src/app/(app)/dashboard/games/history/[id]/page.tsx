import { getGameSessionDetail } from "@/app/actions/games";
import {
  formatSessionDate,
  GAME_HISTORY_PATH,
  GameLeaderboard,
  GameSessionStatusBadge,
  TemplateTitle,
} from "@/components/games/game-sessions";
import { RejoinGameButton } from "@/components/games/rejoin-game-button";
import { canOpenDashboardPath } from "@/lib/dashboard-access";
import { gateGamesPage } from "@/lib/dashboard-gate";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

const MEMBERS_PATH = "/dashboard/members";

export default async function GameSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { member, permissions } = await gateGamesPage("games.view");
  const { id } = await params;
  const session = await getGameSessionDetail(id);
  if (!session) notFound();

  const canOpenMembers = canOpenDashboardPath(
    member.role,
    permissions,
    `${MEMBERS_PATH}/0`,
  );

  return (
    <div className="min-w-0 py-6 md:py-10">
      <div className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-8 pb-16">
        <Link
          href={GAME_HISTORY_PATH}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-violet-700"
        >
          <ArrowRight className="size-4" />
          سجل الألعاب
        </Link>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-violet-600">جلسة لعب</p>
              <h1 className="text-2xl font-bold text-slate-900">
                <TemplateTitle session={session} />
              </h1>
              <GameSessionStatusBadge status={session.status} />
            </div>
            {session.canRejoin && (
              <RejoinGameButton sessionId={session.id} size="default" />
            )}
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <Fact label="المضيف">{session.hostName ?? "—"}</Fact>
            <Fact label="بدأت">{formatSessionDate(session.createdAt)}</Fact>
            <Fact label="انتهت">
              {session.finishedAt ? formatSessionDate(session.finishedAt) : "—"}
            </Fact>
            <Fact label="رمز الدخول">
              <span className="font-mono tracking-widest" dir="ltr">
                {session.pin ?? "—"}
              </span>
            </Fact>
            <Fact label="اللاعبون">{session.playerCount ?? "—"}</Fact>
            <Fact label="الأسئلة">{session.questionCount ?? "—"}</Fact>
            <Fact label="إصدار القالب">{session.templateVersion}</Fact>
            <Fact label="الفائز">{session.winnerName ?? "—"}</Fact>
          </dl>

          {session.status === "failed" && (
            <div className="mt-6 rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">
              <p className="font-semibold">
                فشل التشغيل{session.errorCode ? ` (${session.errorCode})` : ""}
              </p>
              {session.errorMessage && (
                <p className="mt-1 break-words font-mono text-xs" dir="ltr">
                  {session.errorMessage}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">الترتيب النهائي</h2>
          <GameLeaderboard
            rows={session.leaderboard}
            questionCount={session.questionCount}
            memberHref={
              canOpenMembers ? (memberId) => `${MEMBERS_PATH}/${memberId}` : null
            }
          />
        </section>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-slate-900">{children}</dd>
    </div>
  );
}
