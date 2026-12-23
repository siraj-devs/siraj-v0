import type { EnrollmentStatus } from "@/lib/course-types";

/** Sorting and learning-state rules shared by the class participant lists. */

export const PARTICIPANT_SORT_KEYS = ["name", "progress", "enrolled"] as const;
export type ParticipantSortKey = (typeof PARTICIPANT_SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

/** Direction picked when switching to a sort key. */
export const DEFAULT_SORT_DIR: Record<ParticipantSortKey, SortDir> = {
  name: "asc",
  progress: "desc",
  enrolled: "desc",
};

export const LEARNING_STATES = [
  "not_started",
  "in_progress",
  "completed",
  "dropped",
] as const;
export type LearningState = (typeof LEARNING_STATES)[number];

/** Where a participant is in the course, from the enrollment's status and %. */
export function learningState({
  status,
  progress,
}: {
  status: EnrollmentStatus;
  /** Enrollment progress percentage (0–100). */
  progress: number;
}): LearningState {
  if (status === "dropped") return "dropped";
  if (status === "completed" || progress >= 100) return "completed";
  return progress > 0 ? "in_progress" : "not_started";
}

export type SortableParticipant = {
  name: string;
  /** Whatever "progress" means on the page, as a comparable number. */
  progress: number;
  /** ISO timestamp of the enrollment. */
  enrolledAt: string;
};

/** A sorted copy. Ties (and the name sort) use Arabic collation. */
export function sortParticipants<T>(
  items: readonly T[],
  key: ParticipantSortKey,
  dir: SortDir,
  pick: (item: T) => SortableParticipant,
): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...items].sort((left, right) => {
    const a = pick(left);
    const b = pick(right);
    const byName = a.name.localeCompare(b.name, "ar");
    let diff = 0;
    if (key === "progress") diff = a.progress - b.progress;
    else if (key === "enrolled") diff = a.enrolledAt.localeCompare(b.enrolledAt);
    else diff = byName;
    return sign * diff || byName;
  });
}
