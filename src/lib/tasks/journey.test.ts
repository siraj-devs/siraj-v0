import { describe, expect, it } from "bun:test";
import { buildTaskSteps } from "./journey";
import { taskProgressByStudent } from "./progress";
import { occurrenceKey, type ClassTask } from "./types";

const base: ClassTask = {
  id: "daily",
  class_id: 1,
  lesson_id: 7,
  title: "ورد يومي",
  description: null,
  recurrence: "weekly",
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  due_date: null,
  start_date: "2026-12-01",
  end_date: null,
  due_time: null,
  attachment_url: null,
  attachment_name: null,
  is_active: true,
  position: 0,
};
const once = (id: string, due_date: string): ClassTask => ({
  ...base,
  id,
  lesson_id: null,
  recurrence: "once",
  weekdays: null,
  start_date: null,
  due_date,
});

const from = "2026-12-01";
const today = "2026-12-04";
const keys = (id: string, ...days: string[]) =>
  days.map((day) => occurrenceKey(id, `2026-12-${day}`));
const step = (task: ClassTask, done: string[]) =>
  buildTaskSteps([task], new Set(done), from, today)[0]!;

describe("buildTaskSteps", () => {
  it("is completed when everything due so far is done", () => {
    const result = step(base, keys("daily", "01", "02", "03", "04"));
    expect(result).toMatchObject({ state: "completed", done: 4, due: 4 });
    expect(result.lessonId).toBe(7);
  });

  it("stays open while what is missing can still be done", () => {
    expect(step(base, keys("daily", "01", "02")).state).toBe("open");
    expect(step(once("a", today), []).state).toBe("open");
  });

  it("is missed once an occurrence can no longer be done", () => {
    expect(step(base, keys("daily", "02", "03", "04"))).toMatchObject({
      state: "missed",
      done: 3,
      due: 4,
    });
    expect(step(once("a", "2026-12-02"), []).state).toBe("missed");
  });

  it("is upcoming before anything is due, with the first date", () => {
    expect(step(once("a", "2026-12-20"), [])).toMatchObject({
      state: "upcoming",
      nextOn: "2026-12-20",
    });
    // The class has not started yet.
    expect(
      buildTaskSteps([base], new Set(), "2026-12-10", today)[0],
    ).toMatchObject({ state: "upcoming", nextOn: "2026-12-10" });
  });

  it("does not call a task missed when completions could not load", () => {
    expect(buildTaskSteps([base], null, from, today)[0]!.state).toBe("unknown");
  });

  it("adds up to the task progress", () => {
    const tasks = [base, once("a", "2026-12-02"), once("b", "2026-12-20")];
    const done = ["2026-12-01", "2026-12-03"];
    const progress = taskProgressByStudent(
      tasks,
      done.map((occurrence_date) => ({
        task_id: "daily",
        student_id: 1,
        occurrence_date,
      })),
      [1],
      from,
      today,
    ).get(1)!;
    const steps = buildTaskSteps(
      tasks,
      new Set(done.map((date) => occurrenceKey("daily", date))),
      from,
      today,
    );
    expect(steps.reduce((sum, item) => sum + item.done, 0)).toBe(progress.done);
    expect(steps.reduce((sum, item) => sum + item.due, 0)).toBe(progress.due);
  });
});
