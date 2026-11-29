import { describe, expect, it } from "bun:test";
import { canRejoinGameSession, GAMES_PATH } from "./games-access";
import { GAME_SESSION_TTL_MS, isSessionRejoinable } from "./games";
import type { PageGrant } from "./page-permissions";

const now = Date.parse("2026-11-25T12:00:00Z");
const ago = (ms: number) => new Date(now - ms).toISOString();

describe("isSessionRejoinable", () => {
  it("allows launched sessions younger than 12h", () => {
    expect(isSessionRejoinable({ status: "launched", created_at: ago(60_000) }, now)).toBe(true);
  });

  it("hides rejoin for expired, finished, failed, and stale sessions", () => {
    expect(
      isSessionRejoinable({ status: "launched", created_at: ago(GAME_SESSION_TTL_MS + 1) }, now),
    ).toBe(false);
    for (const status of ["expired", "finished", "failed", "launching"] as const) {
      expect(isSessionRejoinable({ status, created_at: ago(1000) }, now)).toBe(false);
    }
  });
});

describe("canRejoinGameSession", () => {
  const editGrant: PageGrant[] = [{ path: GAMES_PATH, access: "edit" }];
  const viewGrant: PageGrant[] = [{ path: GAMES_PATH, access: "view" }];
  const session = { host_id: 7 };

  it("lets the host with games.manage rejoin", () => {
    expect(canRejoinGameSession({ id: 7, role: "admin" }, editGrant, session)).toBe(true);
  });

  it("lets owners rejoin any session", () => {
    expect(canRejoinGameSession({ id: 1, role: "owner" }, [], session)).toBe(true);
  });

  it("refuses other managers, viewers, and anonymous users", () => {
    expect(canRejoinGameSession({ id: 8, role: "admin" }, editGrant, session)).toBe(false);
    expect(canRejoinGameSession({ id: 7, role: "admin" }, viewGrant, session)).toBe(false);
    expect(canRejoinGameSession(null, [], session)).toBe(false);
  });
});
