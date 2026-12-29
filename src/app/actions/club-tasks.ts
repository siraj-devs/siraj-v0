"use server";

import { requirePageAccess } from "@/lib/auth-guards";
import { canSeePerson, canTakeClubWork } from "@/lib/club-people";
import {
  canManageClubTasksOf,
  canSeeClubTask,
  clubTaskStatusOptions,
} from "@/lib/club-tasks/access";
import {
  getClubTaskRow,
  loadClubTaskBoard,
  requireClubTaskViewer,
  taskScope,
} from "@/lib/club-tasks/queries";
import {
  CLUB_TASKS_PATH,
  isClubTaskStatus,
  MY_CLUB_TASKS_PATH,
  validateClubTaskInput,
  type ClubTaskBoard,
  type ClubTaskInput,
  type ClubTaskStatus,
} from "@/lib/club-tasks/types";
import { createClient } from "@/lib/supabase/server";
import { getSelectablePeople, getTeamRows } from "@/lib/teams/queries";
import { isUuid, TEAMS_PATH } from "@/lib/teams/types";
import { revalidatePath } from "next/cache";

type ActionResult = { success: true } | { success: false; error: string };

const NOT_FOUND = { success: false, error: "المهمة غير موجودة" } as const;
const FORBIDDEN = { success: false, error: "غير مصرح" } as const;

function revalidateClubTasks() {
  revalidatePath(CLUB_TASKS_PATH);
  revalidatePath(MY_CLUB_TASKS_PATH);
  revalidatePath(TEAMS_PATH);
}

/** Every club task, for the dashboard page. */
export async function getClubTaskBoard(): Promise<ClubTaskBoard> {
  await requirePageAccess(CLUB_TASKS_PATH);
  return loadClubTaskBoard("all");
}

/** The signed-in member's tasks, and those of the teams they lead. */
export async function getMyClubTaskBoard(): Promise<ClubTaskBoard> {
  return loadClubTaskBoard("own");
}

export async function saveClubTask(
  input: ClubTaskInput,
): Promise<ActionResult> {
  try {
    const { member, viewer } = await requireClubTaskViewer();
    if (input.id !== undefined && !isUuid(input.id)) return NOT_FOUND;
    const parsed = validateClubTaskInput(input);
    if (!parsed.ok) return { success: false, error: parsed.error };
    const value = parsed.value;

    const current = input.id ? await getClubTaskRow(input.id) : null;
    if (input.id) {
      if (!current || !canSeeClubTask(viewer, taskScope(current))) {
        return NOT_FOUND;
      }
      if (!canManageClubTasksOf(viewer, current.team?.id ?? null)) {
        return FORBIDDEN;
      }
    }
    if (!canManageClubTasksOf(viewer, value.teamId)) {
      return { success: false, error: "اختر فريقاً تقوده" };
    }

    const sameTeam = current != null && current.team?.id === value.teamId;
    const team = value.teamId
      ? (await getTeamRows()).find((row) => row.id === value.teamId)
      : null;
    if (value.teamId && !team) {
      return { success: false, error: "الفريق غير موجود" };
    }

    // Who the viewer can pick: people they may see, from the task's team, plus
    // whoever already has it.
    const pickable = new Set(
      (team
        ? team.members.filter(
            (person) => canTakeClubWork(person) && canSeePerson(member, person),
          )
        : await getSelectablePeople(member)
      ).map((person) => person.id),
    );
    if (current && (sameTeam || !team)) {
      for (const person of current.assignees) {
        if (canSeePerson(member, person)) pickable.add(person.id);
      }
    }
    if (value.assigneeIds.some((id) => !pickable.has(id))) {
      return { success: false, error: "المكلّف ليس من أعضاء الفريق" };
    }

    // Assignees the viewer can't see are never dropped behind their back,
    // unless the task moves to a team they are not in.
    const hidden = (current?.assignees ?? []).filter(
      (person) =>
        !canSeePerson(member, person) &&
        (!team ||
          sameTeam ||
          team.members.some((teammate) => teammate.id === person.id)),
    );

    const supabase = await createClient();
    const { error } = await supabase.rpc("save_club_task", {
      p_id: input.id ?? null,
      p_title: value.title,
      p_description: value.description,
      p_priority: value.priority,
      p_due_date: value.dueDate,
      p_team_id: value.teamId,
      p_assignee_ids: [
        ...new Set([
          ...value.assigneeIds,
          ...hidden.map((person) => person.id),
        ]),
      ],
      p_member_id: member.id,
    });

    if (error) {
      if (error.message.includes("club_task_assignee_not_in_team")) {
        return { success: false, error: "المكلّف ليس من أعضاء الفريق" };
      }
      if (error.message.includes("club_task_not_found")) return NOT_FOUND;
      console.error("Error saving club task:", error);
      return { success: false, error: "تعذر حفظ المهمة" };
    }

    revalidateClubTasks();
    return { success: true };
  } catch {
    return FORBIDDEN;
  }
}

export async function setClubTaskStatus(
  id: string,
  status: ClubTaskStatus,
): Promise<ActionResult> {
  try {
    const { viewer } = await requireClubTaskViewer();
    if (!isUuid(id)) return NOT_FOUND;
    if (!isClubTaskStatus(status)) {
      return { success: false, error: "حالة غير صالحة" };
    }
    const task = await getClubTaskRow(id);
    if (!task || !canSeeClubTask(viewer, taskScope(task))) return NOT_FOUND;
    if (!clubTaskStatusOptions(viewer, taskScope(task)).includes(status)) {
      return FORBIDDEN;
    }

    const supabase = await createClient();
    // Only from the status the decision was made on: a lead may have finished
    // the task in the meantime.
    const { data, error } = await supabase
      .from("club_tasks")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", task.status)
      .select("id");

    if (error) {
      console.error("Error updating club task status:", error);
      return { success: false, error: "تعذر تحديث الحالة" };
    }
    if (!data?.length) {
      return {
        success: false,
        error: "تغيّرت حالة المهمة قبل قليل، حدّث الصفحة",
      };
    }

    revalidateClubTasks();
    return { success: true };
  } catch {
    return FORBIDDEN;
  }
}

export async function deleteClubTask(id: string): Promise<ActionResult> {
  try {
    const { viewer } = await requireClubTaskViewer();
    if (!isUuid(id)) return NOT_FOUND;
    const task = await getClubTaskRow(id);
    if (!task || !canSeeClubTask(viewer, taskScope(task))) return NOT_FOUND;
    if (!canManageClubTasksOf(viewer, task.team?.id ?? null)) return FORBIDDEN;

    const supabase = await createClient();
    const { error } = await supabase.from("club_tasks").delete().eq("id", id);
    if (error) {
      console.error("Error deleting club task:", error);
      return { success: false, error: "تعذر حذف المهمة" };
    }

    revalidateClubTasks();
    return { success: true };
  } catch {
    return FORBIDDEN;
  }
}
