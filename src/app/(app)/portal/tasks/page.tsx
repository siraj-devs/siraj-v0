import { PortalTaskTabs } from "@/components/club-tasks/portal-task-tabs";
import { StudentTasks } from "@/components/courses/student-tasks";
import { hasClubTasks } from "@/lib/club-tasks/queries";
import { MY_CLUB_TASKS_PATH } from "@/lib/club-tasks/types";
import { getStudentTaskBoard } from "@/lib/tasks/queries";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function PortalTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/tasks");

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect("/profile?next=/portal/tasks");
  }

  const { date } = await searchParams;
  const [board, showClub] = await Promise.all([
    getStudentTaskBoard(member.id, date ?? null),
    hasClubTasks(member.id),
  ]);
  // Not enrolled anywhere: club work is all there is to show.
  if (showClub && !board.unavailable && board.classes.length === 0) {
    redirect(MY_CLUB_TASKS_PATH);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-8 py-10 pb-16 md:py-14">
      {showClub && <PortalTaskTabs active="classes" />}
      <StudentTasks board={board} />
    </div>
  );
}
