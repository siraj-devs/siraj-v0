import { describe, expect, it } from "bun:test";
import { formatSessionDueDate } from "./session-date";

describe("formatSessionDueDate", () => {
  it("uses the Umm al-Qura calendar, like the dashboard calendar", () => {
    expect(formatSessionDueDate("2026-12-06")).toBe(
      "26 جمادى الآخرة | 6 ديسمبر",
    );
  });

  it("reads an instant as a day in Morocco", () => {
    expect(formatSessionDueDate("2026-12-05T23:30:00Z")).toBe(
      formatSessionDueDate("2026-12-06"),
    );
  });

  it("returns nothing for an invalid date", () => {
    expect(formatSessionDueDate("soon")).toBe("");
  });
});
