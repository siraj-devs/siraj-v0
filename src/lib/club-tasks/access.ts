import {
  CLUB_TASK_STATUSES,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";

/** What the signed-in member may do with club tasks. */
export type ClubTaskViewer = {
  memberId: number;
  /** Owner, or granted the tasks page. */
  canViewAll: boolean;
  /** Owner, or granted edit on the tasks page. */
  canManageAll: boolean;
  /** Teams they lead. */
  leadTeamIds: ReadonlySet<string>;
};

type TaskScope = { teamId: string | null; assigneeIds: readonly number[] };

/** Create, edit and delete tasks of this team (null: of the whole club). */
export function canManageClubTasksOf(
  viewer: ClubTaskViewer,
  teamId: string | null,
): boolean {
  return (
    viewer.canManageAll || (teamId != null && viewer.leadTeamIds.has(teamId))
  );
}

/** Theirs to follow: assigned to them, or belongs to a team they lead. */
export function isOwnClubTask(
  viewer: ClubTaskViewer,
  task: TaskScope,
): boolean {
  return (
    task.assigneeIds.includes(viewer.memberId) ||
    (task.teamId != null && viewer.leadTeamIds.has(task.teamId))
  );
}

export function canSeeClubTask(
  viewer: ClubTaskViewer,
  task: TaskScope,
): boolean {
  return viewer.canViewAll || isOwnClubTask(viewer, task);
}

/**
 * Statuses this viewer can move the task to, the current one included.
 * An assignee takes it as far as review; finishing it, or reopening a finished
 * task, is for whoever manages it. Empty when they can't change it.
 */
export function clubTaskStatusOptions(
  viewer: ClubTaskViewer,
  task: TaskScope & { status: ClubTaskStatus },
): ClubTaskStatus[] {
  if (canManageClubTasksOf(viewer, task.teamId)) return [...CLUB_TASK_STATUSES];
  if (!task.assigneeIds.includes(viewer.memberId) || task.status === "done") {
    return [];
  }
  return CLUB_TASK_STATUSES.filter((status) => status !== "done");
}
