import { MEMBER_ROLE_ORDER, type MemberRole } from "@/lib/member-role";
import { isMemberGender, type MemberGender } from "@/lib/profile-fields";

/** A member as shown in teams and club tasks: no contact details. */
export type ClubPerson = {
  id: number;
  name: string;
  avatar: string | null;
};

export type ClubPersonRow = ClubPerson & {
  gender: MemberGender | null;
  role: MemberRole;
};

/** Roles that can be added to a team or given a club task. */
export const CLUB_WORK_ROLES: readonly MemberRole[] = [
  "owner",
  "admin",
  "participant",
];

export function canTakeClubWork(person: { role: MemberRole }): boolean {
  return CLUB_WORK_ROLES.includes(person.role);
}

export type PeopleViewer = {
  id: number;
  role: MemberRole;
  gender: MemberGender | null;
};

/** Same rule as the members page: only owners see members of both genders. */
export function canSeePerson(
  viewer: PeopleViewer,
  person: Pick<ClubPersonRow, "id" | "gender">,
): boolean {
  return (
    viewer.role === "owner" ||
    viewer.id === person.id ||
    (viewer.gender != null && viewer.gender === person.gender)
  );
}

export function toClubPerson({ id, name, avatar }: ClubPersonRow): ClubPerson {
  return { id, name, avatar };
}

/** Select list for `members` that `mapClubPersonRow` reads. */
export const CLUB_PERSON_COLUMNS =
  "id, name, gender, role, ft_connections(avatar), dc_connections(avatar), google_connections(avatar)";

function firstRow(value: unknown): Record<string, unknown> | null {
  const row = Array.isArray(value) ? value[0] : value;
  return (row as Record<string, unknown> | null | undefined) ?? null;
}

export function mapClubPersonRow(value: unknown): ClubPersonRow | null {
  const row = firstRow(value);
  if (!row) return null;
  const avatar = [
    row.ft_connections,
    row.dc_connections,
    row.google_connections,
  ]
    .map((connection) => firstRow(connection)?.avatar as string | null)
    .find(Boolean);
  const gender = row.gender as string | null;
  return {
    id: Number(row.id),
    name: String(row.name ?? "").trim() || "عضو",
    avatar: avatar ?? null,
    gender: isMemberGender(gender) ? gender : null,
    // An unknown role gets the fewest rights.
    role: MEMBER_ROLE_ORDER.find((role) => role === row.role) ?? "newcomer",
  };
}
