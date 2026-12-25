import { describe, expect, it } from "bun:test";
import { buildReply } from "./client";
import { parseIncomingMessages, type IncomingMessage } from "./messages";
import {
  WEBHOOK_MAX_BODY_BYTES,
  handleWebhookChallenge,
  handleWebhookMessages,
  signWebhookBody,
} from "./webhook";

const config = { appSecret: "app-secret", phoneNumberId: "106540352242922" };
const TOKEN = "a-long-verify-token";

function payload(messages: unknown[], phoneNumberId = config.phoneNumberId) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "102290129340398",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: {
                display_phone_number: "15550783881",
                phone_number_id: phoneNumberId,
              },
              contacts: [{ profile: { name: "أحمد" }, user_id: "MA.1" }],
              messages,
            },
          },
        ],
      },
    ],
  };
}

const textMessage = {
  from: "212612345678",
  from_user_id: "MA.1",
  id: "wamid.1",
  timestamp: "1800000000",
  type: "text",
  text: { body: "SIRAJ-K7M4QX9P" },
};

function post(body: string, signature?: string) {
  return new Request("http://localhost/api/whatsapp/webhook", {
    method: "POST",
    body,
    headers: signature ? { "X-Hub-Signature-256": signature } : {},
  });
}

async function deliver(
  body: string,
  signature?: string,
  onMessage?: () => Promise<void>,
) {
  const received: IncomingMessage[] = [];
  const response = await handleWebhookMessages(post(body, signature), {
    config,
    onMessage:
      onMessage ??
      (async (message) => {
        received.push(message);
      }),
  });
  return { status: response.status, received };
}

describe("parseIncomingMessages", () => {
  const parse = (messages: unknown[], id?: string) =>
    parseIncomingMessages(payload(messages, id), config.phoneNumberId);

  it("reads a text message", () => {
    expect(parse([textMessage])).toEqual([
      {
        kind: "text",
        text: "SIRAJ-K7M4QX9P",
        phone: "+212612345678",
        userId: "MA.1",
        sentAt: 1_800_000_000_000,
      },
    ]);
  });

  it("reads a text message with a hidden number", () => {
    expect(parse([{ ...textMessage, from: undefined }])[0]).toMatchObject({
      phone: null,
      userId: "MA.1",
    });
  });

  it("trusts only a number shared through our button", () => {
    const shared = (origin?: string) => ({
      from_user_id: "MA.1",
      timestamp: "1800000000",
      type: "contacts",
      contacts: [
        {
          origin,
          phones: [{ phone: "+212 612-345678", wa_id: "212612345678" }],
        },
      ],
    });
    expect(parse([shared("contact_request")])).toMatchObject([
      { kind: "shared_number", phone: "+212612345678", userId: "MA.1" },
    ]);
    expect(parse([shared("other"), shared()])).toEqual([]);
  });

  it("skips other numbers, other types and junk without losing the rest", () => {
    expect(parse([textMessage], "999")).toEqual([]);
    expect(
      parse([{ type: "image", timestamp: "1" }, null, textMessage]),
    ).toHaveLength(1);
    for (const junk of [null, [], "x", { object: "page", entry: [] }]) {
      expect(parseIncomingMessages(junk, config.phoneNumberId)).toEqual([]);
    }
  });
});

describe("handleWebhookMessages", () => {
  const body = JSON.stringify(payload([textMessage]));
  const signature = signWebhookBody(config.appSecret, body);

  it("accepts Meta's signature", async () => {
    const { status, received } = await deliver(body, signature);
    expect(status).toBe(200);
    expect(received).toHaveLength(1);
  });

  it("rejects a missing, wrong or mismatched signature", async () => {
    for (const bad of [
      undefined,
      "sha256=",
      signature.replace("sha256=", ""),
      signWebhookBody("other-secret", body),
      signWebhookBody(config.appSecret, `${body} `),
    ]) {
      const { status, received } = await deliver(body, bad);
      expect(status).toBe(401);
      expect(received).toEqual([]);
    }
  });

  it("asks for another delivery when handling fails", async () => {
    const { status } = await deliver(body, signature, async () => {
      throw new Error("database down");
    });
    expect(status).toBe(500);
  });

  it("rejects oversized and invalid bodies", async () => {
    const big = "x".repeat(WEBHOOK_MAX_BODY_BYTES + 1);
    expect((await deliver(big, signature)).status).toBe(413);
    const invalid = "{";
    const signed = signWebhookBody(config.appSecret, invalid);
    expect((await deliver(invalid, signed)).status).toBe(400);
  });

  it("is off until configured", async () => {
    const response = await handleWebhookMessages(post(body, signature), {
      config: null,
      onMessage: async () => {},
    });
    expect(response.status).toBe(503);
  });
});

describe("handleWebhookChallenge", () => {
  const challenge = (query: string, token: string | undefined = TOKEN) =>
    handleWebhookChallenge(
      new Request(`http://localhost/api/whatsapp/webhook?${query}`),
      token,
    );

  it("echoes the challenge only for our token", async () => {
    const ok = challenge(
      `hub.mode=subscribe&hub.verify_token=${TOKEN}&hub.challenge=1158201444`,
    );
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("1158201444");

    for (const query of [
      "hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1",
      `hub.verify_token=${TOKEN}&hub.challenge=1`,
      `hub.mode=subscribe&hub.verify_token=${TOKEN}`,
      "",
    ]) {
      expect(challenge(query).status).toBe(403);
    }
  });
});

describe("buildReply", () => {
  it("answers the number when known, otherwise the WhatsApp id", () => {
    expect(
      buildReply("verified", { phone: "+212612345678", userId: "MA.1" }),
    ).toMatchObject({ to: "212612345678", type: "text" });

    const request = buildReply("request_number", {
      phone: null,
      userId: "MA.1",
    });
    expect(request).toMatchObject({
      recipient: "MA.1",
      interactive: { type: "request_contact_info" },
    });
    expect(request).not.toHaveProperty("to");
  });
});
