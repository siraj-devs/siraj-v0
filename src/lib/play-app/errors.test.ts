import { describe, expect, it } from "bun:test";
import { classifyLaunchError, PlayAppError } from "./errors";

const http = (status: number) => new PlayAppError(`HTTP ${status}`, "http", status);

describe("classifyLaunchError", () => {
  it("treats 422 as a definite failure that needs a new idempotency key", () => {
    expect(classifyLaunchError(http(422))).toMatchObject({
      code: "idempotency_conflict",
      reuseKey: false,
    });
  });

  it("treats 401 as a definite failure with an admin hint, without leaking the secret", () => {
    const failure = classifyLaunchError(http(401));
    expect(failure).toMatchObject({ code: "unauthorized", reuseKey: false });
    expect(failure.message).toContain("PLAY_APP_SHARED_SECRET");
  });

  it("reuses the key when the response may have been lost", () => {
    for (const error of [
      new PlayAppError("timeout", "timeout"),
      new PlayAppError("down", "network"),
      http(500),
      http(503),
    ]) {
      expect(classifyLaunchError(error).reuseKey).toBe(true);
    }
  });

  it("uses a new key after other definite failures", () => {
    for (const error of [
      http(400),
      http(404),
      new PlayAppError("bad body", "invalid_response"),
      new PlayAppError("missing env", "config"),
      new Error("unexpected"),
    ]) {
      expect(classifyLaunchError(error).reuseKey).toBe(false);
    }
  });
});
