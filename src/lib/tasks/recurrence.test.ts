import { describe, expect, it } from "bun:test";
import { casablancaDate } from "./dates";
import {
  LATE_COMPLETION_DAYS,
  completionBlockReason,
  describeRecurrence,
  getDueTasksForDate,
  getNextOccurrences,
  isTaskDueOn,
  normalizeRecurrence,
} from "./recurrence";
import type { TaskSchedule } from "./types";

function weekly(
  weekdays: number[],
  extra: Partial<TaskSchedule> = {},
): TaskSchedule {
  return {
    recurrence: "weekly",
    weekdays,
    due_date: null,
    start_date: "2026-12-01",
    end_date: null,
    is_active: true,
    ...extra,
  };
}

function once(due: string, extra: Partial<TaskSchedule> = {}): TaskSchedule {
  return {
    recurrence: "once",
    weekdays: null,
    due_date: due,
    start_date: null,
    end_date: null,
    is_active: true,
    ...extra,
  };
}

describe("normalizeRecurrence", () => {
  it("dedupes and sorts weekdays", () => {
    expect(
      normalizeRecurrence({ recurrence: "weekly", weekdays: [3, 1, 1, 3] }),
    ).toEqual({ recurrence: "weekly", weekdays: [1, 3], isDaily: false });
  });

  it("treats all 7 days as daily and drops invalid days", () => {
    expect(
      normalizeRecurrence({
        recurrence: "weekly",
        weekdays: [6, 5, 4, 9, 3, 2, 1, 0, 0],
      }),
    ).toEqual({
      recurrence: "weekly",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      isDaily: true,
    });
  });

  it("clears weekdays for a one-time task", () => {
    expect(
      normalizeRecurrence({ recurrence: "once", weekdays: [1, 1] }),
    ).toEqual({ recurrence: "once", weekdays: null, isDaily: false });
  });
});

describe("isTaskDueOn", () => {
  it("matches a one-time task only on its due date", () => {
    const task = once("2026-12-12");
    expect(isTaskDueOn(task, "2026-12-12")).toBe(true);
    expect(isTaskDueOn(task, "2026-12-11")).toBe(false);
    expect(isTaskDueOn(task, "2026-12-13")).toBe(false);
    expect(describeRecurrence(task)).toBe("مرة واحدة · 12 ديسمبر");
  });

  it("matches a weekly task on a single weekday", () => {
    const task = weekly([1]);
    expect(isTaskDueOn(task, "2026-12-06")).toBe(true);
    expect(isTaskDueOn(task, "2026-12-07")).toBe(false);
    expect(describeRecurrence(task)).toBe("كل أحد");
  });

  it("matches several weekdays and labels them in Arabic", () => {
    const task = weekly([1, 4]);
    expect(isTaskDueOn(task, "2026-12-06")).toBe(true);
    expect(isTaskDueOn(task, "2026-12-09")).toBe(true);
    expect(isTaskDueOn(task, "2026-12-08")).toBe(false);
    expect(describeRecurrence(task)).toBe("كل أحد وأربعاء");
  });

  it("treats all 7 days as daily", () => {
    const task = weekly([0, 1, 2, 3, 4, 5, 6], { start_date: "2026-12-08" });
    expect(describeRecurrence(task)).toBe("يوميًا");
    expect(normalizeRecurrence(task).isDaily).toBe(true);
    expect(getNextOccurrences(task, "2026-12-08", 3)).toEqual([
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
  });

  it("is not due before start_date", () => {
    const task = weekly([1], { start_date: "2026-12-10" });
    expect(isTaskDueOn(task, "2026-12-06")).toBe(false);
    expect(getNextOccurrences(task, "2026-12-01", 1)).toEqual(["2026-12-13"]);
  });

  it("is not due after end_date", () => {
    const task = weekly([1], { end_date: "2026-12-06" });
    expect(isTaskDueOn(task, "2026-12-06")).toBe(true);
    expect(isTaskDueOn(task, "2026-12-13")).toBe(false);
    expect(getNextOccurrences(task, "2026-12-07", 3)).toEqual([]);
  });

  it("crosses the week boundary from Friday into Saturday", () => {
    const task = weekly([0], { start_date: "2026-12-01" });
    expect(isTaskDueOn(task, "2026-12-04")).toBe(false);
    expect(isTaskDueOn(task, "2026-12-05")).toBe(true);
    expect(getNextOccurrences(task, "2026-12-04", 2)).toEqual([
      "2026-12-05",
      "2026-12-12",
    ]);
  });

  it("ignores inactive tasks", () => {
    expect(isTaskDueOn(once("2026-12-12", { is_active: false }), "2026-12-12")).toBe(
      false,
    );
  });
});

describe("getDueTasksForDate", () => {
  it("returns only tasks due that day, in order", () => {
    const tasks = [once("2026-12-12"), weekly([6]), once("2026-12-11")];
    expect(getDueTasksForDate(tasks, "2026-12-11").map((task) => task.due_date)).toEqual([
      null,
      "2026-12-11",
    ]);
  });
});

describe("Casablanca local date", () => {
  it("rolls the civil date at Casablanca midnight, not UTC midnight", () => {
    const justAfterMidnight = new Date("2026-06-15T23:30:00Z");
    const justBeforeMidnight = new Date("2026-06-15T22:30:00Z");
    expect(casablancaDate(justAfterMidnight)).toBe("2026-06-16");
    expect(casablancaDate(justBeforeMidnight)).toBe("2026-06-15");

    const local = casablancaDate(justAfterMidnight);
    const task = once(local);
    expect(isTaskDueOn(task, local)).toBe(true);
    expect(isTaskDueOn(task, "2026-06-15")).toBe(false);
    expect(getDueTasksForDate([task], local)).toEqual([task]);
  });
});

describe("completion window", () => {
  it("allows today and yesterday only", () => {
    expect(LATE_COMPLETION_DAYS).toBe(1);
    const task = once("2026-12-08");
    expect(completionBlockReason(task, "2026-12-08", "2026-12-08")).toBeNull();
    expect(completionBlockReason(once("2026-12-07"), "2026-12-07", "2026-12-08")).toBeNull();
    expect(completionBlockReason(once("2026-12-06"), "2026-12-06", "2026-12-08")).toBe(
      "انتهت مهلة الإنجاز لهذه المهمة",
    );
    expect(completionBlockReason(once("2026-12-09"), "2026-12-09", "2026-12-08")).toBe(
      "لا يمكن إنجاز مهمة في تاريخ لاحق",
    );
    expect(completionBlockReason(weekly([2]), "2026-12-08", "2026-12-08")).toBe(
      "هذه المهمة غير مطلوبة في هذا التاريخ",
    );
  });

  it("refuses days before the class learning start", () => {
    expect(
      completionBlockReason(once("2026-12-07"), "2026-12-07", "2026-12-08", "2026-12-08"),
    ).toBe("يبدأ تتبع المهام من تاريخ انطلاق الدراسة");
    expect(
      completionBlockReason(once("2026-12-08"), "2026-12-08", "2026-12-08", "2026-12-08"),
    ).toBeNull();
  });
});
