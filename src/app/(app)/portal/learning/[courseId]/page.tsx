import {
  getCourseById,
  getCourseClasses,
  getMemberCourseEnrollments,
} from "@/lib/courses";
import {
  formatClassDate,
  formatRegistrationWindow,
  hasLearningStarted,
} from "@/lib/course-schedule";
import { classLearningPath } from "@/lib/learning-paths";
import {
  getMemberForSession,
  isMemberProfileComplete,
} from "@/lib/members";
import { getSession } from "@/lib/session";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export default async function PortalCoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const session = await getSession();
  const { courseId: raw } = await params;
  if (!session) redirect(`/login?next=/portal/learning/${raw}`);

  const id = Number(raw);
  if (!Number.isFinite(id)) notFound();

  const member = await getMemberForSession(session);
  if (!member || !isMemberProfileComplete(member)) {
    redirect(`/profile?next=/portal/learning/${id}`);
  }

  const course = await getCourseById(id);
  if (!course || !course.is_published) notFound();

  const [enrollments, classes] = await Promise.all([
    getMemberCourseEnrollments(member.id, id),
    getCourseClasses(id),
  ]);
  const started = enrollments.filter((enrollment) => {
    const courseClass = classes.find((item) => item.id === enrollment.class_id);
    return courseClass != null && hasLearningStarted(courseClass.learning_starts_at);
  });

  if (started.length === 1 && started[0]?.class_id != null) {
    redirect(classLearningPath(id, started[0].class_id));
  }
  if (started.length === 0) redirect(`/courses/${id}`);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-10 pb-16">
      <div className="space-y-2">
        <p className="text-sm text-gold-800">تعلّمي</p>
        <h1 className="font-kufam text-3xl font-semibold text-foreground">
          {course.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          أنت ملتحق بأكثر من دفعة. اختر الدفعة التي تريد متابعة التعلم فيها.
        </p>
      </div>
      <ul className="overflow-hidden rounded-3xl border border-border/70 bg-background/70">
        {started.map((enrollment) => {
          const courseClass = classes.find((item) => item.id === enrollment.class_id);
          if (!courseClass || enrollment.class_id == null) return null;
          return (
            <li
              key={enrollment.id}
              className="border-b border-border/60 last:border-b-0"
            >
              <Link
                href={classLearningPath(id, enrollment.class_id)}
                className="flex flex-col gap-1 px-5 py-4 transition hover:bg-primary/4"
              >
                <span className="font-kufam text-lg text-foreground">
                  بداية التعلم {formatClassDate(courseClass.learning_starts_at)}
                </span>
                <span className="text-sm text-muted-foreground">
                  التسجيل {formatRegistrationWindow(courseClass)}
                  {" · "}
                  {Math.round(enrollment.progress_percentage)}%
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
