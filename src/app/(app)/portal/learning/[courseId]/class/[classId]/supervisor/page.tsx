import { ClassMembersBoard } from "@/components/courses/class-members-board";
import { getClassIdsWithWhatsappGroup } from "@/lib/class-whatsapp-groups";
import { getClassSupervisionBoard } from "@/lib/class-supervision";
import { formatClassDate, hasLearningStarted } from "@/lib/course-schedule";
import {
  getCourseById,
  getCourseClasses,
  getEnrollmentForClass,
} from "@/lib/courses";
import { classLearningPath } from "@/lib/learning-paths";
import { getMemberForSession, isMemberProfileComplete } from "@/lib/members";
import { getSession } from "@/lib/session";
import { notFound, redirect } from "next/navigation";

export default async function ClassMembersPage({
  params,
}: {
  params: Promise<{ courseId: string; classId: string }>;
}) {
  const session = await getSession();
  const { courseId: raw, classId: rawClass } = await params;
  if (!session) {
    redirect(
      `/login?next=/portal/learning/${raw}/class/${rawClass}/supervisor`,
    );
  }

  const id = Number(raw);
  const classId = Number(rawClass);
  if (!Number.isFinite(id) || !Number.isFinite(classId)) notFound();

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(
      `/profile?next=/portal/learning/${id}/class/${classId}/supervisor`,
    );
  }

  const course = await getCourseById(id);
  if (!course) notFound();

  // Phone numbers and progress are for this class's supervisors only.
  const enrollment = await getEnrollmentForClass(member.id, classId);
  if (
    !enrollment ||
    enrollment.course_id !== id ||
    enrollment.class_role !== "supervisor"
  ) {
    redirect("/portal/learning");
  }

  const classes = await getCourseClasses(id);
  const courseClass = classes.find((item) => item.id === classId);
  if (!courseClass) notFound();

  const [board, groupClassIds] = await Promise.all([
    getClassSupervisionBoard({
      courseId: id,
      classId,
      learningStartsAt: courseClass.learning_starts_at,
      viewerGender: member.gender,
    }),
    getClassIdsWithWhatsappGroup([classId], member.gender),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col py-10 pb-16 md:py-14">
      <ClassMembersBoard
        courseId={id}
        classId={classId}
        courseTitle={course.title}
        hasGroup={groupClassIds.has(classId)}
        thumbnailUrl={course.thumbnail_url}
        startsOn={formatClassDate(courseClass.learning_starts_at)}
        learningHref={
          hasLearningStarted(courseClass.learning_starts_at)
            ? classLearningPath(id, classId)
            : null
        }
        viewerId={member.id}
        board={board}
      />
    </div>
  );
}
