import { addCalendarDays, parseDateOnly } from "@/lib/tasks/dates";
import { isTaskDueOn } from "@/lib/tasks/recurrence";
import {
  occurrenceKey,
  type TaskCompletion,
  type TaskSchedule,
} from "@/lib/tasks/types";

export type TaskProgress = { done: number; due: number };

/** Longest range we walk day by day; a class never runs longer than this. */
const MAX_DAYS = 400;

/** Every date between `from` and `to` (inclusive) on which the task is due. */
export function dueDatesBetween(
  task: TaskSchedule,
  from: string,
  to: string,
): string[] {
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  if (!start || !end || start > end) return [];
  const dates: string[] = [];
  let cursor = start;
  for (let step = 0; step < MAX_DAYS && cursor <= end; step += 1) {
    if (isTaskDueOn(task, cursor)) dates.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }
  return dates;
}

/**
 * Due vs. completed task occurrences per student, from the class learning
 * start up to `today`. Completions on dates the task wasn't due are ignored.
 */
export function taskProgressByStudent<T extends TaskSchedule & { id: string }>(
  tasks: readonly T[],
  completions: readonly TaskCompletion[],
  studentIds: readonly number[],
  from: string,
  today: string,
): Map<number, TaskProgress> {
  const dueKeys = new Set<string>();
  for (const task of tasks) {
    for (const date of dueDatesBetween(task, from, today)) {
      dueKeys.add(occurrenceKey(task.id, date));
    }
  }

  const done = new Map<number, Set<string>>();
  for (const row of completions) {
    const key = occurrenceKey(row.task_id, row.occurrence_date);
    if (!dueKeys.has(key)) continue;
    const keys = done.get(row.student_id) ?? new Set<string>();
    keys.add(key);
    done.set(row.student_id, keys);
  }

  return new Map(
    studentIds.map((id) => [
      id,
      { done: done.get(id)?.size ?? 0, due: dueKeys.size },
    ]),
  );
}

/** Whole-number percentage; 0 when nothing is due yet. */
export function progressPercent({ done, due }: TaskProgress): number {
  if (due <= 0) return 0;
  return Math.round((Math.min(done, due) / due) * 100);
}
