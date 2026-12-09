"use client";

import { MetaChip, StarRating } from "@/components/courses/course-ui";
import { Rosette } from "@/components/islamic-motif";
import {
  hasLearningStarted,
  isRegistrationOpeningSoon,
} from "@/lib/course-schedule";
import type { CourseWithMeta } from "@/lib/course-types";
import type { MemberEnrollmentBrief } from "@/lib/courses";
import { classLearningPath } from "@/lib/learning-paths";
import {
  BookOpen,
  CalendarClock,
  ClipboardList,
  HelpCircle,
  Lock,
  Shield,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function CoursesCatalog({
  courses,
  enrollments = [],
}: {
  courses: CourseWithMeta[];
  enrollments?: MemberEnrollmentBrief[];
}) {
  const enrollmentsByCourse = new Map<number, MemberEnrollmentBrief[]>();
  for (const item of enrollments) {
    const list = enrollmentsByCourse.get(item.courseId) ?? [];
    list.push(item);
    enrollmentsByCourse.set(item.courseId, list);
  }

  if (courses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <Rosette className="mb-4 size-10 text-primary/25" />
        <p className="font-kufam text-lg text-foreground">
          لا دورات منشورة بعد
        </p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          ستظهر الدورات هنا عند نشرها من لوحة التحكم.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7">
      {courses.map((course) => {
        const closed = !course.registration_open;
        const opensOn = course.registration_opens_on ?? null;
        const opensSoon =
          closed && opensOn != null && isRegistrationOpeningSoon(opensOn);
        const courseEnrollments = enrollmentsByCourse.get(course.id) ?? [];
        const startedEnrollments = courseEnrollments.filter(
          (item) =>
            item.classId != null &&
            item.learningStartsAt &&
            hasLearningStarted(item.learningStartsAt),
        );
        const isEnrolled = courseEnrollments.length > 0;
        const learningStarted = startedEnrollments.length > 0;
        const learnHref =
          startedEnrollments.length === 1 && startedEnrollments[0]?.classId
            ? classLearningPath(course.id, startedEnrollments[0].classId)
            : `/portal/learning/${course.id}`;
        return (
          <li key={course.id}>
            <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-border/70 bg-background/80 p-3 shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)] transition-all duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)]">
              <Link
                href={`/courses/${course.id}`}
                className="absolute inset-0 z-0 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label={course.title}
              />
              <div className="pointer-events-none relative aspect-video overflow-hidden rounded-2xl bg-muted/12">
                {course.thumbnail_url ? (
                  <Image
                    src={course.thumbnail_url}
                    alt={course.title}
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
                    <Rosette className="size-16" />
                  </div>
                )}
                {opensSoon ? (
                  <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800 ring-1 ring-sky-200 backdrop-blur ring-inset">
                    <CalendarClock className="size-3" />
                    التسجيل يفتح قريباً
                  </span>
                ) : closed ? (
                  <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800 ring-1 ring-rose-200 backdrop-blur ring-inset">
                    <Lock className="size-3" />
                    مغلق
                  </span>
                ) : null}
                {course.visibility === "private" && (
                  <span
                    className={`absolute top-3 inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-800 ring-1 ring-violet-200 backdrop-blur ring-inset ${
                      closed ? "start-3" : "end-3"
                    }`}
                  >
                    <Shield className="size-3" />
                    خاص
                  </span>
                )}
              </div>

              <div className="pointer-events-none relative z-10 flex flex-1 flex-col gap-3 px-2 pt-4 pb-2">
                <h3 className="font-kufam text-xl leading-8 font-medium text-foreground">
                  {course.title}
                </h3>

                {course.description && (
                  <p className="line-clamp-2 text-sm leading-7 text-foreground/65">
                    {course.description}
                  </p>
                )}

                <StarRating
                  value={course.rating_avg}
                  count={course.rating_count}
                />

                <div className="mt-auto space-y-2 pt-1">
                  {(course.lesson_count > 0 ||
                    course.exam_count > 0 ||
                    course.task_count > 0) && (
                    <div className="flex flex-wrap gap-2">
                      {course.lesson_count > 0 && (
                        <MetaChip icon={BookOpen}>
                          الدروس: {course.lesson_count}
                        </MetaChip>
                      )}
                      {course.exam_count > 0 && (
                        <MetaChip icon={HelpCircle}>
                          التقويمات: {course.exam_count}
                        </MetaChip>
                      )}
                      {course.task_count > 0 && (
                        <MetaChip icon={ClipboardList}>
                          المهام: {course.task_count}
                        </MetaChip>
                      )}
                    </div>
                  )}

                  {isEnrolled ? (
                    <div className="pointer-events-auto relative z-10 flex gap-2">
                      {learningStarted && (
                        <Link
                          href={learnHref}
                          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground transition hover:brightness-110"
                        >
                          متابعة التعلم
                        </Link>
                      )}
                      <Link
                        href={`/courses/${course.id}`}
                        className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-background text-sm font-medium text-foreground transition hover:bg-muted"
                      >
                        عرض الدورة
                      </Link>
                    </div>
                  ) : (
                    <span className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground transition-all group-hover:brightness-110">
                      {closed ? "عرض الدورة" : "الإلتحاق الآن"}
                    </span>
                  )}
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
