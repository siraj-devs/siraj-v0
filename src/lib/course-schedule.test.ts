import { describe, expect, it } from "bun:test";
import { classPhase } from "./course-schedule";

const courseClass = {
  registration_opens_on: "2026-12-10",
  registration_closes_on: "2026-12-20",
  learning_starts_at: "2026-12-25",
};
const at = (today: string) => classPhase(courseClass, today);

describe("classPhase", () => {
  it("follows the class from before registration to learning", () => {
    expect(at("2026-12-09")).toBe("upcoming");
    expect(at("2026-12-10")).toBe("open");
    expect(at("2026-12-20")).toBe("open");
    expect(at("2026-12-21")).toBe("closed");
    expect(at("2026-12-25")).toBe("learning");
  });

  it("stays open while registration is, even once learning started", () => {
    expect(
      classPhase(
        { ...courseClass, learning_starts_at: "2026-12-12" },
        "2026-12-15",
      ),
    ).toBe("open");
  });
});
