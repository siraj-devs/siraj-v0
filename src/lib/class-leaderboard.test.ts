import { describe, expect, it } from "bun:test";
import {
  buildClassLeaderboard,
  type CourseEnrollmentWithMember,
} from "./course-types";

function enrollment(
  id: number,
  name: string,
  progress: number,
): CourseEnrollmentWithMember {
  return {
    id,
    progress_percentage: progress,
    class_role: "participant",
    member: { id, name, avatar: null },
  } as CourseEnrollmentWithMember;
}

describe("buildClassLeaderboard", () => {
  it("leaves zero-point participants unranked when the class starts", () => {
    const board = buildClassLeaderboard(
      [enrollment(1, "أحمد علي", 0), enrollment(2, "سارة محمد", 0)],
      [],
      {},
      [],
    );
    expect(board.map((entry) => entry.rank)).toEqual([null, null]);
  });

  it("ranks scorers first and lists zero-point participants after them", () => {
    const board = buildClassLeaderboard(
      [
        enrollment(1, "أحمد علي", 0),
        enrollment(2, "سارة محمد", 40),
        enrollment(3, "يوسف حسن", 40),
        enrollment(4, "مريم خالد", 10),
      ],
      [],
      {},
      [],
    );
    expect(board.map((entry) => [entry.member.id, entry.rank])).toEqual([
      [2, 1],
      [3, 1],
      [4, 2],
      [1, null],
    ]);
  });
});
