import { getClubTaskBoard } from "@/app/actions/club-tasks";
import { ClubTasksBoard } from "@/components/club-tasks/club-tasks-board";
import { CLUB_TASKS_PATH } from "@/lib/club-tasks/types";
import { gateDashboardPage } from "@/lib/dashboard-gate";
import { isUuid } from "@/lib/teams/types";

export default async function DashboardTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string }>;
}) {
  await gateDashboardPage(CLUB_TASKS_PATH);
  const [{ team }, board] = await Promise.all([
    searchParams,
    getClubTaskBoard(),
  ]);

  return (
    <div className="py-6 md:py-10">
      <ClubTasksBoard
        board={board}
        eyebrow="إدارة الفريق"
        title="مهام النادي"
        description="وزّع عمل النادي على الفرق والأعضاء، وتابع ما ينتظر المراجعة."
        emptyDescription="تظهر هنا مهام كل الفرق فور إنشائها."
        initialTeamId={isUuid(team) ? team : undefined}
      />
    </div>
  );
}
