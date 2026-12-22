import { describe, expect, test } from "bun:test";
import {
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "./session-token";

const secret = "test-secret-that-is-at-least-32-characters";
const now = Date.UTC(2026, 11, 22, 12, 0, 0);

const session: SessionData = {
  user: {
    id: "123",
    name: "إلياس العتيم",
    login: "ilyas",
    email: "a@example.com",
    image: null,
  },
  provider: "discord",
};

function flipChar(text: string, index: number) {
  const char = text[index] === "A" ? "B" : "A";
  return text.slice(0, index) + char + text.slice(index + 1);
}

describe("session tokens", () => {
  test("round-trips a session, including Arabic names", async () => {
    const token = await signSessionToken(session, secret, now);
    expect(await verifySessionToken(token, secret, now)).toEqual(session);
  });

  test("stays valid until the 5-day expiry, then stops", async () => {
    const token = await signSessionToken(session, secret, now);
    const lifetime = SESSION_MAX_AGE_SECONDS * 1000;
    expect(await verifySessionToken(token, secret, now + lifetime - 1000)).not
      .toBeNull();
    expect(await verifySessionToken(token, secret, now + lifetime)).toBeNull();
  });

  test("rejects a token signed with another secret", async () => {
    const token = await signSessionToken(session, "x".repeat(40), now);
    expect(await verifySessionToken(token, secret, now)).toBeNull();
  });

  test("rejects an edited payload", async () => {
    const token = await signSessionToken(session, secret, now);
    const [, signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...session, user: { ...session.user, id: "1" }, exp: 9e9 }),
    ).toString("base64url");
    expect(await verifySessionToken(`${forged}.${signature}`, secret, now))
      .toBeNull();
    expect(await verifySessionToken(flipChar(token, 5), secret, now)).toBeNull();
  });

  test("rejects an edited signature", async () => {
    const token = await signSessionToken(session, secret, now);
    expect(
      await verifySessionToken(flipChar(token, token.length - 3), secret, now),
    ).toBeNull();
  });

  test("rejects the old unsigned JSON cookies and junk", async () => {
    for (const value of [
      undefined,
      "",
      JSON.stringify(session),
      "abc",
      "a.b.c",
      "!!.!!",
      ".",
    ]) {
      expect(await verifySessionToken(value, secret, now)).toBeNull();
    }
  });

  test("rejects a validly signed payload without the session shape", async () => {
    const bad = { ...session, provider: "github" } as unknown as SessionData;
    const token = await signSessionToken(bad, secret, now);
    expect(await verifySessionToken(token, secret, now)).toBeNull();
  });
});
