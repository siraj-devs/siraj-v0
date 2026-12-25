import { canonicalPhone } from "@/lib/phone";
import { z } from "zod";

/** A received WhatsApp message, reduced to what verification needs. */
export type IncomingMessage = {
  /** Sender's number as "+212…"; null when WhatsApp hides it. */
  phone: string | null;
  /** Sender's id for this business, sent even when the number is hidden. */
  userId: string | null;
  sentAt: number;
} & (
  | { kind: "text"; text: string }
  /** They tapped our "share my number" button; `phone` is that number. */
  | { kind: "shared_number" }
);

const envelopeSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      changes: z.array(z.object({ field: z.string(), value: z.unknown() })),
    }),
  ),
});

const valueSchema = z.object({
  metadata: z.object({ phone_number_id: z.string() }),
  messages: z.array(z.unknown()).optional(),
});

const baseSchema = z.object({
  from: z.string().optional(),
  from_user_id: z.string().optional(),
  timestamp: z.string().regex(/^\d{1,12}$/),
});

const textSchema = baseSchema.extend({
  type: z.literal("text"),
  text: z.object({ body: z.string() }),
});

/**
 * `origin: "contact_request"` marks our button. Any other contact card is one
 * the sender picked, so it could be someone else's number.
 */
const sharedNumberSchema = baseSchema.extend({
  type: z.literal("contacts"),
  contacts: z
    .array(
      z.object({
        origin: z.literal("contact_request"),
        phones: z
          .array(
            z.object({
              phone: z.string().optional(),
              wa_id: z.string().optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

/** WhatsApp sends numbers in full, without a +: "212612345678". */
function senderPhone(number: string | undefined): string | null {
  return number ? canonicalPhone(`+${number}`) : null;
}

function parseMessage(raw: unknown): IncomingMessage | null {
  const text = textSchema.safeParse(raw);
  if (text.success) {
    const { from, from_user_id, timestamp, text: body } = text.data;
    return {
      kind: "text",
      text: body.body,
      phone: senderPhone(from),
      userId: from_user_id ?? null,
      sentAt: Number(timestamp) * 1000,
    };
  }

  const shared = sharedNumberSchema.safeParse(raw);
  if (shared.success) {
    const { from_user_id, timestamp, contacts } = shared.data;
    const number = contacts[0]?.phones[0];
    return {
      kind: "shared_number",
      phone: senderPhone(number?.wa_id ?? number?.phone),
      userId: from_user_id ?? null,
      sentAt: Number(timestamp) * 1000,
    };
  }
  return null;
}

/**
 * Messages sent to our number. Everything else (delivery statuses, images,
 * other numbers in the same Meta app) is skipped, not an error: Meta would
 * keep retrying it for days.
 */
export function parseIncomingMessages(
  payload: unknown,
  phoneNumberId: string,
): IncomingMessage[] {
  const envelope = envelopeSchema.safeParse(payload);
  if (!envelope.success) return [];

  return envelope.data.entry
    .flatMap((entry) => entry.changes)
    .filter((change) => change.field === "messages")
    .flatMap((change) => {
      const value = valueSchema.safeParse(change.value);
      if (
        !value.success ||
        value.data.metadata.phone_number_id !== phoneNumberId
      ) {
        return [];
      }
      return (value.data.messages ?? [])
        .map(parseMessage)
        .filter((message) => message != null);
    });
}
