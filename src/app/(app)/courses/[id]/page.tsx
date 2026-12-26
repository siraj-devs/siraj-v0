import { getMyPhoneVerification } from "@/app/actions/phone-verification";
import { CourseDetail } from "@/components/courses/course-detail";
import { getClassIdsWithWhatsappGroup } from "@/lib/class-whatsapp-groups";
import {
  canAccessCourse,
  getCourseAcl,
  getCourseById,
  getCourseClasses,
  getCourseContents,
  getMemberCourseEnrollments,
} from "@/lib/courses";
import {
  hasLearningStarted,
  pickLastClass,
  pickOpenClass,
  pickUpcomingClass,
} from "@/lib/course-schedule";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import { getActiveClassTasks } from "@/lib/tasks/queries";
import { needsPhoneVerification } from "@/lib/whatsapp/config";
import { notFound } from "next/navigation";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: raw } = await params;
  const id = Number(raw);
  if (!Number.isFinite(id)) notFound();

  const course = await getCourseById(id);
  if (!course || !course.is_published) notFound();

  const session = await getSession();
  const member = session ? await getMemberForSession(session) : null;
  const [enrollments, acl, classes] = await Promise.all([
    member ? getMemberCourseEnrollments(member.id, id) : Promise.resolve([]),
    getCourseAcl(id),
    getCourseClasses(id),
  ]);

  if (enrollments.length === 0 && !canAccessCourse(course, member, acl)) {
    notFound();
  }

  const openClass = pickOpenClass(classes);
  const upcomingClass = pickUpcomingClass(classes);
  const openEnrollment = openClass
    ? (enrollments.find((item) => item.class_id === openClass.id) ?? null)
    : null;
  const learningEnrollment =
    enrollments.find((item) => {
      const courseClass = classes.find((entry) => entry.id === item.class_id);
      return (
        courseClass != null &&
        hasLearningStarted(courseClass.learning_starts_at)
      );
    }) ??
    openEnrollment ??
    enrollments[0] ??
    null;

  const enrolledClass = learningEnrollment
    ? (classes.find((item) => item.id === learningEnrollment.class_id) ?? null)
    : null;

  // No open/upcoming/enrolled class: fall back to the latest (closed) class.
  const lastClass = pickLastClass(classes);

  const canEnrollInOpenClass = Boolean(openClass && !openEnrollment);
  const previewClass = openEnrollment
    ? openClass
    : canEnrollInOpenClass
      ? openClass
      : (enrolledClass ?? upcomingClass ?? lastClass);
  const previewKind = openEnrollment
    ? "enrolled"
    : openClass
      ? "open"
      : upcomingClass
        ? "upcoming"
        : enrolledClass
          ? "enrolled"
          : lastClass
            ? "closed"
            : "none";

  // The class being joined first, else the one being learned.
  const groupEnrollment = openEnrollment ?? learningEnrollment;
  const groupClassId =
    groupEnrollment && groupEnrollment.status !== "dropped"
      ? groupEnrollment.class_id
      : null;

  const [contents, tasks, groupClassIds] = await Promise.all([
    getCourseContents(id, previewClass?.id ?? null),
    getActiveClassTasks(previewClass?.id ?? null),
    getClassIdsWithWhatsappGroup(
      groupClassId != null ? [groupClassId] : [],
      member?.gender ?? null,
    ),
  ]);
  const phoneVerification =
    member && canEnrollInOpenClass && needsPhoneVerification(member)
      ? await getMyPhoneVerification()
      : null;
  const learningStarted = enrolledClass
    ? hasLearningStarted(enrolledClass.learning_starts_at)
    : false;

  // Unenroll targets the open-class enrollment if present and not started yet.
  const unenrollEnrollment =
    openEnrollment &&
    openClass &&
    !hasLearningStarted(openClass.learning_starts_at)
      ? openEnrollment
      : learningEnrollment && enrolledClass && !learningStarted
        ? learningEnrollment
        : null;

  return (
    <div className="py-10 pb-16 md:py-14">
      <CourseDetail
        course={course}
        contents={contents}
        tasks={tasks}
        enrollment={learningEnrollment}
        whatsappGroup={
          groupEnrollment &&
          groupClassId != null &&
          groupClassIds.has(groupClassId)
            ? { classId: groupClassId, status: groupEnrollment.whatsapp_status }
            : null
        }
        unenrollEnrollment={unenrollEnrollment}
        joinClass={openClass}
        previewClass={previewClass}
        previewKind={previewKind}
        learningStarted={learningStarted}
        canEnrollInOpenClass={canEnrollInOpenClass}
        isLoggedIn={Boolean(session)}
        isMember={Boolean(member)}
        hasCompleteProfile={isMemberProfileComplete(member)}
        phoneVerification={phoneVerification}
        profileFirstName={member?.first_name ?? ""}
        profileLastName={member?.last_name ?? ""}
        profilePhone={member?.phone ?? ""}
        profileGender={member?.gender ?? ""}
      />
    </div>
  );
}
