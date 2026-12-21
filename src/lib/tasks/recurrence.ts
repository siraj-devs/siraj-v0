import { normalizeTaskAttachment } from "@/lib/tasks/attachments";
import {
  addCalendarDays,
  formatArabicDayMonth,
  parseDateOnly,
  weekdayIndex,
} from "@/lib/tasks/dates";
import type {
  ClassTaskWrite,
  TaskRecurrence,
  TaskSchedule,
} from "@/lib/tasks/types";

/**
 * Students may complete today's occurrence and the previous this-many local days.
 * The completion trigger in `20261221090000_task_completion_yesterday_only.sql`
 * hard-codes the same value.
 */
export const LATE_COMPLETION_DAYS = 1;

/** 0 = Saturday … 6 = Friday. Shared by the UI and the due-date checks. */
export const WEEKDAYS = [
  { value: 0, label: "السبت", short: "سبت" },
  { value: 1, label: "الأحد", short: "أحد" },
  { value: 2, label: "الإثنين", short: "إثنين" },
  { value: 3, label: "الثلاثاء", short: "ثلاثاء" },
  { value: 4, label: "الأربعاء", short: "أربعاء" },
  { value: 5, label: "الخميس", short: "خميس" },
  { value: 6, label: "الجمعة", short: "جمعة" },
] as const;

export type NormalizedRecurrence = {
  recurrence: TaskRecurrence;
  weekdays: number[] | null;
  /** Weekly on all seven days. Stored as weekly; labeled as daily. */
  isDaily: boolean;
};

export function normalizeRecurrence(input: {
  recurrence: TaskRecurrence;
  weekdays?: readonly number[] | null;
}): NormalizedRecurrence {
  if (input.recurrence !== "weekly") {
    return { recurrence: "once", weekdays: null, isDaily: false };
  }
  const weekdays = [
    ...new Set(
      (input.weekdays ?? []).filter(
        (day) => Number.isInteger(day) && day >= 0 && day <= 6,
      ),
    ),
  ].sort((a, b) => a - b);
  return {
    recurrence: "weekly",
    weekdays,
    isDaily: weekdays.length === 7,
  };
}

export function isTaskDueOn(task: TaskSchedule, date: string): boolean {
  if (!task.is_active) return false;
  const day = parseDateOnly(date);
  if (!day) return false;

  if (task.recurrence === "once") {
    const due = parseDateOnly(task.due_date);
    return due != null && due === day;
  }

  const normalized = normalizeRecurrence(task);
  if (!normalized.weekdays || normalized.weekdays.length === 0) return false;
  const start = parseDateOnly(task.start_date);
  if (!start || day < start) return false;
  const end = parseDateOnly(task.end_date);
  if (end && day > end) return false;
  const weekday = weekdayIndex(day);
  if (weekday == null) return false;
  return normalized.weekdays.includes(weekday);
}

export function getNextOccurrences(
  task: TaskSchedule,
  fromDate: string,
  count: number,
): string[] {
  if (count <= 0 || !task.is_active) return [];
  const from = parseDateOnly(fromDate);
  if (!from) return [];

  if (task.recurrence === "once") {
    const due = parseDateOnly(task.due_date);
    if (!due || due < from || !isTaskDueOn(task, due)) return [];
    return [due];
  }

  const start = parseDateOnly(task.start_date);
  if (!start) return [];
  const end = parseDateOnly(task.end_date);
  let cursor = from > start ? from : start;
  const dates: string[] = [];
  for (let step = 0; step < 370 && dates.length < count; step += 1) {
    if (end && cursor > end) break;
    if (isTaskDueOn(task, cursor)) dates.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }
  return dates;
}

export function getDueTasksForDate<T extends TaskSchedule>(
  tasks: readonly T[],
  date: string,
): T[] {
  return tasks.filter((task) => isTaskDueOn(task, date));
}

export function describeRecurrence(
  task: Pick<TaskSchedule, "recurrence" | "weekdays" | "due_date">,
): string {
  if (task.recurrence !== "weekly") {
    const due = parseDateOnly(task.due_date);
    return due ? `مرة واحدة · ${formatArabicDayMonth(due)}` : "مرة واحدة";
  }
  const normalized = normalizeRecurrence(task);
  if (normalized.isDaily) return "يوميًا";
  if (!normalized.weekdays || normalized.weekdays.length === 0) return "متكررة";
  const names = normalized.weekdays.map((day) => WEEKDAYS[day].short);
  return `كل ${names.join(" و")}`;
}

export function recurrencePreview(
  task: TaskSchedule,
  fromDate: string,
  count = 4,
): string {
  const active = { ...task, is_active: true };
  const description = describeRecurrence(active);
  const upcoming = getNextOccurrences(active, fromDate, count).map(
    formatArabicDayMonth,
  );
  const head =
    active.recurrence === "weekly" ? `تتكرر ${description}` : description;
  if (upcoming.length === 0) return head;
  return `${head} · التواريخ القادمة: ${upcoming.join("، ")}`;
}

export function formatOccurrenceDate(isoDate: string): string {
  const parsed = parseDateOnly(isoDate);
  if (!parsed) return isoDate;
  const weekday = weekdayIndex(parsed);
  const label = weekday == null ? "" : `${WEEKDAYS[weekday].label} `;
  return `${label}${formatArabicDayMonth(parsed)}`;
}

/** Today and the previous LATE_COMPLETION_DAYS, inclusive. */
export function isActionableOccurrence(date: string, today: string): boolean {
  const day = parseDateOnly(date);
  const current = parseDateOnly(today);
  if (!day || !current) return false;
  if (day > current) return false;
  return day >= addCalendarDays(current, -LATE_COMPLETION_DAYS);
}

export function completionBlockReason(
  task: TaskSchedule,
  occurrenceDate: string,
  today: string,
  learningStartsAt: string | null = null,
): string | null {
  const day = parseDateOnly(occurrenceDate);
  const current = parseDateOnly(today);
  if (!day || !current) return "تاريخ غير صالح";
  if (day > current) return "لا يمكن إنجاز مهمة في تاريخ لاحق";
  if (!isActionableOccurrence(day, current)) {
    return "انتهت مهلة الإنجاز لهذه المهمة";
  }
  const start = parseDateOnly(learningStartsAt);
  if (start && day < start) return "يبدأ تتبع المهام من تاريخ انطلاق الدراسة";
  if (!task.is_active) return "هذه المهمة متوقفة";
  if (!isTaskDueOn(task, day)) return "هذه المهمة غير مطلوبة في هذا التاريخ";
  return null;
}

export type ClassTaskInput = {
  title: string;
  description: string;
  lessonId: number | null;
  recurrence: TaskRecurrence;
  weekdays: readonly number[];
  dueDate: string;
  startDate: string;
  endDate: string;
  dueTime: string;
  attachmentUrl?: string;
  attachmentName?: string;
  allowedLessonIds?: readonly number[];
};

export function validateClassTaskInput(
  input: ClassTaskInput,
): { ok: true; value: ClassTaskWrite } | { ok: false; error: string } {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "العنوان مطلوب" };
  if (input.recurrence !== "once" && input.recurrence !== "weekly") {
    return { ok: false, error: "نوع التكرار غير صالح" };
  }

  const description = input.description.trim();
  let lessonId: number | null = null;
  if (input.lessonId != null) {
    if (!Number.isInteger(input.lessonId) || input.lessonId <= 0) {
      return { ok: false, error: "الدرس غير صالح" };
    }
    if (
      input.allowedLessonIds &&
      !input.allowedLessonIds.includes(input.lessonId)
    ) {
      return { ok: false, error: "الدرس لا يتبع هذه الدفعة" };
    }
    lessonId = input.lessonId;
  }

  const dueTime = parseDueTime(input.dueTime);
  if (dueTime === "invalid") return { ok: false, error: "الوقت غير صالح" };

  const attachment = normalizeTaskAttachment(
    input.attachmentUrl,
    input.attachmentName,
  );
  if (!attachment.ok) return attachment;

  if (input.recurrence === "once") {
    const due = parseDateOnly(input.dueDate);
    if (!input.dueDate.trim()) {
      return { ok: false, error: "تاريخ الاستحقاق مطلوب" };
    }
    if (!due) return { ok: false, error: "تاريخ غير صالح" };
    return {
      ok: true,
      value: {
        title,
        description: description || null,
        lesson_id: lessonId,
        recurrence: "once",
        weekdays: null,
        due_date: due,
        start_date: null,
        end_date: null,
        due_time: dueTime,
        ...attachment.value,
      },
    };
  }

  const normalized = normalizeRecurrence({
    recurrence: "weekly",
    weekdays: input.weekdays,
  });
  if (!normalized.weekdays || normalized.weekdays.length === 0) {
    return { ok: false, error: "اختر يوماً واحداً على الأقل" };
  }
  if (!input.startDate.trim()) {
    return { ok: false, error: "تاريخ البداية مطلوب" };
  }
  const start = parseDateOnly(input.startDate);
  if (!start) return { ok: false, error: "تاريخ غير صالح" };
  let end: string | null = null;
  if (input.endDate.trim()) {
    end = parseDateOnly(input.endDate);
    if (!end) return { ok: false, error: "تاريخ غير صالح" };
    if (end < start) {
      return { ok: false, error: "تاريخ النهاية يسبق تاريخ البداية" };
    }
  }

  return {
    ok: true,
    value: {
      title,
      description: description || null,
      lesson_id: lessonId,
      recurrence: "weekly",
      weekdays: normalized.weekdays,
      due_date: null,
      start_date: start,
      end_date: end,
      due_time: dueTime,
      ...attachment.value,
    },
  };
}

function parseDueTime(value: string): string | null | "invalid" {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (!match) return "invalid";
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return "invalid";
  return `${match[1]}:${match[2]}:00`;
}
