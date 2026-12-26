import { getGameSessionDetail } from "@/app/actions/games";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { FormSection } from "@/components/dashboard/form-section";
import {
  formatSessionDate,
  GAME_HISTORY_PATH,
  GameLeaderboard,
  GameSessionStatusBadge,
} from "@/components/games/game-sessions";
import { RejoinGameButton } from "@/components/games/rejoin-game-button";
import { Button } from "@/components/ui/button";
import { canOpenDashboardPath } from "@/lib/dashboard-access";
import { gateGamesPage } from "@/lib/dashboard-gate";
import { GAMES_PATH } from "@/lib/games-access";
import { CircleHelp, Info, Trophy, Users, XCircle } from "lucide-react";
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
  const templateTitle = session.templateId ? session.templateTitle : null;

  return (
    <div className="min-w-0 py-6 md:py-10">
      <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-8 pb-16">
        <DashboardHeader
          back={{ href: GAME_HISTORY_PATH, label: "سجل الألعاب" }}
          title={templateTitle ?? "قالب محذوف"}
          badge={<GameSessionStatusBadge status={session.status} />}
          description={
            session.hostName ? `المضيف: ${session.hostName}` : undefined
          }
          action={
            <div className="flex flex-wrap gap-2">
              {templateTitle !== null && (
                <Button asChild variant="outline">
                  <Link href={`${GAMES_PATH}/${session.templateId}`}>
                    فتح القالب
                  </Link>
                </Button>
              )}
              {session.canRejoin && (
                <RejoinGameButton
                  sessionId={session.id}
                  size="default"
                  variant="default"
                />
              )}
            </div>
          }
          stats={[
            {
              key: "players",
              label: "اللاعبون",
              value: session.playerCount ?? "—",
              icon: <Users />,
            },
            {
              key: "questions",
              label: "الأسئلة",
              value: session.questionCount ?? "—",
              icon: <CircleHelp />,
            },
            {
              key: "winner",
              label: "الفائز",
              value: session.winnerName ?? "—",
              icon: <Trophy />,
              valueClassName: "break-words text-foreground",
            },
          ]}
        />

        {session.status === "failed" && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
          >
            <XCircle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">
                فشل التشغيل{session.errorCode ? ` (${session.errorCode})` : ""}
              </p>
              {session.errorMessage && (
                <p
                  className="mt-1 text-start font-mono text-xs break-words"
                  dir="ltr"
                >
                  {session.errorMessage}
                </p>
              )}
            </div>
          </div>
        )}

        <FormSection icon={<Info />} title="تفاصيل اللعبة">
          <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <Fact label="بدأت">{formatSessionDate(session.createdAt)}</Fact>
            <Fact label="انتهت">
              {session.finishedAt ? formatSessionDate(session.finishedAt) : "—"}
            </Fact>
            <Fact label="رمز الدخول">
              <span className="font-mono tracking-widest" dir="ltr">
                {session.pin ?? "—"}
              </span>
            </Fact>
            <Fact label="إصدار القالب">{session.templateVersion}</Fact>
          </dl>
        </FormSection>

        {/* A game that never launched has no results to wait for. */}
        {session.status !== "failed" && (
          <section className="space-y-4">
            <h2 className="font-kufam text-xl text-foreground">الترتيب النهائي</h2>
            <GameLeaderboard
              rows={session.leaderboard}
              questionCount={session.questionCount}
              memberHref={
                canOpenMembers ? (memberId) => `${MEMBERS_PATH}/${memberId}` : null
              }
            />
          </section>
        )}
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium text-foreground">{children}</dd>
    </div>
  );
}
