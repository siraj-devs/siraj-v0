import type {
  EnrollmentClassRole,
  EnrollmentStatus,
  EnrollmentWhatsappStatus,
} from "@/lib/course-types";
import { getCourseContents, getCourseEnrollments } from "@/lib/courses";
import {
  buildLessonJourney,
  type ContentCompletionRow,
  type JourneyStep,
} from "@/lib/lesson-journey";
import type { MemberGender } from "@/lib/profile-fields";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { casablancaDate, parseDateOnly } from "@/lib/tasks/dates";
import { buildTaskSteps, type TaskStep } from "@/lib/tasks/journey";
import { taskProgressByStudent, type TaskProgress } from "@/lib/tasks/progress";
import {
  getActiveClassTasks,
  getTaskCompletionsBetween,
} from "@/lib/tasks/queries";
import { occurrenceKey } from "@/lib/tasks/types";

export type SupervisedMember = {
  enrollmentId: number;
  memberId: number;
  name: string;
  phone: string | null;
  /** Profile photo from a linked account (42, Discord or Google). */
  avatar: string | null;
  classRole: EnrollmentClassRole;
  status: EnrollmentStatus;
  whatsappStatus: EnrollmentWhatsappStatus;
  /** Enrollment progress percentage (0–100), for the learning state. */
  progress: number;
  /** When they enrolled (ISO timestamp). */
  enrolledAt: string;
  lessons: TaskProgress;
  /** Every class lesson in order, with this member's state. */
  journey: JourneyStep[];
  tasks: TaskProgress;
  /** Every active class task, with this member's state. */
  taskSteps: TaskStep[];
};

export type ClassSupervisionBoard = {
  members: SupervisedMember[];
  lessonCount: number;
  taskCount: number;
  /** Task completions could not be loaded; task progress shows as unknown. */
  tasksUnavailable: boolean;
};

/**
 * Everyone in one class with their lesson and task progress, for the class
 * supervisor. Only members of the viewer's gender are listed, like the class
 * leaderboard. Dropped enrollments are included with their status.
 * Callers must check the viewer supervises this class.
 */
export async function getClassSupervisionBoard({
  courseId,
  classId,
  learningStartsAt,
  viewerGender,
}: {
  courseId: number;
  classId: number;
  learningStartsAt: string;
  viewerGender: MemberGender | null;
}): Promise<ClassSupervisionBoard> {
  const today = casablancaDate();
  const from = parseDateOnly(learningStartsAt) ?? today;

  const [enrollments, contents, tasks] = await Promise.all([
    getCourseEnrollments(courseId),
    getCourseContents(courseId, classId),
    getActiveClassTasks(classId),
  ]);

  const classEnrollments = enrollments.filter(
    (item) => item.class_id === classId && item.member.gender === viewerGender,
  );
  const memberIds = classEnrollments.map((item) => item.member.id);

  const [{ completions, unavailable }, contentRows] = await Promise.all([
    getTaskCompletionsBetween(
      tasks.map((task) => task.id),
      from,
      today,
    ),
    getContentCompletionRows(
      classEnrollments.map((item) => item.id),
      contents.map((item) => item.id),
    ),
  ]);
  const taskProgress = taskProgressByStudent(
    tasks,
    completions,
    memberIds,
    from,
    today,
  );
  const completedKeys = new Map<number, Set<string>>();
  for (const row of completions) {
    const keys = completedKeys.get(row.student_id) ?? new Set<string>();
    keys.add(occurrenceKey(row.task_id, row.occurrence_date));
    completedKeys.set(row.student_id, keys);
  }

  return {
    members: classEnrollments.map((item) => {
      const journey = buildLessonJourney(
        contents,
        contentRows.get(item.id) ?? [],
        today,
      );
      return {
        enrollmentId: item.id,
        memberId: item.member.id,
        name: item.member.name,
        phone: item.member.phone,
        avatar: item.member.avatar,
        classRole: item.class_role,
        status: item.status,
        whatsappStatus: item.whatsapp_status,
        progress: item.progress_percentage,
        enrolledAt: item.created_at,
        lessons: {
          done: journey.filter((step) => step.state === "completed").length,
          due: contents.length,
        },
        journey,
        tasks: taskProgress.get(item.member.id) ?? { done: 0, due: 0 },
        taskSteps: buildTaskSteps(
          tasks,
          unavailable
            ? null
            : (completedKeys.get(item.member.id) ?? new Set<string>()),
          from,
          today,
        ),
      };
    }),
    lessonCount: contents.length,
    taskCount: tasks.length,
    tasksUnavailable: unavailable,
  };
}

/** Lesson completion and exam rows for the given enrollments, by enrollment. */
async function getContentCompletionRows(
  enrollmentIds: number[],
  contentIds: number[],
): Promise<Map<number, ContentCompletionRow[]>> {
  const map = new Map<number, ContentCompletionRow[]>();
  if (enrollmentIds.length === 0 || contentIds.length === 0) return map;

  const supabase = await createClient();
  const { data, error } = await fetchAllRows((from, to) =>
    supabase
      .from("content_completions")
      .select(
        "enrollment_id, content_id, completed, completed_at, exam_score, exam_graded_at",
      )
      .in("enrollment_id", enrollmentIds)
      .in("content_id", contentIds)
      .order("id")
      .range(from, to),
  );

  if (error) {
    console.error("Error fetching class lesson completions:", error);
    return map;
  }

  for (const row of data) {
    const enrollmentId = row.enrollment_id as number;
    const list = map.get(enrollmentId) ?? [];
    list.push({
      content_id: row.content_id as number,
      completed: row.completed === true,
      completed_at: (row.completed_at as string | null) ?? null,
      exam_score: row.exam_score == null ? null : Number(row.exam_score),
      exam_graded_at: (row.exam_graded_at as string | null) ?? null,
    });
    map.set(enrollmentId, list);
  }
  return map;
}
