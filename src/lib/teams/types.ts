import { arabicCount } from "@/lib/arabic-count";
import type { ClubPerson } from "@/lib/club-people";

export const TEAMS_PATH = "/dashboard/teams";

export const TEAM_ICONS = [
  "users",
  "palette",
  "moon",
  "calendar",
  "code",
  "megaphone",
  "camera",
  "mic",
  "pen",
  "book",
  "graduation",
  "heart",
  "globe",
  "package",
  "wallet",
  "trophy",
] as const;
export type TeamIconKey = (typeof TEAM_ICONS)[number];

export const TEAM_TONES = [
  "amber",
  "emerald",
  "sky",
  "violet",
  "rose",
  "slate",
] as const;
export type TeamTone = (typeof TEAM_TONES)[number];

/** What is needed to show a team's mark anywhere. */
export type TeamRef = {
  id: string;
  name: string;
  icon: TeamIconKey;
  tone: TeamTone;
};

export type TeamMember = ClubPerson & { isLead: boolean };

export type Team = TeamRef & {
  /** Leads first. Only the members the viewer may see. */
  members: TeamMember[];
  /** Members of the other gender, left out of `members`. */
  hiddenMembers: number;
  openTasks: number;
};

export type TeamInput = {
  id?: string;
  name: string;
  icon: string;
  tone: string;
  memberIds: number[];
  leadIds: number[];
};

export type TeamWrite = {
  name: string;
  icon: TeamIconKey;
  tone: TeamTone;
  memberIds: number[];
  leadIds: number[];
};

const TEAM_NAME_MAX = 60;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function resolveTeamIcon(value: unknown): TeamIconKey {
  return TEAM_ICONS.find((icon) => icon === value) ?? "users";
}

export function resolveTeamTone(value: unknown): TeamTone {
  return TEAM_TONES.find((tone) => tone === value) ?? "amber";
}

/** Unique positive ids; anything else a client may send is dropped. */
export function cleanIds(values: unknown): number[] {
  if (!Array.isArray(values)) return [];
  return [
    ...new Set(
      values.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0),
    ),
  ];
}

export function validateTeamInput(
  input: TeamInput,
): { ok: true; value: TeamWrite } | { ok: false; error: string } {
  const name = String(input.name ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "اسم الفريق مطلوب" };
  if (name.length > TEAM_NAME_MAX) {
    return { ok: false, error: "اسم الفريق طويل جداً" };
  }
  const memberIds = cleanIds(input.memberIds);
  return {
    ok: true,
    value: {
      name,
      icon: resolveTeamIcon(input.icon),
      tone: resolveTeamTone(input.tone),
      memberIds,
      leadIds: cleanIds(input.leadIds).filter((id) => memberIds.includes(id)),
    },
  };
}

/**
 * The full member list to save. An editor who can't see everyone in the team
 * must neither remove nor change the members hidden from them.
 */
export function mergeHiddenMembers(
  picked: Pick<TeamWrite, "memberIds" | "leadIds">,
  hidden: readonly { id: number; isLead: boolean }[],
): Pick<TeamWrite, "memberIds" | "leadIds"> {
  return {
    memberIds: [...new Set([...picked.memberIds, ...hidden.map((m) => m.id)])],
    leadIds: [
      ...new Set([
        ...picked.leadIds,
        ...hidden.filter((m) => m.isLead).map((m) => m.id),
      ]),
    ],
  };
}

export function memberCountLabel(count: number): string {
  return arabicCount(count, {
    zero: "لا أعضاء",
    one: "عضو واحد",
    two: "عضوان",
    few: "أعضاء",
    many: "عضواً",
    other: "عضو",
  });
}
