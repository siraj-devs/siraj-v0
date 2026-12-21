export type TaskRecurrence = "once" | "weekly";

export type ClassTask = {
  id: string;
  class_id: number;
  lesson_id: number | null;
  title: string;
  description: string | null;
  recurrence: TaskRecurrence;
  weekdays: number[] | null;
  due_date: string | null;
  start_date: string | null;
  end_date: string | null;
  due_time: string | null;
  /** External link or public URL of an uploaded file. */
  attachment_url: string | null;
  /** Original file name for uploads; null for links. */
  attachment_name: string | null;
  is_active: boolean;
  position: number;
};

export type TaskCompletion = {
  task_id: string;
  student_id: number;
  occurrence_date: string;
};

export type ClassTaskWrite = {
  title: string;
  description: string | null;
  lesson_id: number | null;
  recurrence: TaskRecurrence;
  weekdays: number[] | null;
  due_date: string | null;
  start_date: string | null;
  end_date: string | null;
  due_time: string | null;
  attachment_url: string | null;
  attachment_name: string | null;
};

export type TaskSchedule = Pick<
  ClassTask,
  | "recurrence"
  | "weekdays"
  | "due_date"
  | "start_date"
  | "end_date"
  | "is_active"
>;

export function occurrenceKey(taskId: string, occurrenceDate: string) {
  return `${taskId}|${occurrenceDate}`;
}

export type CourseTaskBoard = {
  today: string;
  tasks: ClassTask[];
  recentCompletions: TaskCompletion[];
  tasksWithCompletions: string[];
  unavailable: boolean;
};

export type StudentClassRef = {
  classId: number;
  courseId: number;
  courseTitle: string;
  learningStartsAt: string | null;
};

export type StudentTaskBoard = {
  today: string;
  /** Day shown on the board (`?date=`), clamped to [minDate, end of this week]. */
  selected: string;
  /** Earliest learning start across the student's classes. */
  minDate: string;
  classes: StudentClassRef[];
  tasks: ClassTask[];
  completedKeys: string[];
  unavailable: boolean;
};
