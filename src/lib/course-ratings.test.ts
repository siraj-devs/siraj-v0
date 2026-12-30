import { describe, expect, it } from "bun:test";
import { summarizeRatings } from "./course-ratings";

describe("summarizeRatings", () => {
  it("averages to one decimal and counts each number of stars", () => {
    expect(summarizeRatings([5, 5, 4].map((rating) => ({ rating })))).toEqual({
      count: 3,
      average: 4.7,
      byStars: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 },
    });
  });

  it("is empty without ratings, and ignores values off the scale", () => {
    expect(summarizeRatings([])).toMatchObject({ count: 0, average: 0 });
    expect(summarizeRatings([{ rating: 0 }, { rating: 3 }])).toMatchObject({
      count: 1,
      average: 3,
    });
  });
});
