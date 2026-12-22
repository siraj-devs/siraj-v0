import { describe, expect, test } from "bun:test";
import {
  createOAuthFlow,
  encodeOAuthState,
  serializeOAuthFlow,
  verifyOAuthFlow,
} from "./oauth-state";

describe("OAuth flow", () => {
  test("accepts the callback of a flow this browser started", () => {
    const flow = createOAuthFlow(
      "discord",
      encodeOAuthState({ redirect: "/profile", link: true }),
    );
    expect(
      verifyOAuthFlow("discord", flow.nonce, serializeOAuthFlow(flow)),
    ).toEqual({ provider: "discord", link: true, redirect: "/profile" });
  });

  test("uses a fresh random nonce every time", () => {
    const a = createOAuthFlow("42", null);
    const b = createOAuthFlow("42", null);
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.nonce.length).toBeGreaterThanOrEqual(43);
  });

  test("rejects a callback started in another browser", () => {
    const victim = createOAuthFlow("google", "/courses");
    const attacker = createOAuthFlow("google", encodeOAuthState({ link: true }));
    // The attacker's state arrives with the victim's cookie.
    expect(
      verifyOAuthFlow("google", attacker.nonce, serializeOAuthFlow(victim)),
    ).toBeNull();
    // Or there is no flow cookie at all.
    expect(verifyOAuthFlow("google", attacker.nonce, undefined)).toBeNull();
  });

  test("ignores the old intent-in-state format", () => {
    const flow = createOAuthFlow("42", "/");
    expect(
      verifyOAuthFlow("42", encodeOAuthState({ link: true }), serializeOAuthFlow(flow)),
    ).toBeNull();
  });

  test("rejects a flow started for another provider", () => {
    const flow = createOAuthFlow("42", "/");
    expect(
      verifyOAuthFlow("discord", flow.nonce, serializeOAuthFlow(flow)),
    ).toBeNull();
  });

  test("rejects junk and short nonces", () => {
    for (const cookie of ["", "{", "null", "[]", '{"nonce":"x"}']) {
      expect(verifyOAuthFlow("42", "x", cookie)).toBeNull();
    }
    const short = { nonce: "abc", provider: "42", link: true, redirect: "/" };
    expect(verifyOAuthFlow("42", "abc", JSON.stringify(short))).toBeNull();
  });

  test("keeps the redirect on this site", () => {
    const flow = { ...createOAuthFlow("42", "/"), redirect: "//evil.example" };
    expect(
      verifyOAuthFlow("42", flow.nonce, JSON.stringify(flow))?.redirect,
    ).toBe("/");
    const link = createOAuthFlow("42", encodeOAuthState({ redirect: "https://evil.example", link: true }));
    expect(
      verifyOAuthFlow("42", link.nonce, serializeOAuthFlow(link))?.redirect,
    ).toBe("/");
  });
});
