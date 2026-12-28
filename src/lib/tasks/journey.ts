import { addCalendarDays } from "@/lib/tasks/dates";
import { dueDatesBetween } from "@/lib/tasks/progress";
import {
  describeRecurrence,
  getNextOccurrences,
  isActionableOccurrence,
} from "@/lib/tasks/recurrence";
import { occurrenceKey, type ClassTask } from "@/lib/tasks/types";

export type TaskStepState =
  /** Every occurrence due so far is done. */
  | "completed"
  /** Something is still due, and can still be done. */
  | "open"
  /** At least one occurrence passed without being done. */
  | "missed"
  /** Nothing has been due yet. */
  | "upcoming"
  /** Completions could not be loaded. */
  | "unknown";

export type TaskStep = {
  taskId: string;
  /** The lesson it belongs to; null for a task of the whole class. */
  lessonId: number | null;
  title: string;
  recurring: boolean;
  /** When it repeats, e.g. "يوميًا". */
  schedule: string;
  state: TaskStepState;
  /** Occurrences done and due so far, as in the task progress. */
  done: number;
  due: number;
  /** Due date of a one-time task. */
  dueOn: string | null;
  /** First occurrence still to come, when nothing has been due yet. */
  nextOn: string | null;
};

/**
 * One learner's class tasks with their state, from the learning start up to
 * today. Uses the same due dates as `taskProgressByStudent`, so the steps add
 * up to the task progress shown beside them.
 */
export function buildTaskSteps(
  tasks: readonly ClassTask[],
  /** `occurrenceKey`s the learner completed; null when they could not load. */
  completedKeys: ReadonlySet<string> | null,
  from: string,
  today: string,
): TaskStep[] {
  return tasks.map((task) => {
    const dueDates = dueDatesBetween(task, from, today);
    const missing = dueDates.filter(
      (date) => !completedKeys?.has(occurrenceKey(task.id, date)),
    );

    let state: TaskStepState;
    if (dueDates.length === 0) state = "upcoming";
    else if (completedKeys == null) state = "unknown";
    else if (missing.length === 0) state = "completed";
    else if (missing.every((date) => isActionableOccurrence(date, today))) {
      state = "open";
    } else state = "missed";

    const tomorrow = addCalendarDays(today, 1);
    return {
      taskId: task.id,
      lessonId: task.lesson_id,
      title: task.title,
      recurring: task.recurrence === "weekly",
      schedule: describeRecurrence(task),
      state,
      done: dueDates.length - missing.length,
      due: dueDates.length,
      dueOn: task.recurrence === "once" ? task.due_date : null,
      nextOn:
        state === "upcoming"
          ? (getNextOccurrences(task, from > tomorrow ? from : tomorrow, 1)[0] ??
            null)
          : null,
    };
  });
}
