"use client";

import { CONTENT_TYPE_ICON } from "@/components/courses/course-ui";
import { formatClassDate, formatInstant } from "@/lib/course-schedule";
import type { JourneyStep } from "@/lib/lesson-journey";
import type { TaskStep } from "@/lib/tasks/journey";
import { cn } from "@/lib/utils";
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleDot,
  CircleHelp,
  Hourglass,
  ListTodo,
  Lock,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

const STEP_STYLE: Record<
  JourneyStep["state"],
  { icon: LucideIcon; tile: string }
> = {
  completed: { icon: CheckCircle2, tile: "bg-emerald-50 text-emerald-700" },
  pending_review: { icon: Hourglass, tile: "bg-amber-50 text-amber-700" },
  open: { icon: CircleDot, tile: "bg-sky-50 text-sky-700" },
  locked: { icon: Lock, tile: "bg-muted text-muted-foreground" },
};

const STATE_LABEL: Record<JourneyStep["state"], string> = {
  completed: "مكتمل",
  pending_review: "بانتظار التصحيح",
  open: "مفتوح",
  locked: "مقفل",
};

/** The text beside a step's title: dates, exam result or what unlocks it. */
function stepNote(step: JourneyStep): string | null {
  const exam = step.type === "exam";
  const on = step.at ? formatInstant(step.at) : null;
  switch (step.state) {
    case "completed":
      if (exam) {
        const score =
          step.examScore != null ? `النتيجة ${step.examScore}%` : "صُحّح";
        return on ? `${score}، سُلّم ${on}` : score;
      }
      return on ? `أكمله ${on}` : null;
    case "pending_review":
      return on ? `بانتظار التصحيح، سُلّم ${on}` : "بانتظار التصحيح";
    case "open":
      return exam ? "التقويم متاح ولم يُسلّمه بعد" : "متاح ولم يكمله بعد";
    case "locked":
      return step.opensOn
        ? `يفتح ${formatClassDate(step.opensOn)}`
        : "يفتح بعد إكمال الدرس السابق";
  }
}

const TASK_STYLE: Record<
  TaskStep["state"],
  { icon: LucideIcon; tile: string; label: string }
> = {
  completed: {
    icon: CheckCircle2,
    tile: "bg-emerald-50 text-emerald-700",
    label: "منجزة",
  },
  open: {
    icon: CircleDot,
    tile: "bg-sky-50 text-sky-700",
    label: "مطلوبة الآن",
  },
  missed: {
    icon: CircleAlert,
    tile: "bg-amber-50 text-amber-700",
    label: "فات بعضها",
  },
  upcoming: {
    icon: CalendarClock,
    tile: "bg-muted text-muted-foreground",
    label: "لم يحن موعدها",
  },
  unknown: {
    icon: CircleHelp,
    tile: "bg-muted text-muted-foreground",
    label: "غير معروفة",
  },
};

/** The text beside a task's title: how much is done, or when it is due. */
function taskNote(task: TaskStep): string {
  if (task.state === "unknown") return "تعذر تحميل الإنجاز";
  if (task.state === "upcoming") {
    if (!task.nextOn) return "موعدها خارج فترة التعلم";
    const on = formatClassDate(task.nextOn);
    return task.recurring ? `${task.schedule}، تبدأ ${on}` : `موعدها ${on}`;
  }
  if (task.recurring) {
    return `${task.schedule}، أُنجزت ${task.done} من ${task.due}`;
  }
  const on = task.dueOn ? formatClassDate(task.dueOn) : "";
  if (task.state === "completed") return `أُنجزت، موعدها ${on}`;
  if (task.state === "missed") return `لم تُنجز، فات موعدها ${on}`;
  return `لم تُنجز بعد، موعدها ${on}`;
}

/** One row of the path: state tile, title and a note. */
function PathRow({
  icon: StateIcon,
  tile,
  stateLabel,
  marker,
  title,
  note,
  muted,
}: {
  icon: LucideIcon;
  tile: string;
  stateLabel: string;
  /** Number and type icon before the title. */
  marker: ReactNode;
  title: string;
  note: string | null;
  muted: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background px-3 py-2.5 sm:items-center">
      <span
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl sm:mt-0",
          tile,
        )}
      >
        <StateIcon className="size-4" aria-hidden />
        <span className="sr-only">{stateLabel}</span>
      </span>
      {/* Stacked on phones; title and note share a row from `sm`. */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p
          className={cn(
            "flex min-w-0 items-center gap-1.5 text-sm leading-6",
            muted ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {marker}
          <span className="min-w-0 break-words">{title}</span>
        </p>
        {note && (
          <p className="text-xs text-muted-foreground sm:max-w-[55%] sm:shrink-0 sm:text-end">
            {note}
          </p>
        )}
      </div>
    </div>
  );
}

function TaskRow({
  task,
  lessonNumber,
}: {
  task: TaskStep;
  /** Position of the lesson it belongs to; null for a class-wide task. */
  lessonNumber: number | null;
}) {
  const style = TASK_STYLE[task.state];
  const note = taskNote(task);
  return (
    <PathRow
      icon={style.icon}
      tile={style.tile}
      stateLabel={style.label}
      marker={
        <ListTodo className="size-3.5 shrink-0 text-primary" aria-hidden />
      }
      title={task.title}
      note={lessonNumber == null ? note : `الدرس ${lessonNumber} · ${note}`}
      muted={task.state === "upcoming" || task.state === "unknown"}
    />
  );
}

/** Title with its progress note under it, above one part of the path. */
function PathSection({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-kufam text-lg font-medium text-foreground">
          {title}
        </h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>
      </div>
      {children}
    </section>
  );
}

function lessonsNote(steps: JourneyStep[]): string {
  if (steps.length === 0) return "لا دروس في هذه الدفعة بعد.";
  const done = steps.filter((step) => step.state === "completed").length;
  const pending = steps.filter(
    (step) => step.state === "pending_review",
  ).length;
  return `أكمل ${done} من ${steps.length}${
    pending > 0 ? `، و${pending} بانتظار التصحيح` : ""
  }`;
}

function tasksNote(tasks: TaskStep[]): string {
  if (tasks.length === 0) return "لا مهام في هذه الدفعة بعد.";
  if (tasks.some((task) => task.state === "unknown")) {
    return "تعذر تحميل الإنجاز، حدّث الصفحة بعد قليل.";
  }
  const done = tasks.reduce((sum, task) => sum + task.done, 0);
  const due = tasks.reduce((sum, task) => sum + task.due, 0);
  return due === 0 ? "لا مهام مطلوبة حتى اليوم" : `أُنجز ${done} من ${due}`;
}

/**
 * One learner's path through the class: the lessons in order and, when `tasks`
 * is given, a second section with the class tasks.
 */
export function LessonJourney({
  steps,
  tasks,
}: {
  steps: JourneyStep[];
  tasks?: TaskStep[];
}) {
  const lessons = steps.length > 0 && (
    <ol className="space-y-2">
      {steps.map((step, index) => {
        const { icon, tile } = STEP_STYLE[step.state];
        const TypeIcon = CONTENT_TYPE_ICON[step.type];
        return (
          <li key={step.contentId}>
            <PathRow
              icon={icon}
              tile={tile}
              stateLabel={STATE_LABEL[step.state]}
              marker={
                <>
                  <span className="font-kufam text-xs text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <TypeIcon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden
                  />
                </>
              }
              title={step.title}
              note={stepNote(step)}
              muted={step.state === "locked"}
            />
          </li>
        );
      })}
    </ol>
  );

  if (!tasks) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">{lessonsNote(steps)}</p>
        {lessons}
      </div>
    );
  }

  const lessonNumbers = new Map(
    steps.map((step, index) => [step.contentId, index + 1]),
  );

  return (
    <div className="space-y-8">
      <PathSection title="الدروس" note={lessonsNote(steps)}>
        {lessons}
      </PathSection>
      <PathSection title="المهام" note={tasksNote(tasks)}>
        {tasks.length > 0 && (
          <ul className="space-y-2">
            {tasks.map((task) => (
              <li key={task.taskId}>
                <TaskRow
                  task={task}
                  lessonNumber={
                    task.lessonId == null
                      ? null
                      : (lessonNumbers.get(task.lessonId) ?? null)
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </PathSection>
    </div>
  );
}

/**
 * The path in a modal: bottom sheet on phones, centered card from `sm`.
 * Closes on Escape, the scrim or the close button, and gives focus back to
 * whatever opened it.
 */
export function LessonJourneyDialog({
  name,
  avatar,
  steps,
  tasks,
  onClose,
}: {
  name: string;
  /** Shown before the name in the header. */
  avatar?: ReactNode;
  steps: JourneyStep[];
  /** Makes it a learning path: lessons and tasks together. */
  tasks?: TaskStep[];
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    // <html> is the page's scroller here. Keeping its gutter stops the page
    // from shifting when the scrollbar is hidden.
    const root = document.documentElement;
    const previous = {
      overflow: root.style.overflow,
      gutter: root.style.scrollbarGutter,
    };
    root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      root.style.overflow = previous.overflow;
      root.style.scrollbarGutter = previous.gutter;
      opener?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl animate-[fade-up_0.25s_ease-out] flex-col overflow-hidden rounded-t-3xl border border-border bg-background shadow-2xl motion-reduce:animate-none sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border p-6 sm:px-8 sm:pt-8 sm:pb-5">
          <div className="flex min-w-0 items-center gap-3">
            {avatar}
            <div className="min-w-0">
              <h2
                id={titleId}
                className="font-kufam text-2xl font-semibold text-foreground"
              >
                {tasks ? "مسار التعلم" : "مسار الدروس"}
              </h2>
              <p className="mt-1 truncate text-sm text-muted-foreground">
                {name}
              </p>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label="إغلاق"
            title="إغلاق"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 sm:px-8 sm:py-5">
          <LessonJourney steps={steps} tasks={tasks} />
        </div>
      </div>
    </div>
  );
}
