import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import {
  addCalendarDays,
  casablancaDate,
  parseDateOnly,
  weekdayIndex,
} from "@/lib/tasks/dates";
import { LATE_COMPLETION_DAYS } from "@/lib/tasks/recurrence";
import {
  occurrenceKey,
  type ClassTask,
  type CourseTaskBoard,
  type StudentClassRef,
  type StudentTaskBoard,
  type TaskCompletion,
  type TaskRecurrence,
} from "@/lib/tasks/types";

export type { CourseTaskBoard, StudentClassRef, StudentTaskBoard };

function mapTask(row: Record<string, unknown>): ClassTask {
  const recurrence: TaskRecurrence =
    row.recurrence === "weekly" ? "weekly" : "once";
  const weekdays = Array.isArray(row.weekdays)
    ? row.weekdays
        .map((day) => Number(day))
        .filter((day) => Number.isInteger(day))
    : null;
  return {
    id: String(row.id),
    class_id: Number(row.class_id),
    lesson_id: row.lesson_id == null ? null : Number(row.lesson_id),
    title: String(row.title ?? ""),
    description: (row.description as string | null) ?? null,
    recurrence,
    weekdays,
    due_date: parseDateOnly(
      typeof row.due_date === "string" ? row.due_date : null,
    ),
    start_date: parseDateOnly(
      typeof row.start_date === "string" ? row.start_date : null,
    ),
    end_date: parseDateOnly(
      typeof row.end_date === "string" ? row.end_date : null,
    ),
    due_time: row.due_time == null ? null : String(row.due_time),
    attachment_url: (row.attachment_url as string | null) ?? null,
    attachment_name: (row.attachment_name as string | null) ?? null,
    is_active: row.is_active !== false,
    position: Number(row.position) || 0,
  };
}

function mapCompletion(row: Record<string, unknown>): TaskCompletion {
  return {
    task_id: String(row.task_id),
    student_id: Number(row.student_id),
    occurrence_date:
      parseDateOnly(
        typeof row.occurrence_date === "string" ? row.occurrence_date : null,
      ) ?? String(row.occurrence_date ?? "").slice(0, 10),
  };
}

function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Active tasks for one class, in display order. Safe to show on the public course page. */
export async function getActiveClassTasks(
  classId: number | null,
): Promise<ClassTask[]> {
  if (classId == null) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_tasks")
    .select(
      "id, class_id, lesson_id, title, description, recurrence, weekdays, due_date, start_date, end_date, due_time, attachment_url, attachment_name, is_active, position",
    )
    .eq("class_id", classId)
    .eq("is_active", true)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching class tasks:", error);
    return [];
  }

  return (data ?? []).map((row) => mapTask(row as Record<string, unknown>));
}

export async function getCourseTaskBoard(
  courseId: number,
): Promise<CourseTaskBoard> {
  const today = casablancaDate();
  const empty: CourseTaskBoard = {
    today,
    tasks: [],
    recentCompletions: [],
    tasksWithCompletions: [],
    unavailable: false,
  };
  const supabase = await createClient();
  const { data: classes, error: classError } = await supabase
    .from("course_classes")
    .select("id")
    .eq("course_id", courseId);

  if (classError) {
    console.error("Error fetching classes for tasks:", classError);
    return { ...empty, unavailable: true };
  }

  const classIds = (classes ?? []).map((row) => Number(row.id));
  if (classIds.length === 0) return empty;

  const { data: taskRows, error: taskError } = await supabase
    .from("class_tasks")
    .select(
      "id, class_id, lesson_id, title, description, recurrence, weekdays, due_date, start_date, end_date, due_time, attachment_url, attachment_name, is_active, position",
    )
    .in("class_id", classIds)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (taskError) {
    console.error("Error fetching class tasks:", taskError);
    return { ...empty, unavailable: true };
  }

  const tasks = (taskRows ?? []).map((row) =>
    mapTask(row as Record<string, unknown>),
  );
  const taskIds = tasks.map((task) => task.id);
  if (taskIds.length === 0) return { ...empty, tasks };

  const from = addCalendarDays(today, -6);
  const [
    { data: recentRows, error: recentError },
    { data: anyRows, error: anyError },
  ] = await Promise.all([
    supabase
      .from("task_completions")
      .select("task_id, student_id, occurrence_date")
      .in("task_id", taskIds)
      .gte("occurrence_date", from)
      .lte("occurrence_date", today),
    supabase.from("task_completions").select("task_id").in("task_id", taskIds),
  ]);

  if (recentError || anyError) {
    console.error("Error fetching task completions:", recentError ?? anyError);
    return { ...empty, tasks, unavailable: true };
  }

  return {
    today,
    tasks,
    recentCompletions: (recentRows ?? []).map((row) =>
      mapCompletion(row as Record<string, unknown>),
    ),
    tasksWithCompletions: [
      ...new Set((anyRows ?? []).map((row) => String(row.task_id))),
    ],
    unavailable: false,
  };
}

function weekStartOf(date: string) {
  return addCalendarDays(date, -(weekdayIndex(date) ?? 0));
}

export async function getStudentTaskBoard(
  memberId: number,
  requestedDate: string | null = null,
): Promise<StudentTaskBoard> {
  const today = casablancaDate();
  const empty: StudentTaskBoard = {
    today,
    selected: today,
    minDate: today,
    classes: [],
    tasks: [],
    completedKeys: [],
    unavailable: false,
  };
  const supabase = await createClient();
  const { data: enrollmentRows, error: enrollmentError } = await supabase
    .from("enrollments")
    .select(
      "class_id, course_id, courses ( title ), course_classes ( learning_starts_at )",
    )
    .eq("member_id", memberId)
    .neq("status", "dropped")
    .not("class_id", "is", null);

  if (enrollmentError) {
    console.error("Error fetching enrollments for tasks:", enrollmentError);
    return { ...empty, unavailable: true };
  }

  const classes: StudentClassRef[] = [];
  for (const row of enrollmentRows ?? []) {
    const classId = Number(row.class_id);
    if (!Number.isFinite(classId)) continue;
    const course = one(
      row.courses as { title: string } | { title: string }[] | null,
    );
    const courseClass = one(
      row.course_classes as
        | { learning_starts_at: string }
        | { learning_starts_at: string }[]
        | null,
    );
    classes.push({
      classId,
      courseId: Number(row.course_id),
      courseTitle: course?.title ?? "دورة",
      learningStartsAt: parseDateOnly(courseClass?.learning_starts_at ?? null),
    });
  }

  if (classes.length === 0) return empty;

  const graceStart = addCalendarDays(today, -LATE_COMPLETION_DAYS);
  const starts = classes
    .map((item) => item.learningStartsAt)
    .filter((value): value is string => value != null)
    .sort();
  const fallbackStart =
    weekStartOf(today) < graceStart ? weekStartOf(today) : graceStart;
  const minDate = starts[0] ?? fallbackStart;
  const maxDate = addCalendarDays(weekStartOf(today), 6);
  let selected = parseDateOnly(requestedDate) ?? today;
  if (selected > maxDate) selected = today;
  if (selected < minDate) selected = minDate <= today ? minDate : today;
  const base = { ...empty, selected, minDate };

  const { data: taskRows, error: taskError } = await supabase
    .from("class_tasks")
    .select(
      "id, class_id, lesson_id, title, description, recurrence, weekdays, due_date, start_date, end_date, due_time, attachment_url, attachment_name, is_active, position",
    )
    .in(
      "class_id",
      classes.map((item) => item.classId),
    )
    .eq("is_active", true)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (taskError) {
    console.error("Error fetching student tasks:", taskError);
    return { ...base, classes, unavailable: true };
  }

  const tasks = (taskRows ?? []).map((row) =>
    mapTask(row as Record<string, unknown>),
  );
  if (tasks.length === 0) return { ...base, classes, tasks };

  // The selected week, plus yesterday while viewing this week (yesterday is
  // the previous week on Saturdays).
  const weekStart = weekStartOf(selected);
  const isCurrentWeek = weekStart === weekStartOf(today);
  const from = isCurrentWeek && graceStart < weekStart ? graceStart : weekStart;
  const weekEnd = addCalendarDays(weekStart, 6);
  const to = weekEnd < today ? weekEnd : today;

  const { data: completionRows, error: completionError } = await supabase
    .from("task_completions")
    .select("task_id, occurrence_date")
    .eq("student_id", memberId)
    .in(
      "task_id",
      tasks.map((task) => task.id),
    )
    .gte("occurrence_date", from)
    .lte("occurrence_date", to);

  if (completionError) {
    console.error("Error fetching student completions:", completionError);
    return { ...base, classes, tasks, unavailable: true };
  }

  return {
    today,
    selected,
    minDate,
    classes,
    tasks,
    completedKeys: (completionRows ?? []).map((row) =>
      occurrenceKey(
        String(row.task_id),
        parseDateOnly(
          typeof row.occurrence_date === "string" ? row.occurrence_date : null,
        ) ?? String(row.occurrence_date).slice(0, 10),
      ),
    ),
    unavailable: false,
  };
}

/** Completions for the given tasks between two dates (inclusive). */
export async function getTaskCompletionsBetween(
  taskIds: readonly string[],
  from: string,
  to: string,
): Promise<{ completions: TaskCompletion[]; unavailable: boolean }> {
  if (taskIds.length === 0 || from > to) {
    return { completions: [], unavailable: false };
  }
  const supabase = await createClient();
  const { data, error } = await fetchAllRows((first, last) =>
    supabase
      .from("task_completions")
      .select("task_id, student_id, occurrence_date")
      .in("task_id", [...taskIds])
      .gte("occurrence_date", from)
      .lte("occurrence_date", to)
      .order("task_id")
      .order("student_id")
      .order("occurrence_date")
      .range(first, last),
  );

  if (error) {
    console.error("Error fetching class task completions:", error);
    return { completions: [], unavailable: true };
  }
  return {
    completions: data.map((row) =>
      mapCompletion(row as Record<string, unknown>),
    ),
    unavailable: false,
  };
}
