import { hasLessonStarted, isLessonLocked } from "@/lib/course-schedule";
import type { CourseContentType } from "@/lib/course-types";

export type JourneyState = "completed" | "pending_review" | "open" | "locked";

export type JourneyStep = {
  contentId: number;
  title: string;
  type: CourseContentType;
  state: JourneyState;
  /** When the lesson was completed or the exam submitted. */
  at: string | null;
  /** Locked by date: the day it opens. Null when locked by order. */
  opensOn: string | null;
  /** Published exam result, as a percentage. */
  examScore: number | null;
};

export type ContentCompletionRow = {
  content_id: number;
  completed: boolean;
  completed_at: string | null;
  exam_score: number | null;
  exam_graded_at: string | null;
};

/**
 * One learner's path through the class lessons, in order. Mirrors the portal
 * rules: a lesson opens on its start date and once the previous one is done.
 */
export function buildLessonJourney(
  contents: readonly {
    id: number;
    title: string;
    type: CourseContentType;
    start_date: string | null;
  }[],
  rows: readonly ContentCompletionRow[],
  today: string,
): JourneyStep[] {
  const byContent = new Map(rows.map((row) => [row.content_id, row]));
  const completedIds = new Set(
    rows.filter((row) => row.completed).map((row) => row.content_id),
  );

  return contents.map((content, index) => {
    const row = byContent.get(content.id) ?? null;
    const base = {
      contentId: content.id,
      title: content.title,
      type: content.type,
      at: row?.completed_at ?? null,
      opensOn: null,
      examScore:
        content.type === "exam" && row?.exam_graded_at && row.exam_score != null
          ? Math.round(row.exam_score)
          : null,
    };
    if (completedIds.has(content.id)) return { ...base, state: "completed" };
    if (content.type === "exam" && row && !row.exam_graded_at) {
      return { ...base, state: "pending_review" };
    }
    if (isLessonLocked(contents, index, completedIds, today)) {
      const byDate = !hasLessonStarted(content, today);
      return {
        ...base,
        at: null,
        state: "locked",
        opensOn: byDate ? (content.start_date?.slice(0, 10) ?? null) : null,
      };
    }
    return { ...base, at: null, state: "open" };
  });
}
