import { CourseLearnShell } from "@/components/courses/course-learn-shell";
import {
  WhatsappGroupButton,
  WhatsappGroupHint,
} from "@/components/courses/whatsapp-group-link";
import { getClassIdsWithWhatsappGroup } from "@/lib/class-whatsapp-groups";
import {
  getClassLeaderboard,
  getCompletedContentIds,
  getCourseById,
  getCourseClasses,
  getCourseContents,
  getEnrollmentForClass,
  getMyCourseRating,
} from "@/lib/courses";
import {
  formatClassDate,
  formatRegistrationWindow,
  hasLearningStarted,
  nextOpenLesson,
} from "@/lib/course-schedule";
import { lessonLearningPath } from "@/lib/learning-paths";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { getActiveClassTasks } from "@/lib/tasks/queries";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export default async function ClassLearningPage({
  params,
}: {
  params: Promise<{ courseId: string; classId: string }>;
}) {
  const session = await getSession();
  const { courseId: raw, classId: rawClass } = await params;
  if (!session) {
    redirect(`/login?next=/portal/learning/${raw}/class/${rawClass}`);
  }

  const id = Number(raw);
  const classId = Number(rawClass);
  if (!Number.isFinite(id) || !Number.isFinite(classId)) notFound();

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(`/profile?next=/portal/learning/${id}/class/${classId}`);
  }

  const course = await getCourseById(id);
  if (!course || !course.is_published) notFound();

  const enrollment = await getEnrollmentForClass(member.id, classId);
  if (!enrollment || enrollment.course_id !== id) redirect(`/courses/${id}`);

  const [contents, completed, myRating, classes, leaderboard, tasks, groupIds] =
    await Promise.all([
      getCourseContents(id, classId),
      getCompletedContentIds(enrollment.id),
      getMyCourseRating(member.id, id),
      getCourseClasses(id),
      getClassLeaderboard(id, classId),
      getActiveClassTasks(classId),
      getClassIdsWithWhatsappGroup([classId], member.gender),
    ]);
  const courseClass = classes.find((item) => item.id === classId) ?? null;
  if (!courseClass || !hasLearningStarted(courseClass.learning_starts_at)) {
    redirect(`/courses/${id}`);
  }
  const resumeTarget = nextOpenLesson(contents, completed);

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
        showNavArrows={false}
        headerAction={
          groupIds.has(classId) && enrollment.status !== "dropped" ? (
            <div className="flex shrink-0 flex-col gap-2 sm:w-56">
              <WhatsappGroupButton
                courseId={id}
                classId={classId}
                status={enrollment.whatsapp_status}
              />
              <WhatsappGroupHint status={enrollment.whatsapp_status} />
            </div>
          ) : null
        }
      >
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/80 px-6 py-16 text-center">
          <p className="font-kufam text-xl text-foreground">اختر درساً للبدء</p>
          <p className="mt-2 text-sm text-muted-foreground">
            التسجيل {formatRegistrationWindow(courseClass)}
            {" · بداية التعلم "}
            {formatClassDate(courseClass.learning_starts_at)}
          </p>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            هذه دروس هذه الدفعة فقط.
          </p>
          {resumeTarget && (
            <Link
              href={lessonLearningPath(id, classId, resumeTarget.id)}
              className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition hover:brightness-110"
            >
              متابعة التعلم
            </Link>
          )}
        </div>
      </CourseLearnShell>
    </div>
  );
}
