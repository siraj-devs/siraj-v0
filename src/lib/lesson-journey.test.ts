import { describe, expect, it } from "bun:test";
import { buildLessonJourney } from "./lesson-journey";

const contents = [
  { id: 1, title: "أ", type: "reading" as const, start_date: null },
  { id: 2, title: "ب", type: "exam" as const, start_date: null },
  { id: 3, title: "ج", type: "watching" as const, start_date: null },
  { id: 4, title: "د", type: "watching" as const, start_date: "2026-12-30" },
];

const done = (content_id: number) => ({
  content_id,
  completed: true,
  completed_at: "2026-12-10T10:00:00Z",
  exam_score: null,
  exam_graded_at: null,
});

describe("buildLessonJourney", () => {
  it("marks the next lesson open and the rest locked by order", () => {
    const steps = buildLessonJourney(contents, [done(1)], "2026-12-21");
    expect(steps.map((step) => step.state)).toEqual([
      "completed",
      "open",
      "locked",
      "locked",
    ]);
    expect(steps[2]?.opensOn).toBeNull();
    expect(steps[3]?.opensOn).toBe("2026-12-30");
  });

  it("shows an ungraded exam as awaiting review, and keeps the next one locked", () => {
    const steps = buildLessonJourney(
      contents,
      [
        done(1),
        {
          content_id: 2,
          completed: false,
          completed_at: "2026-12-11T09:00:00Z",
          exam_score: 80,
          exam_graded_at: null,
        },
      ],
      "2026-12-21",
    );
    expect(steps[1]?.state).toBe("pending_review");
    expect(steps[1]?.examScore).toBeNull();
    expect(steps[2]?.state).toBe("locked");
  });

  it("shows the published exam score", () => {
    const steps = buildLessonJourney(
      contents,
      [
        done(1),
        {
          ...done(2),
          exam_score: 87.6,
          exam_graded_at: "2026-12-12T09:00:00Z",
        },
      ],
      "2026-12-21",
    );
    expect(steps[1]).toMatchObject({ state: "completed", examScore: 88 });
    expect(steps[2]?.state).toBe("open");
  });
});
