import { describe, expect, it } from "bun:test";
import {
  dueDatesBetween,
  progressPercent,
  taskProgressByStudent,
} from "./progress";

const daily = {
  id: "t1",
  recurrence: "weekly" as const,
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  due_date: null,
  start_date: "2026-12-01",
  end_date: null,
  is_active: true,
};

const once = {
  id: "t2",
  recurrence: "once" as const,
  weekdays: null,
  due_date: "2026-12-03",
  start_date: null,
  end_date: null,
  is_active: true,
};

describe("dueDatesBetween", () => {
  it("lists due dates inside the range only", () => {
    expect(dueDatesBetween(daily, "2026-11-29", "2026-12-03")).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    expect(dueDatesBetween(once, "2026-12-04", "2026-12-10")).toEqual([]);
  });

  it("returns nothing for an inverted range", () => {
    expect(dueDatesBetween(daily, "2026-12-05", "2026-12-01")).toEqual([]);
  });
});

describe("taskProgressByStudent", () => {
  it("counts due occurrences and ignores off-schedule completions", () => {
    const progress = taskProgressByStudent(
      [daily, once],
      [
        { task_id: "t1", student_id: 7, occurrence_date: "2026-12-01" },
        { task_id: "t2", student_id: 7, occurrence_date: "2026-12-03" },
        // Not due: once-task on another day, and a date before the range.
        { task_id: "t2", student_id: 7, occurrence_date: "2026-12-02" },
        { task_id: "t1", student_id: 8, occurrence_date: "2026-11-30" },
      ],
      [7, 8, 9],
      "2026-12-01",
      "2026-12-03",
    );
    expect(progress.get(7)).toEqual({ done: 2, due: 4 });
    expect(progress.get(8)).toEqual({ done: 0, due: 4 });
    expect(progress.get(9)).toEqual({ done: 0, due: 4 });
  });
});

describe("progressPercent", () => {
  it("is 0 when nothing is due and caps at 100", () => {
    expect(progressPercent({ done: 0, due: 0 })).toBe(0);
    expect(progressPercent({ done: 1, due: 3 })).toBe(33);
    expect(progressPercent({ done: 5, due: 4 })).toBe(100);
  });
});
