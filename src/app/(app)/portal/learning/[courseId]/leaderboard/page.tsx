import { getEnrollment, getMemberCourseEnrollments } from "@/lib/courses";
import { classLeaderboardPath } from "@/lib/learning-paths";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { notFound, redirect } from "next/navigation";

/** Old course-level leaderboard. Sends the learner to one class board. */
export default async function PortalCourseLeaderboardPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const session = await getSession();
  const { courseId: raw } = await params;
  if (!session) redirect(`/login?next=/portal/learning/${raw}/leaderboard`);

  const id = Number(raw);
  if (!Number.isFinite(id)) notFound();

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(`/profile?next=/portal/learning/${id}/leaderboard`);
  }

  const enrollments = await getMemberCourseEnrollments(member.id, id);
  if (enrollments.length !== 1) redirect(`/portal/learning/${id}`);

  const enrollment = enrollments[0] ?? (await getEnrollment(member.id, id));
  if (!enrollment?.class_id) redirect(`/courses/${id}`);
  redirect(classLeaderboardPath(id, enrollment.class_id));
}
