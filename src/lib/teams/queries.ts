import {
  CLUB_PERSON_COLUMNS,
  canSeePerson,
  canTakeClubWork,
  mapClubPersonRow,
  toClubPerson,
  type ClubPersonRow,
  type PeopleViewer,
} from "@/lib/club-people";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { createClient } from "@/lib/supabase/server";
import {
  resolveTeamIcon,
  resolveTeamTone,
  type Team,
  type TeamRef,
} from "@/lib/teams/types";

export type TeamMemberRow = ClubPersonRow & { isLead: boolean };

/** A team with everyone in it. Never send this to the client: see `viewTeam`. */
export type TeamRow = TeamRef & {
  members: TeamMemberRow[];
  openTasks: number;
};

function mapTeamRow(row: Record<string, unknown>): TeamRow {
  const members = (
    (row.team_members ?? []) as { is_lead: boolean; members: unknown }[]
  ).flatMap((item) => {
    const person = mapClubPersonRow(item.members);
    return person ? [{ ...person, isLead: item.is_lead === true }] : [];
  });
  members.sort(
    (a, b) =>
      Number(b.isLead) - Number(a.isLead) || a.name.localeCompare(b.name, "ar"),
  );
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    icon: resolveTeamIcon(row.icon),
    tone: resolveTeamTone(row.tone),
    members,
    openTasks:
      Number((row.club_tasks as { count: number }[] | null)?.[0]?.count) || 0,
  };
}

export async function getTeamRows(): Promise<TeamRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teams")
    .select(
      `id, name, icon, tone, team_members ( is_lead, members ( ${CLUB_PERSON_COLUMNS} ) ), club_tasks ( count )`,
    )
    .neq("club_tasks.status", "done")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching teams:", error);
    throw new Error("تعذر جلب الفرق");
  }
  return (data ?? []).map((row) => mapTeamRow(row as Record<string, unknown>));
}

/** A team as this viewer may see it. */
export function viewTeam(team: TeamRow, viewer: PeopleViewer): Team {
  const visible = team.members.filter((person) => canSeePerson(viewer, person));
  return {
    id: team.id,
    name: team.name,
    icon: team.icon,
    tone: team.tone,
    members: visible.map((person) => ({
      ...toClubPerson(person),
      isLead: person.isLead,
    })),
    hiddenMembers: team.members.length - visible.length,
    openTasks: team.openTasks,
  };
}

/** Everyone this viewer may add to a team or assign a task to. */
export async function getSelectablePeople(viewer: PeopleViewer) {
  const supabase = await createClient();
  const { data, error } = await fetchAllRows((from, to) =>
    supabase
      .from("members")
      .select(CLUB_PERSON_COLUMNS)
      .order("id")
      .range(from, to),
  );
  if (error) {
    console.error("Error fetching members to pick from:", error);
    throw new Error("تعذر جلب الأعضاء");
  }
  return data
    .flatMap((row) => mapClubPersonRow(row) ?? [])
    .filter((person) => canTakeClubWork(person) && canSeePerson(viewer, person))
    .sort((a, b) => a.name.localeCompare(b.name, "ar"))
    .map(toClubPerson);
}
