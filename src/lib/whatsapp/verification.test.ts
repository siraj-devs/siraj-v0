import { canonicalPhone } from "@/lib/phone";
import { beforeEach, describe, expect, it } from "bun:test";
import {
  CODE_TTL_MS,
  createVerificationCode,
  findVerificationCode,
  hashVerificationCode,
  verificationMessage,
} from "./code";
import type { IncomingMessage } from "./messages";
import {
  FOLLOW_UP_TTL_MS,
  finishVerification,
  handleVerificationMessage,
  type VerificationRequest,
  type VerificationStore,
} from "./verification";

const NOW = 1_800_000_000_000;
const CODE = "K7M4QX9P";

type Stored = VerificationRequest & { receivedPhone?: string; user?: string };

function memoryStore(
  profilePhone: string | null = "0612345678",
  newPhone: string | null = null,
) {
  const request: Stored = {
    memberId: 1,
    codeHash: hashVerificationCode(CODE),
    status: "pending",
    expiresAt: NOW + CODE_TTL_MS,
    profilePhone,
    newPhone,
  };
  const verifiedElsewhere = new Set<string>();
  const saved: string[] = [];
  const store: VerificationStore = {
    async findByCodeHash(hash) {
      return hash === request.codeHash ? { ...request } : null;
    },
    async findWaitingForContact(user) {
      return request.status === "needs_contact" && request.user === user
        ? { ...request }
        : null;
    },
    async isVerifiedElsewhere(phone) {
      return verifiedElsewhere.has(phone);
    },
    async saveVerifiedPhone(_request, phone) {
      saved.push(phone);
      return "saved";
    },
    async update(_request, change) {
      request.status = change.status;
      request.receivedPhone = change.receivedPhone ?? request.receivedPhone;
      request.user = change.whatsappUserId ?? request.user;
      request.expiresAt = change.expiresAt ?? request.expiresAt;
    },
  };
  return { store, request, verifiedElsewhere, saved };
}

function text(
  overrides: Partial<Extract<IncomingMessage, { kind: "text" }>> = {},
): IncomingMessage {
  return {
    kind: "text",
    text: verificationMessage(CODE),
    phone: "+212612345678",
    userId: "MA.1",
    sentAt: NOW,
    ...overrides,
  };
}

describe("codes", () => {
  it("round-trips through the ready-made message", () => {
    for (let i = 0; i < 200; i++) {
      const code = createVerificationCode();
      expect(findVerificationCode(verificationMessage(code))).toBe(code);
    }
  });

  it("accepts lower case and text around it", () => {
    expect(findVerificationCode("مرحبا siraj-k7m4qx9p شكرا")).toBe(CODE);
  });

  it("ignores ordinary messages and malformed codes", () => {
    for (const message of [
      "السلام عليكم، متى تبدأ الدورة؟",
      "SIRAJ-K7M4",
      "SIRAJ-K7M4QX9PA",
      "SIRAJ-K7M4QX90",
      "K7M4QX9P",
    ]) {
      expect(findVerificationCode(message)).toBeNull();
    }
  });
});

describe("handleVerificationMessage", () => {
  let ctx: ReturnType<typeof memoryStore>;
  const handle = (message: IncomingMessage) =>
    handleVerificationMessage(message, ctx.store, NOW);

  beforeEach(() => {
    ctx = memoryStore();
  });

  it("verifies when the sender has the profile's number, however written", async () => {
    for (const phone of ["0612345678", "+212 612-345-678", "00212612345678"]) {
      ctx = memoryStore(phone);
      expect(await handle(text())).toBe("verified");
      expect(ctx.saved).toEqual(["+212612345678"]);
      expect(ctx.request.status).toBe("verified");
    }
  });

  it("never saves a different number by itself", async () => {
    expect(await handle(text({ phone: "+212699999999" }))).toBe("mismatch");
    expect(ctx.saved).toEqual([]);
    expect(ctx.request).toMatchObject({
      status: "mismatch",
      receivedPhone: "+212699999999",
      expiresAt: NOW + FOLLOW_UP_TTL_MS,
    });
  });

  it("refuses a number verified on another account", async () => {
    ctx.verifiedElsewhere.add("+212612345678");
    expect(await handle(text())).toBe("taken");
    expect(ctx.saved).toEqual([]);
    expect(ctx.request.status).toBe("taken");
  });

  it("does nothing when Meta delivers the same message again", async () => {
    await handle(text());
    expect(await handle(text())).toBeNull();
    expect(ctx.saved).toHaveLength(1);
  });

  it("can't be reused from another phone after a mismatch", async () => {
    await handle(text({ phone: "+212699999999" }));
    expect(await handle(text({ phone: "+212688888888" }))).toBeNull();
    expect(ctx.request.receivedPhone).toBe("+212699999999");
  });

  it("goes by when the message was sent, not when it arrived", async () => {
    const late = NOW + CODE_TTL_MS + 60_000;
    expect(
      await handleVerificationMessage(text({ sentAt: NOW }), ctx.store, late),
    ).toBe("verified");

    ctx = memoryStore();
    expect(await handle(text({ sentAt: late }))).toBe("invalid_code");
    expect(ctx.saved).toEqual([]);
  });

  it("answers an unknown code but stays silent on other messages", async () => {
    expect(await handle(text({ text: "SIRAJ-AAAAAAAA" }))).toBe("invalid_code");
    expect(await handle(text({ text: "شكراً لكم" }))).toBeNull();
    expect(ctx.request.status).toBe("pending");
  });

  it("replaces a verified number only with the new one", async () => {
    const current = "+212612345678";
    const next = "+212677777777";

    ctx = memoryStore(current, next);
    expect(await handle(text({ phone: next }))).toBe("verified");
    expect(ctx.saved).toEqual([next]);

    // Sent from the old number, or from a third one: nothing is saved.
    for (const phone of [current, "+212699999999"]) {
      ctx = memoryStore(current, next);
      expect(await handle(text({ phone }))).toBe("mismatch");
      expect(ctx.saved).toEqual([]);
      expect(ctx.request.receivedPhone).toBe(phone);
    }
  });

  it("asks for a hidden number, then verifies the one they share", async () => {
    expect(await handle(text({ phone: null }))).toBe("request_number");
    expect(ctx.request).toMatchObject({
      status: "needs_contact",
      user: "MA.1",
    });

    const shared: IncomingMessage = {
      kind: "shared_number",
      phone: "+212612345678",
      userId: "MA.1",
      sentAt: NOW + 1000,
    };
    expect(await handle({ ...shared, userId: "MA.2" })).toBeNull();
    expect(await handle(shared)).toBe("verified");
    expect(ctx.saved).toEqual(["+212612345678"]);
  });

  it("ignores a shared number nobody asked for", async () => {
    expect(
      await handle({
        kind: "shared_number",
        phone: "+212612345678",
        userId: "MA.1",
        sentAt: NOW,
      }),
    ).toBeNull();
    expect(ctx.saved).toEqual([]);
  });

  it("finishes on a retry when the first attempt failed halfway", async () => {
    const update = ctx.store.update;
    ctx.store.update = async () => {
      throw new Error("database down");
    };
    expect(handle(text())).rejects.toThrow("database down");
    ctx.store.update = update;
    expect(await handle(text())).toBe("verified");
  });
});

it("finishVerification reports a number taken at the last moment", async () => {
  const { store, request } = memoryStore();
  store.saveVerifiedPhone = async () => "taken";
  expect(
    await finishVerification(request, canonicalPhone("0612345678")!, store),
  ).toBe("taken");
  expect(request.status).toBe("taken");
});
