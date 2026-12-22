"use client";

import { CONTENT_TYPE_ICON } from "@/components/courses/course-ui";
import { formatClassDate, formatInstant } from "@/lib/course-schedule";
import type { JourneyStep } from "@/lib/lesson-journey";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  CircleDot,
  Hourglass,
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

/** One learner's path through the class lessons, in order. */
export function LessonJourney({ steps }: { steps: JourneyStep[] }) {
  if (steps.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        لا دروس في هذه الدفعة بعد.
      </p>
    );
  }
  const done = steps.filter((step) => step.state === "completed").length;
  const pending = steps.filter(
    (step) => step.state === "pending_review",
  ).length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        أكمل {done} من {steps.length}
        {pending > 0 ? `، و${pending} بانتظار التصحيح` : ""}
      </p>
      <ol className="space-y-2">
        {steps.map((step, index) => {
          const { icon: StateIcon, tile } = STEP_STYLE[step.state];
          const TypeIcon = CONTENT_TYPE_ICON[step.type];
          const note = stepNote(step);
          return (
            <li
              key={step.contentId}
              className="flex items-start gap-3 rounded-2xl border border-border/70 bg-background px-3 py-2.5 sm:items-center"
            >
              <span
                className={cn(
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl sm:mt-0",
                  tile,
                )}
              >
                <StateIcon className="size-4" aria-hidden />
                <span className="sr-only">{STATE_LABEL[step.state]}</span>
              </span>
              {/* Stacked on phones; title and note share a row from `sm`. */}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <p
                  className={cn(
                    "flex min-w-0 items-center gap-1.5 text-sm leading-6",
                    step.state === "locked"
                      ? "text-muted-foreground"
                      : "text-foreground",
                  )}
                >
                  <span className="font-kufam text-xs text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <TypeIcon
                    className="size-3.5 shrink-0 text-primary"
                    aria-hidden
                  />
                  <span className="min-w-0 break-words">{step.title}</span>
                </p>
                {note && (
                  <p className="text-xs text-muted-foreground sm:shrink-0 sm:text-end">
                    {note}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * The lesson path in a modal: bottom sheet on phones, centered card from `sm`.
 * Closes on Escape, the scrim or the close button, and gives focus back to
 * whatever opened it.
 */
export function LessonJourneyDialog({
  name,
  avatar,
  steps,
  onClose,
}: {
  name: string;
  /** Shown before the name in the header. */
  avatar?: ReactNode;
  steps: JourneyStep[];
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
                مسار الدروس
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
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 sm:px-8 sm:py-5">
          <LessonJourney steps={steps} />
        </div>
      </div>
    </div>
  );
}
