import { describe, expect, test } from "bun:test";
import { learningState, sortParticipants } from "./participant-list";

describe("learningState", () => {
  test("dropped wins over any progress", () => {
    expect(learningState({ status: "dropped", progress: 100 })).toBe("dropped");
  });
  test("completed by status or by reaching 100%", () => {
    expect(learningState({ status: "completed", progress: 40 })).toBe(
      "completed",
    );
    expect(learningState({ status: "active", progress: 100 })).toBe(
      "completed",
    );
  });
  test("in progress above 0%, not started at 0%", () => {
    expect(learningState({ status: "active", progress: 1 })).toBe(
      "in_progress",
    );
    expect(learningState({ status: "active", progress: 0 })).toBe(
      "not_started",
    );
  });
});

describe("sortParticipants", () => {
  const people = [
    { name: "يوسف", progress: 50, enrolledAt: "2026-11-02T10:00:00Z" },
    { name: "أحمد", progress: 80, enrolledAt: "2026-11-03T10:00:00Z" },
    { name: "سارة", progress: 50, enrolledAt: "2026-11-01T10:00:00Z" },
  ];
  const names = (list: typeof people) => list.map((p) => p.name);
  const pick = (p: (typeof people)[number]) => p;

  test("by name, both directions", () => {
    expect(names(sortParticipants(people, "name", "asc", pick))).toEqual([
      "أحمد",
      "سارة",
      "يوسف",
    ]);
    expect(names(sortParticipants(people, "name", "desc", pick))).toEqual([
      "يوسف",
      "سارة",
      "أحمد",
    ]);
  });

  test("by progress, ties broken by name A→Z in either direction", () => {
    expect(names(sortParticipants(people, "progress", "desc", pick))).toEqual([
      "أحمد",
      "سارة",
      "يوسف",
    ]);
    expect(names(sortParticipants(people, "progress", "asc", pick))).toEqual([
      "سارة",
      "يوسف",
      "أحمد",
    ]);
  });

  test("by enrollment time", () => {
    expect(names(sortParticipants(people, "enrolled", "desc", pick))).toEqual([
      "أحمد",
      "يوسف",
      "سارة",
    ]);
  });

  test("does not mutate the input", () => {
    const copy = [...people];
    sortParticipants(people, "name", "asc", pick);
    expect(people).toEqual(copy);
  });
});
