"use server";

import { requirePageAccess, requirePageEdit } from "@/lib/auth-guards";
import { canSeePerson, type ClubPerson } from "@/lib/club-people";
import { getMemberPagePermissions } from "@/lib/member-permissions";
import { canManageMembers } from "@/lib/members";
import { hasPageEdit } from "@/lib/page-permissions";
import { createClient } from "@/lib/supabase/server";
import {
  getSelectablePeople,
  getTeamRows,
  viewTeam,
} from "@/lib/teams/queries";
import {
  isUuid,
  mergeHiddenMembers,
  TEAMS_PATH,
  validateTeamInput,
  type Team,
  type TeamInput,
} from "@/lib/teams/types";
import { revalidatePath } from "next/cache";

type ActionResult = { success: true } | { success: false; error: string };

/** The teams, and who can be added to them when the viewer can edit. */
export async function getTeamsBoard(): Promise<{
  teams: Team[];
  people: ClubPerson[];
}> {
  const { member } = await requirePageAccess(TEAMS_PATH);
  const canEdit =
    canManageMembers(member.role) ||
    hasPageEdit(await getMemberPagePermissions(member.id), TEAMS_PATH);
  const [rows, people] = await Promise.all([
    getTeamRows(),
    canEdit ? getSelectablePeople(member) : [],
  ]);
  return { teams: rows.map((row) => viewTeam(row, member)), people };
}

export async function saveTeam(input: TeamInput): Promise<ActionResult> {
  try {
    const { member } = await requirePageEdit(TEAMS_PATH);
    if (input.id !== undefined && !isUuid(input.id)) {
      return { success: false, error: "الفريق غير موجود" };
    }
    const parsed = validateTeamInput(input);
    if (!parsed.ok) return { success: false, error: parsed.error };
    const value = parsed.value;

    const [rows, people] = await Promise.all([
      getTeamRows(),
      getSelectablePeople(member),
    ]);
    const current = input.id ? rows.find((row) => row.id === input.id) : null;
    if (input.id && !current) {
      return { success: false, error: "الفريق غير موجود" };
    }
    // Someone already in the team stays, even if their role no longer lets them
    // be added.
    const selectable = new Set(
      [
        ...people,
        ...(current?.members ?? []).filter((person) =>
          canSeePerson(member, person),
        ),
      ].map((person) => person.id),
    );
    if (value.memberIds.some((id) => !selectable.has(id))) {
      return { success: false, error: "أحد الأعضاء غير متاح" };
    }
    const hidden = (current?.members ?? []).filter(
      (person) => !canSeePerson(member, person),
    );
    const { memberIds, leadIds } = mergeHiddenMembers(value, hidden);

    const supabase = await createClient();
    const { error } = await supabase.rpc("save_team", {
      p_id: input.id ?? null,
      p_name: value.name,
      p_icon: value.icon,
      p_tone: value.tone,
      p_member_ids: memberIds,
      p_lead_ids: leadIds,
    });

    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "يوجد فريق بهذا الاسم" };
      }
      console.error("Error saving team:", error);
      return { success: false, error: "تعذر حفظ الفريق" };
    }

    revalidatePath(TEAMS_PATH);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}

export async function deleteTeam(id: string): Promise<ActionResult> {
  try {
    await requirePageEdit(TEAMS_PATH);
    if (!isUuid(id)) return { success: false, error: "الفريق غير موجود" };
    const supabase = await createClient();
    const { error } = await supabase.from("teams").delete().eq("id", id);
    if (error) {
      console.error("Error deleting team:", error);
      return { success: false, error: "تعذر حذف الفريق" };
    }
    revalidatePath(TEAMS_PATH);
    return { success: true };
  } catch {
    return { success: false, error: "غير مصرح" };
  }
}
