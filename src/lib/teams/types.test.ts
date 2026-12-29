import { describe, expect, it } from "bun:test";
import { canSeePerson, canTakeClubWork } from "../club-people";
import { MEMBER_ROLE_ORDER } from "../member-role";
import { cleanIds, mergeHiddenMembers, validateTeamInput } from "./types";

const input = {
  name: "  فريق   التصميم ",
  icon: "palette",
  tone: "sky",
  memberIds: [1, 2],
  leadIds: [2],
};

describe("validateTeamInput", () => {
  it("cleans the name and keeps the choices", () => {
    expect(validateTeamInput(input)).toEqual({
      ok: true,
      value: { ...input, name: "فريق التصميم", icon: "palette", tone: "sky" },
    });
  });

  it("requires a name of a reasonable length", () => {
    expect(validateTeamInput({ ...input, name: "  " }).ok).toBe(false);
    expect(validateTeamInput({ ...input, name: "ا".repeat(61) }).ok).toBe(
      false,
    );
  });

  it("falls back for unknown icons and tones, and drops leads who are not members", () => {
    const result = validateTeamInput({
      ...input,
      icon: "x",
      tone: "gold",
      leadIds: [2, 9],
    });
    expect(result).toMatchObject({
      value: { icon: "users", tone: "amber", leadIds: [2] },
    });
  });
});

describe("cleanIds", () => {
  it("keeps unique positive integers only", () => {
    expect(cleanIds([3, "4", 3, -1, 0, 1.5, "x", null])).toEqual([3, 4]);
    expect(cleanIds("nope")).toEqual([]);
  });
});

describe("mergeHiddenMembers", () => {
  it("keeps members the editor can't see, with their role", () => {
    expect(
      mergeHiddenMembers({ memberIds: [1], leadIds: [] }, [
        { id: 5, isLead: true },
        { id: 6, isLead: false },
      ]),
    ).toEqual({ memberIds: [1, 5, 6], leadIds: [5] });
  });
});

describe("canTakeClubWork", () => {
  it("allows owners, admins and participants only", () => {
    expect(
      MEMBER_ROLE_ORDER.filter((role) => canTakeClubWork({ role })),
    ).toEqual(["owner", "admin", "participant"]);
  });
});

describe("canSeePerson", () => {
  const him = { id: 2, gender: "male" as const };
  const her = { id: 3, gender: "female" as const };

  it("lets owners see everyone", () => {
    const owner = { id: 1, role: "owner" as const, gender: null };
    expect([him, her].map((person) => canSeePerson(owner, person))).toEqual([
      true,
      true,
    ]);
  });

  it("limits everyone else, admins included, to their own gender", () => {
    const admin = { id: 1, role: "admin" as const, gender: "male" as const };
    expect(canSeePerson(admin, him)).toBe(true);
    expect(canSeePerson(admin, her)).toBe(false);
  });

  it("shows someone without a gender only themselves", () => {
    const viewer = { id: 9, role: "participant" as const, gender: null };
    expect(canSeePerson(viewer, { id: 9, gender: null })).toBe(true);
    expect(canSeePerson(viewer, { id: 8, gender: null })).toBe(false);
  });
});
