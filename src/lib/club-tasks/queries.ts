import {
  CLUB_PERSON_COLUMNS,
  canSeePerson,
  canTakeClubWork,
  mapClubPersonRow,
  toClubPerson,
  type ClubPersonRow,
  type PeopleViewer,
} from "@/lib/club-people";
import {
  canManageClubTasksOf,
  canSeeClubTask,
  clubTaskStatusOptions,
  type ClubTaskViewer,
} from "@/lib/club-tasks/access";
import {
  CLUB_TASKS_PATH,
  isClubTaskStatus,
  resolveClubTaskPriority,
  sortClubTasks,
  type ClubTask,
  type ClubTaskBoard,
  type ClubTaskPriority,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import { canOpenDashboardPath } from "@/lib/dashboard-access";
import { getMemberPagePermissions } from "@/lib/member-permissions";
import {
  canManageMembers,
  getMemberForSession,
  type AppMember,
} from "@/lib/members";
import { hasPageEdit } from "@/lib/page-permissions";
import { getSession } from "@/lib/session";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import { casablancaDate, parseDateOnly } from "@/lib/tasks/dates";
import {
  getSelectablePeople,
  getTeamRows,
  viewTeam,
} from "@/lib/teams/queries";
import {
  resolveTeamIcon,
  resolveTeamTone,
  type TeamRef,
} from "@/lib/teams/types";

/** A task with everyone on it. Never send this to the client: see `viewTask`. */
export type ClubTaskRow = {
  id: string;
  title: string;
  description: string;
  status: ClubTaskStatus;
  priority: ClubTaskPriority;
  dueDate: string | null;
  team: TeamRef | null;
  assignees: ClubPersonRow[];
  createdAt: string;
  completedAt: string | null;
};

const TASK_COLUMNS = `id, title, description, status, priority, due_date, created_at, completed_at, teams ( id, name, icon, tone ), club_task_assignees ( members ( ${CLUB_PERSON_COLUMNS} ) )`;

function mapTaskRow(row: Record<string, unknown>): ClubTaskRow {
  const team = (Array.isArray(row.teams) ? row.teams[0] : row.teams) as
    | Record<string, unknown>
    | null
    | undefined;
  return {
    id: String(row.id),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    status: isClubTaskStatus(row.status) ? row.status : "todo",
    priority: resolveClubTaskPriority(row.priority),
    dueDate: parseDateOnly(row.due_date as string | null),
    team: team
      ? {
          id: String(team.id),
          name: String(team.name ?? ""),
          icon: resolveTeamIcon(team.icon),
          tone: resolveTeamTone(team.tone),
        }
      : null,
    assignees: ((row.club_task_assignees ?? []) as { members: unknown }[])
      .flatMap((item) => mapClubPersonRow(item.members) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name, "ar")),
    createdAt: String(row.created_at ?? ""),
    completedAt: (row.completed_at as string | null) ?? null,
  };
}

async function getClubTaskRows(): Promise<ClubTaskRow[]> {
  const supabase = await createClient();
  const { data, error } = await fetchAllRows((from, to) =>
    supabase
      .from("club_tasks")
      .select(TASK_COLUMNS)
      .order("created_at")
      .order("id")
      .range(from, to),
  );
  if (error) {
    console.error("Error fetching club tasks:", error);
    throw new Error("تعذر جلب المهام");
  }
  return data.map((row) => mapTaskRow(row as Record<string, unknown>));
}

export async function getClubTaskRow(id: string): Promise<ClubTaskRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_tasks")
    .select(TASK_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Error fetching club task:", error);
    throw new Error("تعذر جلب المهمة");
  }
  return data ? mapTaskRow(data as Record<string, unknown>) : null;
}

/** The part of a task the access rules look at. */
export function taskScope(task: ClubTaskRow) {
  return {
    teamId: task.team?.id ?? null,
    assigneeIds: task.assignees.map((person) => person.id),
    status: task.status,
  };
}

function viewTask(
  task: ClubTaskRow,
  viewer: ClubTaskViewer,
  person: PeopleViewer,
): ClubTask {
  const scope = taskScope(task);
  const visible = task.assignees.filter((item) => canSeePerson(person, item));
  return {
    ...task,
    assignees: visible.map(toClubPerson),
    hiddenAssignees: task.assignees.length - visible.length,
    isMine: scope.assigneeIds.includes(viewer.memberId),
    canManage: canManageClubTasksOf(viewer, scope.teamId),
    statusOptions: clubTaskStatusOptions(viewer, scope),
  };
}

/** The signed-in member and what they may do. Throws when not signed in. */
export async function requireClubTaskViewer(): Promise<{
  member: AppMember;
  viewer: ClubTaskViewer;
}> {
  const session = await getSession();
  const member = session ? await getMemberForSession(session) : null;
  if (!member) throw new Error("غير مصرح");

  const supabase = await createClient();
  const [permissions, { data: leads, error }] = await Promise.all([
    getMemberPagePermissions(member.id),
    supabase
      .from("team_members")
      .select("team_id")
      .eq("member_id", member.id)
      .eq("is_lead", true),
  ]);
  // Without them the member simply has fewer rights.
  if (error) console.error("Error fetching led teams:", error);

  const isOwner = canManageMembers(member.role);
  return {
    member,
    viewer: {
      memberId: member.id,
      canViewAll: canOpenDashboardPath(
        member.role,
        permissions,
        CLUB_TASKS_PATH,
      ),
      canManageAll: isOwner || hasPageEdit(permissions, CLUB_TASKS_PATH),
      leadTeamIds: new Set((leads ?? []).map((row) => String(row.team_id))),
    },
  };
}

/**
 * Every task the viewer may see. They can create tasks for `teams`, and for the
 * whole club when `people` is set.
 */
export async function loadClubTaskBoard(): Promise<ClubTaskBoard> {
  const { member, viewer } = await requireClubTaskViewer();
  const [rows, teamRows, people] = await Promise.all([
    getClubTaskRows(),
    getTeamRows(),
    viewer.canManageAll ? getSelectablePeople(member) : null,
  ]);

  return {
    today: casablancaDate(),
    viewerId: member.id,
    tasks: sortClubTasks(
      rows
        .filter((task) => canSeeClubTask(viewer, taskScope(task)))
        .map((task) => viewTask(task, viewer, member)),
    ),
    teams: teamRows
      .filter((team) => canManageClubTasksOf(viewer, team.id))
      .map((team) => {
        const { id, name, icon, tone, members } = viewTeam(
          { ...team, members: team.members.filter(canTakeClubWork) },
          member,
        );
        return { id, name, icon, tone, members };
      }),
    people,
  };
}

/**
 * The tasks given to the signed-in member. Only their status can change here;
 * leads and owners manage tasks from the dashboard.
 */
export async function loadMyClubTasks(): Promise<ClubTaskBoard> {
  const { member, viewer } = await requireClubTaskViewer();
  const rows = await getClubTaskRows();
  return {
    today: casablancaDate(),
    viewerId: member.id,
    tasks: sortClubTasks(
      rows
        .map((task) => viewTask(task, viewer, member))
        .filter((task) => task.isMine)
        .map((task) => ({ ...task, canManage: false })),
    ),
    teams: [],
    people: null,
  };
}

/** Whether "مهام النادي" means anything to this member. */
export async function hasClubTasks(memberId: number): Promise<boolean> {
  const supabase = await createClient();
  const results = await Promise.all(
    (["team_members", "club_task_assignees"] as const).map((table) =>
      supabase
        .from(table)
        .select("member_id", { count: "exact", head: true })
        .eq("member_id", memberId),
    ),
  );
  for (const { error } of results) {
    if (error) console.error("Error checking club tasks:", error);
  }
  return results.some(({ count }) => (count ?? 0) > 0);
}
