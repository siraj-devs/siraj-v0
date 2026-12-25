"use client";

import {
  markContentComplete,
  rateCourse,
  unenrollFromCourse,
} from "@/app/actions/courses";
import { ConfirmDeleteModal } from "@/components/confirm-delete-modal";
import { ClassLeaderboard } from "@/components/courses/class-leaderboard";
import {
  CONTENT_TYPE_ICON,
  ProgressRing,
  RatingInput,
} from "@/components/courses/course-ui";
import { Rosette } from "@/components/islamic-motif";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  formatLessonDateRange,
  formatLessonDuration,
  hasLessonStarted,
  isLessonLocked,
} from "@/lib/course-schedule";
import type {
  ClassLeaderboardEntry,
  CourseContent,
  CourseWithMeta,
  Enrollment,
} from "@/lib/course-types";
import {
  classLeaderboardPath,
  classLearningPath,
  lessonLearningPath,
} from "@/lib/learning-paths";
import { formatTaskTime } from "@/lib/tasks/dates";
import { describeRecurrence } from "@/lib/tasks/recurrence";
import type { ClassTask } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Lock,
  MoreHorizontal,
  Paperclip,
  Trash2,
  Trophy,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

export function CourseLearnShell({
  course,
  classId,
  enrollment,
  contents,
  tasks = [],
  completedIds,
  activeContentId,
  myRating = null,
  allowUnenroll = false,
  leaderboard = [],
  currentMemberId = null,
  showMiniLeaderboard = true,
  showNavArrows = true,
  headerVariant = "full",
  headerAction,
  children,
}: {
  course: CourseWithMeta;
  classId: number;
  enrollment: Enrollment;
  contents: CourseContent[];
  tasks?: ClassTask[];
  completedIds: number[];
  activeContentId: number | null;
  myRating?: number | null;
  allowUnenroll?: boolean;
  leaderboard?: ClassLeaderboardEntry[];
  currentMemberId?: number | null;
  showMiniLeaderboard?: boolean;
  showNavArrows?: boolean;
  /** Full hero on course overview; compact bar on lesson/leaderboard. */
  headerVariant?: "full" | "compact";
  /** Extra action at the end of the full header. */
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmUnenroll, setConfirmUnenroll] = useState(false);
  const completed = new Set(completedIds);

  const activeIndex = contents.findIndex((item) => item.id === activeContentId);
  const previous = activeIndex > 0 ? contents[activeIndex - 1] : null;
  const next =
    activeIndex >= 0 && activeIndex < contents.length - 1
      ? contents[activeIndex + 1]
      : null;
  const activeContent = activeIndex >= 0 ? contents[activeIndex] : null;
  const nextUnlocked = Boolean(
    next &&
    activeContent &&
    completed.has(activeContent.id) &&
    hasLessonStarted(next),
  );

  function isLocked(index: number) {
    return isLessonLocked(contents, index, completed);
  }

  function onComplete() {
    if (!activeContentId) return;
    startTransition(async () => {
      const result = await markContentComplete(course.id, activeContentId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`التقدم: ${result.progress}%`);
      router.refresh();
    });
  }

  function onRate(rating: number) {
    startTransition(async () => {
      const result = await rateCourse(course.id, rating);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("شكراً لتقييمك");
      router.refresh();
    });
  }

  function onUnenroll() {
    startTransition(async () => {
      const result = await unenrollFromCourse(course.id, classId);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setConfirmUnenroll(false);
      toast.success("تم إلغاء الالتحاق بالدورة");
      router.push("/portal/learning");
      router.refresh();
    });
  }

  const lessonPanel = (
    <nav className="overflow-hidden rounded-2xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]">
      <div className="flex items-center justify-between border-b border-border/60 bg-primary/5 px-4 py-3">
        <span className="font-kufam text-sm text-foreground">الدروس</span>
        <span className="text-xs text-muted-foreground">{contents.length}</span>
      </div>
      <ol>
        {contents.map((item, index) => {
          const Icon = CONTENT_TYPE_ICON[item.type];
          const active = item.id === activeContentId;
          const done = completed.has(item.id);
          const locked = isLocked(index);

          const row = (
            <>
              <span className="w-5 shrink-0 text-center font-kufam text-xs text-muted-foreground">
                {index + 1}
              </span>
              <Icon
                className={`size-4 shrink-0 ${active ? "text-primary" : "text-muted-foreground"}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.title}</span>
                {item.author && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {item.author}
                  </span>
                )}
                {formatLessonDateRange(item) && (
                  <span className="block truncate text-xs text-muted-foreground">
                    الفترة: {formatLessonDateRange(item)}
                  </span>
                )}
                {formatLessonDuration(item) && (
                  <span className="block truncate text-xs text-muted-foreground">
                    المدة: {formatLessonDuration(item)}
                  </span>
                )}
              </span>
              {locked ? (
                <Lock className="size-4 shrink-0 text-muted-foreground/70" />
              ) : (
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    done
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border"
                  }`}
                >
                  {done && <Check className="size-3" />}
                </span>
              )}
            </>
          );

          return (
            <li
              key={item.id}
              className="border-b border-border/50 last:border-b-0"
            >
              {locked ? (
                <div
                  title="أكمل الدرس السابق أولاً"
                  className="flex cursor-not-allowed items-center gap-3 px-3 py-3 text-sm text-foreground/40"
                >
                  {row}
                </div>
              ) : (
                <Link
                  href={lessonLearningPath(course.id, classId, item.id)}
                  className={`flex items-center gap-3 px-3 py-3 text-sm transition-colors ${
                    active
                      ? "bg-primary/8 text-foreground"
                      : "text-foreground/80 hover:bg-primary/4"
                  }`}
                >
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );

  const tasksPanel = tasks.length > 0 && (
    <nav
      aria-label="مهام الدفعة"
      className="overflow-hidden rounded-2xl border border-border/70 bg-background/70 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)]"
    >
      <div className="flex items-center justify-between border-b border-border/60 bg-primary/5 px-4 py-3">
        <span className="font-kufam text-sm text-foreground">المهام</span>
        <span className="text-xs text-muted-foreground">{tasks.length}</span>
      </div>
      <ol>
        {tasks.map((task, index) => {
          const lessonIndex =
            task.lesson_id == null
              ? -1
              : contents.findIndex((item) => item.id === task.lesson_id);
          const locked = lessonIndex >= 0 && isLocked(lessonIndex);
          const time = formatTaskTime(task.due_time);
          const row = (
            <>
              <span className="w-5 shrink-0 text-center font-kufam text-xs text-muted-foreground">
                {index + 1}
              </span>
              <ClipboardList
                className={`size-4 shrink-0 ${
                  locked ? "text-muted-foreground" : "text-primary"
                }`}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  <span className="truncate font-medium">{task.title}</span>
                  {task.attachment_url && (
                    <Paperclip
                      className="size-3.5 shrink-0 text-muted-foreground"
                      role="img"
                          aria-label="فيها مرفق"
                    />
                  )}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {describeRecurrence(task)}
                  {time ? ` · ${time}` : ""}
                </span>
              </span>
              {locked ? (
                <Lock className="size-4 shrink-0 text-muted-foreground/70" />
              ) : (
                <span className="size-5 shrink-0 rounded-full border border-border" />
              )}
            </>
          );
          return (
            <li
              key={task.id}
              className="border-b border-border/50 last:border-b-0"
            >
              {locked ? (
                <div
                  title="أكمل الدرس المرتبط أولاً"
                  className="flex cursor-not-allowed items-center gap-3 px-3 py-3 text-sm text-foreground/40"
                >
                  {row}
                </div>
              ) : (
                <Link
                  href="/portal/tasks"
                  className="flex items-center gap-3 px-3 py-3 text-sm text-foreground/80 transition-colors hover:bg-primary/4"
                >
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <Link
        href="/portal/tasks"
        className="flex items-center justify-center gap-1 border-t border-border/60 px-4 py-2.5 text-xs font-medium text-gold-800 transition-colors hover:bg-primary/5"
      >
        فتح مهامي
        <ChevronLeft className="size-3.5" />
      </Link>
    </nav>
  );

  const ratingPanel = (
    <div className="rounded-2xl border border-border/70 bg-background/70 p-4">
      <p className="mb-2 font-kufam text-sm text-foreground">
        {myRating !== null ? "تقييمك للدورة" : "قيّم الدورة"}
      </p>
      <RatingInput value={myRating} disabled={pending} onRate={onRate} />
      {myRating !== null && (
        <p className="mt-2 text-xs text-muted-foreground">
          شكراً لك، لا يمكن تعديل التقييم بعد إرساله.
        </p>
      )}
    </div>
  );

  const progressPct = Math.min(
    100,
    Math.max(0, enrollment.progress_percentage || 0),
  );
  const leaderboardHref = classLeaderboardPath(course.id, classId);

  const fullHeader = (
    <header className="rounded-3xl border border-border/70 bg-linear-to-b from-primary/8 to-transparent p-5 md:p-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
        <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl border border-border/70 bg-muted sm:w-48 lg:w-64">
          {course.thumbnail_url ? (
            <Image
              src={course.thumbnail_url}
              alt={course.title}
              fill
              sizes="(min-width: 1024px) 256px, (min-width: 640px) 192px, 100vw"
              className="object-cover"
              priority
            />
          ) : (
            <div className="flex size-full items-center justify-center bg-linear-to-b from-primary/5 to-primary/2 text-primary/35">
              <Rosette className="size-12" />
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <ProgressRing value={enrollment.progress_percentage} size={64} />
            <div className="min-w-0 flex-1">
              <p className="font-kufam text-xs text-primary/80">
                <Link
                  href="/portal/learning"
                  className="transition hover:underline"
                >
                  تعلّمي
                </Link>
              </p>
              <h1 className="font-kufam text-xl font-semibold text-foreground md:text-2xl">
                {course.title}
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                {completed.size} من {contents.length} مكتمل
              </p>
            </div>
          </div>

          {headerAction}

          {allowUnenroll && (
            <div className="relative flex shrink-0 justify-end">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="خيارات الدورة"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <MoreHorizontal className="size-4" />
              </Button>
              {menuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="إغلاق القائمة"
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute end-0 top-11 z-20 w-52 overflow-hidden rounded-xl border border-border bg-background py-1 shadow-lg">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmUnenroll(true);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-sm text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                    >
                      <Trash2 className="size-4" />
                      إلغاء الالتحاق بالدورة
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );

  const compactHeader = (
    <header className="rounded-2xl border border-border/70 bg-background/90 px-3 py-3 shadow-[0_4px_24px_-18px_color-mix(in_oklch,var(--foreground)_12%,transparent)] sm:px-4">
      <div className="flex items-center gap-2.5 sm:gap-3">
        <Link
          href={classLearningPath(course.id, classId)}
          aria-label="العودة للتعلّم"
          className={buttonVariants({ variant: "outline", size: "icon" })}
        >
          <ArrowRight className="size-4" />
        </Link>

        <div className="relative size-11 shrink-0 overflow-hidden rounded-xl border border-border/70 bg-muted sm:size-12">
          {course.thumbnail_url ? (
            <Image
              src={course.thumbnail_url}
              alt=""
              fill
              sizes="48px"
              className="object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-primary/35">
              <Rosette className="size-5" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="truncate font-kufam text-base font-semibold text-foreground sm:text-lg">
            {course.title}
          </h1>
          <div className="mt-1.5 flex items-center gap-2.5">
            <span className="shrink-0 text-xs text-muted-foreground">
              {completed.size}/{contents.length} دروس
            </span>
            <div
              className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="تقدّم الدورة"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <Link
          href={leaderboardHref}
          aria-label="لوحة الصدارة"
          className={cn(
            buttonVariants({ variant: "outline", size: "icon" }),
            "shrink-0",
          )}
        >
          <Trophy className="size-4" />
        </Link>
      </div>
    </header>
  );

  return (
    <div className="flex w-full flex-col gap-6 pb-12">
      {headerVariant === "compact" ? compactHeader : fullHeader}

      <div className="flex flex-col gap-6 lg:flex-row lg:gap-7">
        <div className="min-w-0 flex-1 space-y-5">
          <div className="rounded-3xl border border-border/70 bg-background/70 p-4 shadow-[0_4px_28px_-20px_color-mix(in_oklch,var(--foreground)_15%,transparent)] sm:p-6 md:p-7">
            {children}
          </div>

          {contents.length > 0 && showNavArrows && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <NavArrow
                  href={
                    previous
                      ? lessonLearningPath(course.id, classId, previous.id)
                      : null
                  }
                  label="الدرس السابق"
                  icon={ChevronRight}
                />
                <NavArrow
                  href={
                    next && nextUnlocked
                      ? lessonLearningPath(course.id, classId, next.id)
                      : null
                  }
                  label="الدرس التالي"
                  icon={ChevronLeft}
                />
                {activeContent && (
                  <span className="hidden max-w-56 truncate text-sm text-muted-foreground sm:block">
                    {activeContent.title}
                  </span>
                )}
              </div>

              {activeContent && activeContent.type !== "exam" && (
                <Button
                  onClick={onComplete}
                  disabled={pending || completed.has(activeContent.id)}
                  variant={
                    completed.has(activeContent.id) ? "outline" : "default"
                  }
                  className="gap-2"
                >
                  {completed.has(activeContent.id) ? (
                    <>
                      <Check className="size-4" />
                      تم إكمال هذا الدرس
                    </>
                  ) : pending ? (
                    "جاري الحفظ…"
                  ) : (
                    "تعليم كمكتمل"
                  )}
                </Button>
              )}
            </div>
          )}

          {contents.length > 0 && lessonPanel}
          {tasksPanel && <div className="lg:hidden">{tasksPanel}</div>}
          {showMiniLeaderboard && (
            <div className="lg:hidden">
              <ClassLeaderboard
                entries={leaderboard}
                currentMemberId={currentMemberId}
                courseId={course.id}
                classId={classId}
                compact
              />
            </div>
          )}
          <div className="lg:hidden">{ratingPanel}</div>
        </div>

        <aside className="hidden w-full shrink-0 space-y-4 lg:block lg:w-80">
          {tasksPanel}
          {showMiniLeaderboard && (
            <ClassLeaderboard
              entries={leaderboard}
              currentMemberId={currentMemberId}
              courseId={course.id}
              classId={classId}
              compact
            />
          )}
          {ratingPanel}
        </aside>
      </div>

      <ConfirmDeleteModal
        open={confirmUnenroll}
        title="إلغاء الالتحاق بالدورة"
        description={`هل تريد إلغاء التحاقك بدورة «${course.title}»؟ سيتم فقدان تقدمك المحفوظ.`}
        confirmLabel="إلغاء الالتحاق"
        cancelLabel="تراجع"
        pending={pending}
        onCancel={() => setConfirmUnenroll(false)}
        onConfirm={onUnenroll}
      />
    </div>
  );
}

function NavArrow({
  href,
  label,
  icon: Icon,
}: {
  href: string | null;
  label: string;
  icon: React.ElementType;
}) {
  const className = buttonVariants({ variant: "outline", size: "icon" });

  if (!href) {
    return (
      <span
        aria-hidden
        className={`${className} pointer-events-none opacity-40`}
      >
        <Icon className="size-4" />
      </span>
    );
  }

  return (
    <Link href={href} aria-label={label} className={className}>
      <Icon className="size-4" />
    </Link>
  );
}
