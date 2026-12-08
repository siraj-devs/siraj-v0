import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { StudentTasks } from "@/components/courses/student-tasks";
import { getStudentTaskBoard } from "@/lib/tasks/queries";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function PortalTasksPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/portal/tasks");

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect("/profile?next=/portal/tasks");
  }

  const board = await getStudentTaskBoard(member.id);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-8 py-10 pb-16">
      <DashboardHeader
        eyebrow="بوابة الأعضاء"
        title="مهام اليوم"
        description="مهام دفعاتك المستحقة اليوم، وما فات خلال اليومين الماضيين."
      />
      <StudentTasks board={board} />
    </div>
  );
}
