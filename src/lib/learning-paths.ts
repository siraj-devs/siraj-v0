export function classLearningPath(courseId: number, classId: number) {
  return `/portal/learning/${courseId}/class/${classId}`;
}

export function lessonLearningPath(
  courseId: number,
  classId: number,
  contentId: number,
) {
  return `/portal/learning/${courseId}/${contentId}`;
}

export function classLeaderboardPath(courseId: number, classId: number) {
  return `/portal/learning/${courseId}/class/${classId}/leaderboard`;
}
