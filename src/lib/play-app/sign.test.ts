import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import {
  SIGNATURE_MAX_SKEW_MS,
  signPlayAppRequest,
  verifyPlayAppSignature,
} from "./sign";

const secret = "x".repeat(32);
const body = '{"hello":"world"}';
const now = 1_764_000_000_000;
const timestamp = String(now);

describe("play app signature", () => {
  it("is hex(HMAC_SHA256(secret, `${timestamp}.${body}`)), same as siraj-play", () => {
    const expected = createHmac("sha256", secret)
      .update(`${timestamp}.${body}`)
      .digest("hex");
    expect(signPlayAppRequest(secret, timestamp, body)).toBe(expected);
  });

  it("accepts a valid signature (case-insensitive hex)", () => {
    const signature = signPlayAppRequest(secret, timestamp, body);
    const verify = (sig: string) =>
      verifyPlayAppSignature({ secret, timestamp, rawBody: body, signature: sig, now });
    expect(verify(signature)).toBe(true);
    expect(verify(signature.toUpperCase())).toBe(true);
  });

  it("rejects a tampered body, wrong secret, or malformed headers", () => {
    const signature = signPlayAppRequest(secret, timestamp, body);
    const verify = (
      overrides: Partial<Parameters<typeof verifyPlayAppSignature>[0]>,
    ) =>
      verifyPlayAppSignature({
        secret,
        timestamp,
        rawBody: body,
        signature,
        now,
        ...overrides,
      });
    expect(verify({ rawBody: `${body} ` })).toBe(false);
    expect(verify({ secret: "y".repeat(32) })).toBe(false);
    expect(verify({ signature: "abc" })).toBe(false);
    expect(verify({ signature: null })).toBe(false);
    expect(verify({ timestamp: null })).toBe(false);
    expect(verify({ timestamp: "12.5" })).toBe(false);
  });

  it("rejects timestamps outside the 5 minute window", () => {
    const at = (offset: number) => {
      const ts = String(now + offset);
      return verifyPlayAppSignature({
        secret,
        timestamp: ts,
        rawBody: body,
        signature: signPlayAppRequest(secret, ts, body),
        now,
      });
    };
    expect(at(SIGNATURE_MAX_SKEW_MS)).toBe(true);
    expect(at(-SIGNATURE_MAX_SKEW_MS)).toBe(true);
    expect(at(SIGNATURE_MAX_SKEW_MS + 1)).toBe(false);
    expect(at(-SIGNATURE_MAX_SKEW_MS - 1)).toBe(false);
  });
});
