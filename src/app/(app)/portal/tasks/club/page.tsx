import { getMyClubTaskBoard } from "@/app/actions/club-tasks";
import { ClubTasksBoard } from "@/components/club-tasks/club-tasks-board";
import { PortalTaskTabs } from "@/components/club-tasks/portal-task-tabs";
import { MY_CLUB_TASKS_PATH } from "@/lib/club-tasks/types";
import { getMemberEnrollmentBriefs } from "@/lib/courses";
import { getMemberForSession, isMemberProfileComplete } from "@/lib/members";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function MyClubTasksPage() {
  const session = await getSession();
  if (!session) redirect(`/login?next=${MY_CLUB_TASKS_PATH}`);

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(`/profile?next=${MY_CLUB_TASKS_PATH}`);
  }

  const [board, enrollments] = await Promise.all([
    getMyClubTaskBoard(),
    getMemberEnrollmentBriefs(member.id),
  ]);
  const leads = board.teams.length > 0;

  return (
    <div className="flex w-full min-w-0 flex-col py-10 md:py-14">
      <ClubTasksBoard
        board={board}
        eyebrow="مهامي"
        title="مهام النادي"
        description={
          leads
            ? "ما كُلّفت به، ومهام الفرق التي تقودها."
            : "ما كُلّفت به من عمل النادي. حدّث الحالة كلما تقدّمت."
        }
        emptyDescription={
          leads
            ? "أنشئ مهمة لفريقك، أو انتظر حتى تُسند إليك واحدة."
            : "تظهر هنا فور أن تُسند إليك مهمة."
        }
        tabs={enrollments.length > 0 && <PortalTaskTabs active="club" />}
      />
    </div>
  );
}
