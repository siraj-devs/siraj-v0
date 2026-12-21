import { StudentTasks } from "@/components/courses/student-tasks";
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
  const board = await getStudentTaskBoard(member.id, date ?? null);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col py-10 pb-16 md:py-14">
      <StudentTasks board={board} />
    </div>
  );
}
