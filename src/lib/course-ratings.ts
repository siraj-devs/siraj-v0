export type CourseRating = {
  memberId: number;
  /** 1–5. */
  rating: number;
  createdAt: string;
};

/** Best first, the order they are listed in. */
export const RATING_STARS = [5, 4, 3, 2, 1] as const;

export type RatingSummary = {
  count: number;
  /** One decimal; 0 when nobody rated. */
  average: number;
  /** How many gave each number of stars. */
  byStars: Record<number, number>;
};

export function summarizeRatings(
  ratings: readonly Pick<CourseRating, "rating">[],
): RatingSummary {
  const byStars: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let count = 0;
  for (const { rating } of ratings) {
    if (!(rating in byStars)) continue;
    byStars[rating] += 1;
    sum += rating;
    count += 1;
  }
  return {
    count,
    average: count === 0 ? 0 : Math.round((sum / count) * 10) / 10,
    byStars,
  };
}
