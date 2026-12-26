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

/** Checks enrollment, then redirects to the class's WhatsApp group. */
export function classWhatsappGroupPath(courseId: number, classId: number) {
  return `/portal/learning/${courseId}/class/${classId}/whatsapp`;
}

/** Class members and their progress; supervisors only. */
export function classSupervisorPath(courseId: number, classId: number) {
  return `/portal/learning/${courseId}/class/${classId}/supervisor`;
}

/** Where the profile page shows phone verification. */
export const PHONE_VERIFICATION_ANCHOR = "phone-verification";

export function isClassWhatsappGroupPath(path: string): boolean {
  return /^\/portal\/learning\/\d+\/class\/\d+\/whatsapp$/.test(path);
}
