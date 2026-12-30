import { describe, expect, it } from "bun:test";
import { classPhases, describeLearningPeriod } from "./course-schedule";

const courseClass = {
  registration_opens_on: "2026-12-10",
  registration_closes_on: "2026-12-20",
  learning_starts_at: "2026-12-25",
  learning_ends_on: "2027-01-31" as string | null,
};

describe("classPhases", () => {
  it("follows the class from before registration to the end", () => {
    const at = (today: string) => classPhases(courseClass, today);
    expect(at("2026-12-09")).toEqual(["upcoming"]);
    expect(at("2026-12-10")).toEqual(["open"]);
    expect(at("2026-12-20")).toEqual(["open"]);
    expect(at("2026-12-21")).toEqual(["closed"]);
    expect(at("2026-12-25")).toEqual(["learning"]);
    expect(at("2027-01-31")).toEqual(["learning"]);
    expect(at("2027-02-01")).toEqual(["ended"]);
  });

  it("has both phases when learning starts before registration closes", () => {
    const early = { ...courseClass, learning_starts_at: "2026-12-12" };
    expect(classPhases(early, "2026-12-11")).toEqual(["open"]);
    expect(classPhases(early, "2026-12-15")).toEqual(["open", "learning"]);
    expect(classPhases(early, "2026-12-21")).toEqual(["learning"]);
  });

  it("never ends without an end date", () => {
    const open = { ...courseClass, learning_ends_on: null };
    expect(classPhases(open, "2030-01-01")).toEqual(["learning"]);
  });
});

describe("describeLearningPeriod", () => {
  it("shows the start alone when there is no end", () => {
    const { label, dates } = describeLearningPeriod({
      ...courseClass,
      learning_ends_on: null,
    });
    expect(label).toBe("بداية التعلم");
    expect(dates).not.toContain("–");
  });

  it("shows both dates otherwise", () => {
    const { label, dates } = describeLearningPeriod(courseClass);
    expect(label).toBe("فترة التعلم");
    expect(dates).toContain("–");
  });
});
