import { ClassLeaderboard } from "@/components/courses/class-leaderboard";
import { CourseLearnShell } from "@/components/courses/course-learn-shell";
import {
  getClassLeaderboard,
  getCompletedContentIds,
  getCourseById,
  getCourseClasses,
  getCourseContents,
  getEnrollmentForClass,
  getMyCourseRating,
} from "@/lib/courses";
import { hasLearningStarted } from "@/lib/course-schedule";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { getActiveClassTasks } from "@/lib/tasks/queries";
import { notFound, redirect } from "next/navigation";

export default async function ClassLeaderboardPage({
  params,
}: {
  params: Promise<{ courseId: string; classId: string }>;
}) {
  const session = await getSession();
  const { courseId: raw, classId: rawClass } = await params;
  if (!session) {
    redirect(`/login?next=/portal/learning/${raw}/class/${rawClass}/leaderboard`);
  }

  const id = Number(raw);
  const classId = Number(rawClass);
  if (!Number.isFinite(id) || !Number.isFinite(classId)) notFound();

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(`/profile?next=/portal/learning/${id}/class/${classId}/leaderboard`);
  }

  const course = await getCourseById(id);
  if (!course || !course.is_published) notFound();

  const enrollment = await getEnrollmentForClass(member.id, classId);
  if (!enrollment || enrollment.course_id !== id) redirect(`/courses/${id}`);

  const [contents, completed, myRating, classes, leaderboard, tasks] =
    await Promise.all([
      getCourseContents(id, classId),
      getCompletedContentIds(enrollment.id),
      getMyCourseRating(member.id, id),
      getCourseClasses(id),
      getClassLeaderboard(id, classId),
      getActiveClassTasks(classId),
    ]);

  const courseClass = classes.find((item) => item.id === classId) ?? null;
  if (!courseClass || !hasLearningStarted(courseClass.learning_starts_at)) {
    redirect(`/courses/${id}`);
  }

  return (
    <div className="py-10 pb-16 md:py-14">
      <CourseLearnShell
        course={course}
        classId={classId}
        enrollment={enrollment}
        contents={contents}
        tasks={tasks}
        completedIds={[...completed]}
        activeContentId={null}
        myRating={myRating}
        leaderboard={leaderboard}
        currentMemberId={member.id}
        showMiniLeaderboard={false}
        showNavArrows={false}
        headerVariant="compact"
      >
        <div className="space-y-6">
          <ClassLeaderboard
            entries={leaderboard}
            currentMemberId={member.id}
            courseId={id}
            classId={classId}
          />
        </div>
      </CourseLearnShell>
    </div>
  );
}
