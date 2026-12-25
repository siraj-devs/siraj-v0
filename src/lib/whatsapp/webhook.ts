import { BodyTooLargeError, readBodyWithLimit } from "@/lib/request-body";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { parseIncomingMessages, type IncomingMessage } from "./messages";

/** Meta's documented maximum. */
export const WEBHOOK_MAX_BODY_BYTES = 3 * 1024 * 1024;

function reply(status: number, body: string | null = null) {
  return new Response(body, {
    status,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
  });
}

function sameSecret(a: string, b: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function signWebhookBody(appSecret: string, rawBody: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
}

/** Meta's one-time check that we own the address: echo its challenge. */
export function handleWebhookChallenge(
  request: Request,
  verifyToken: string | undefined,
): Response {
  if (!verifyToken) return reply(503);
  const params = new URL(request.url).searchParams;
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (
    params.get("hub.mode") !== "subscribe" ||
    !challenge ||
    !token ||
    !sameSecret(token, verifyToken)
  ) {
    return reply(403);
  }
  return reply(200, challenge);
}

/**
 * Received messages. There is no session: Meta's signature is the only
 * authentication. Anything but a 200 makes Meta send it again.
 */
export async function handleWebhookMessages(
  request: Request,
  deps: {
    config: { appSecret: string; phoneNumberId: string } | null;
    onMessage: (message: IncomingMessage) => Promise<void>;
  },
): Promise<Response> {
  if (!deps.config) return reply(503);

  let rawBody: string;
  try {
    rawBody = await readBodyWithLimit(request, WEBHOOK_MAX_BODY_BYTES);
  } catch (error) {
    return reply(error instanceof BodyTooLargeError ? 413 : 400);
  }

  const signature = request.headers.get("x-hub-signature-256");
  if (
    !signature ||
    !sameSecret(signature, signWebhookBody(deps.config.appSecret, rawBody))
  ) {
    console.warn("[whatsapp] rejected: invalid signature");
    return reply(401);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return reply(400);
  }

  try {
    for (const message of parseIncomingMessages(
      payload,
      deps.config.phoneNumberId,
    )) {
      await deps.onMessage(message);
    }
  } catch (error) {
    console.error("[whatsapp] failed to handle a message:", error);
    return reply(500);
  }
  return reply(200);
}
