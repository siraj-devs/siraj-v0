import { describe, expect, it } from "bun:test";
import { enrollmentStatus, lessonProgress } from "./course-types";

describe("lessonProgress", () => {
  it("is the share of the class's lessons that are done", () => {
    expect(lessonProgress(4, 6)).toBe(66.67);
    expect(lessonProgress(0, 6)).toBe(0);
    expect(lessonProgress(6, 6)).toBe(100);
  });

  it("is 0 for a class without lessons and never passes 100", () => {
    expect(lessonProgress(0, 0)).toBe(0);
    expect(lessonProgress(3, 0)).toBe(0);
    expect(lessonProgress(7, 6)).toBe(100);
  });
});

describe("enrollmentStatus", () => {
  it("follows the progress", () => {
    expect(enrollmentStatus("completed", 66.67)).toBe("active");
    expect(enrollmentStatus("active", 100)).toBe("completed");
  });

  it("keeps a dropped enrollment dropped", () => {
    expect(enrollmentStatus("dropped", 100)).toBe("dropped");
  });
});
