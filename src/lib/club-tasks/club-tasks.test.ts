import { describe, expect, it } from "bun:test";
import {
  canManageClubTasksOf,
  canSeeClubTask,
  clubTaskStatusOptions,
  type ClubTaskViewer,
} from "./access";
import {
  clubTaskDueState,
  isClubTaskLate,
  sortClubTasks,
  validateClubTaskInput,
} from "./types";

const TEAM = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const viewer = (over: Partial<ClubTaskViewer> = {}): ClubTaskViewer => ({
  memberId: 1,
  canViewAll: false,
  canManageAll: false,
  leadTeamIds: new Set(),
  ...over,
});
const owner = viewer({ canViewAll: true, canManageAll: true });
const reader = viewer({ canViewAll: true });
const lead = viewer({ leadTeamIds: new Set([TEAM]) });
const member = viewer();

const task = {
  teamId: TEAM as string | null,
  assigneeIds: [2],
  status: "review" as const,
};

describe("club task access", () => {
  it("shows a task to managers, readers, its team's lead and its assignees", () => {
    expect(canSeeClubTask(owner, task)).toBe(true);
    expect(canSeeClubTask(reader, task)).toBe(true);
    expect(canSeeClubTask(lead, task)).toBe(true);
    expect(canSeeClubTask(member, { ...task, assigneeIds: [1] })).toBe(true);
    expect(canSeeClubTask(member, task)).toBe(false);
    expect(canSeeClubTask(lead, { ...task, teamId: OTHER })).toBe(false);
  });

  it("lets a lead manage their team only, and never club-wide tasks", () => {
    expect(canManageClubTasksOf(lead, TEAM)).toBe(true);
    expect(canManageClubTasksOf(lead, OTHER)).toBe(false);
    expect(canManageClubTasksOf(lead, null)).toBe(false);
    expect(canManageClubTasksOf(owner, null)).toBe(true);
    expect(canManageClubTasksOf(reader, TEAM)).toBe(false);
  });

  it("lets an assignee go up to review, not finish", () => {
    const mine = { ...task, assigneeIds: [1] };
    expect(clubTaskStatusOptions(member, mine)).toEqual([
      "todo",
      "in_progress",
      "review",
    ]);
  });

  it("does not let an assignee reopen a finished task", () => {
    const mine = { ...task, assigneeIds: [1], status: "done" as const };
    expect(clubTaskStatusOptions(member, mine)).toEqual([]);
    expect(clubTaskStatusOptions(lead, mine)).toContain("todo");
  });

  it("gives viewers who only read no status to pick", () => {
    expect(clubTaskStatusOptions(reader, task)).toEqual([]);
  });

  it("lets leads and managers finish a task", () => {
    expect(clubTaskStatusOptions(lead, task)).toContain("done");
    expect(clubTaskStatusOptions(owner, task)).toContain("done");
  });
});

describe("due dates", () => {
  const today = "2026-12-28";

  it("is late only when unfinished and past its date", () => {
    const late = { status: "todo" as const, dueDate: "2026-12-27" };
    expect(isClubTaskLate(late, today)).toBe(true);
    expect(isClubTaskLate({ ...late, status: "done" }, today)).toBe(false);
    expect(isClubTaskLate({ ...late, dueDate: today }, today)).toBe(false);
    expect(isClubTaskLate({ ...late, dueDate: null }, today)).toBe(false);
  });

  it("names the near dates", () => {
    const at = (dueDate: string | null) =>
      clubTaskDueState({ status: "todo", dueDate }, today);
    expect(
      [null, "2026-12-01", today, "2026-12-29", "2027-01-05"].map(at),
    ).toEqual([null, "late", "today", "tomorrow", "later"]);
  });
});

describe("sortClubTasks", () => {
  it("orders by date, priority and age, with finished tasks last", () => {
    const row = (id: string, over: object) => ({
      id,
      status: "todo" as const,
      dueDate: null as string | null,
      priority: "medium" as const,
      createdAt: "2026-12-01",
      completedAt: null as string | null,
      ...over,
    });
    const sorted = sortClubTasks([
      row("done-old", { status: "done", completedAt: "2026-12-02" }),
      row("no-date", {}),
      row("done-new", { status: "done", completedAt: "2026-12-05" }),
      row("normal", { dueDate: "2026-12-10", priority: "normal" }),
      row("high", { dueDate: "2026-12-10", priority: "high" }),
      row("no-date-new", { createdAt: "2026-12-03" }),
      row("soon", { dueDate: "2026-12-05", priority: "normal" }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual([
      "soon",
      "high",
      "normal",
      "no-date-new",
      "no-date",
      "done-new",
      "done-old",
    ]);
  });
});

describe("validateClubTaskInput", () => {
  const input = {
    title: " تصميم الملصق ",
    description: "",
    priority: "high",
    dueDate: "2026-12-30",
    teamId: TEAM,
    assigneeIds: [2, 2, 3],
  };

  it("cleans the input", () => {
    expect(validateClubTaskInput(input)).toMatchObject({
      ok: true,
      value: { title: "تصميم الملصق", priority: "high", assigneeIds: [2, 3] },
    });
  });

  it("falls back to normal for an unknown priority", () => {
    expect(validateClubTaskInput({ ...input, priority: "low" })).toMatchObject({
      value: { priority: "normal" },
    });
  });

  it("treats a missing date and team as none", () => {
    expect(
      validateClubTaskInput({ ...input, dueDate: "", teamId: "" }),
    ).toMatchObject({ value: { dueDate: null, teamId: null } });
  });

  it("rejects an empty title, a bad date and a bad team", () => {
    expect(validateClubTaskInput({ ...input, title: " " }).ok).toBe(false);
    expect(validateClubTaskInput({ ...input, dueDate: "2026-02-30" }).ok).toBe(
      false,
    );
    expect(validateClubTaskInput({ ...input, teamId: "x" }).ok).toBe(false);
  });
});
