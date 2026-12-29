import { arabicCount } from "@/lib/arabic-count";
import type { ClubPerson } from "@/lib/club-people";
import { addCalendarDays, parseDateOnly } from "@/lib/tasks/dates";
import {
  cleanIds,
  isUuid,
  type TeamMember,
  type TeamRef,
} from "@/lib/teams/types";

export const CLUB_TASKS_PATH = "/dashboard/tasks";
export const MY_CLUB_TASKS_PATH = "/portal/tasks/club";

/** In the order a task goes through them. */
export const CLUB_TASK_STATUSES = [
  "todo",
  "in_progress",
  "review",
  "done",
] as const;
export type ClubTaskStatus = (typeof CLUB_TASK_STATUSES)[number];

export const CLUB_TASK_STATUS_LABELS: Record<ClubTaskStatus, string> = {
  todo: "للإنجاز",
  in_progress: "قيد الإنجاز",
  review: "بانتظار المراجعة",
  done: "منجزة",
};

/** Most urgent first. */
export const CLUB_TASK_PRIORITIES = ["high", "medium", "normal"] as const;
export type ClubTaskPriority = (typeof CLUB_TASK_PRIORITIES)[number];

export const CLUB_TASK_PRIORITY_LABELS: Record<ClubTaskPriority, string> = {
  high: "عالية",
  medium: "متوسطة",
  normal: "عادية",
};

/** A task as sent to one viewer, with what that viewer may do with it. */
export type ClubTask = {
  id: string;
  title: string;
  description: string;
  status: ClubTaskStatus;
  priority: ClubTaskPriority;
  /** YYYY-MM-DD in Morocco. */
  dueDate: string | null;
  team: TeamRef | null;
  /** Only the people the viewer may see. */
  assignees: ClubPerson[];
  /** Assignees of the other gender, only counted. */
  hiddenAssignees: number;
  createdAt: string;
  completedAt: string | null;
  /** The viewer is one of the assignees. */
  isMine: boolean;
  /** Edit, delete and approve. */
  canManage: boolean;
  /** Statuses the viewer can move it to, the current one included. */
  statusOptions: ClubTaskStatus[];
};

/** A team the viewer can give tasks to, with who can take them. */
export type ClubTaskTeam = TeamRef & { members: TeamMember[] };

export type ClubTaskBoard = {
  today: string;
  viewerId: number;
  tasks: ClubTask[];
  /** Teams the viewer can create tasks for. */
  teams: ClubTaskTeam[];
  /** Who can take a task without a team; null when the viewer can't make one. */
  people: ClubPerson[] | null;
};

export type ClubTaskInput = {
  id?: string;
  title: string;
  description: string;
  priority: string;
  dueDate: string;
  teamId: string | null;
  assigneeIds: number[];
};

export type ClubTaskWrite = {
  title: string;
  description: string;
  priority: ClubTaskPriority;
  dueDate: string | null;
  teamId: string | null;
  assigneeIds: number[];
};

export function isClubTaskStatus(value: unknown): value is ClubTaskStatus {
  return CLUB_TASK_STATUSES.some((status) => status === value);
}

export function resolveClubTaskPriority(value: unknown): ClubTaskPriority {
  return CLUB_TASK_PRIORITIES.find((item) => item === value) ?? "normal";
}

export function validateClubTaskInput(
  input: ClubTaskInput,
): { ok: true; value: ClubTaskWrite } | { ok: false; error: string } {
  const title = String(input.title ?? "").trim();
  if (!title) return { ok: false, error: "عنوان المهمة مطلوب" };
  if (title.length > 140) return { ok: false, error: "العنوان طويل جداً" };

  const description = String(input.description ?? "").trim();
  if (description.length > 3000) {
    return { ok: false, error: "الوصف طويل جداً" };
  }

  const rawDate = String(input.dueDate ?? "").trim();
  const dueDate = parseDateOnly(rawDate);
  if (rawDate && !dueDate) return { ok: false, error: "تاريخ غير صالح" };

  const teamId = input.teamId || null;
  if (teamId && !isUuid(teamId)) {
    return { ok: false, error: "الفريق غير موجود" };
  }

  return {
    ok: true,
    value: {
      title,
      description,
      priority: resolveClubTaskPriority(input.priority),
      dueDate,
      teamId,
      assigneeIds: cleanIds(input.assigneeIds),
    },
  };
}

type Schedulable = Pick<ClubTask, "status" | "dueDate">;

/** Past its due date and not finished. Worked out, never saved. */
export function isClubTaskLate(task: Schedulable, today: string): boolean {
  return task.status !== "done" && task.dueDate != null && task.dueDate < today;
}

export type DueState = "late" | "today" | "tomorrow" | "later";

/** Null when it has no date, or is finished and the date no longer matters. */
export function clubTaskDueState(
  task: Schedulable,
  today: string,
): DueState | null {
  if (task.dueDate == null || task.status === "done") return null;
  if (task.dueDate < today) return "late";
  if (task.dueDate === today) return "today";
  if (task.dueDate === addCalendarDays(today, 1)) return "tomorrow";
  return "later";
}

/**
 * Unfinished tasks first: by due date (no date last), then priority, then
 * newest. Finished ones after them, last finished first.
 */
export function sortClubTasks<
  T extends Pick<
    ClubTask,
    "status" | "dueDate" | "priority" | "createdAt" | "completedAt"
  >,
>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => {
    const aDone = a.status === "done";
    const bDone = b.status === "done";
    if (aDone !== bDone) return aDone ? 1 : -1;
    if (aDone) {
      return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
    }
    const byDate = (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    if (byDate !== 0) return byDate;
    const byPriority =
      CLUB_TASK_PRIORITIES.indexOf(a.priority) -
      CLUB_TASK_PRIORITIES.indexOf(b.priority);
    return byPriority || b.createdAt.localeCompare(a.createdAt);
  });
}

export function taskCountLabel(count: number): string {
  return arabicCount(count, {
    zero: "لا مهام",
    one: "مهمة واحدة",
    two: "مهمتان",
    few: "مهام",
    many: "مهمة",
    other: "مهمة",
  });
}
