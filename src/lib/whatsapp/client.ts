import type { WhatsappConfig } from "./config";
import type { IncomingMessage } from "./messages";
import type { VerificationReply } from "./verification";

const GRAPH_API = "https://graph.facebook.com/v27.0";

const REPLY_TEXT: Record<VerificationReply, string> = {
  verified: "تم توثيق رقمك في سراج. يمكنك العودة إلى ملفك.",
  mismatch:
    "هذا ليس الرقم الذي تريد توثيقه. ارجع إلى ملفك في سراج لإكمال التوثيق.",
  taken: "هذا الرقم موثّق في حساب آخر على سراج. تواصل مع إدارة النادي.",
  invalid_code:
    "هذا الرمز غير صالح أو انتهت مدته. اطلب رمزاً جديداً من ملفك في سراج.",
  request_number:
    "رقمك مخفي عنا في واتساب. اضغط الزر أدناه لمشاركته معنا وإكمال التوثيق.",
};

/** The JSON Meta expects for a reply to `message`. */
export function buildReply(
  reply: VerificationReply,
  message: Pick<IncomingMessage, "phone" | "userId">,
) {
  const body = REPLY_TEXT[reply];
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    // `recipient` reaches people whose number is hidden.
    ...(message.phone
      ? { to: message.phone.slice(1) }
      : { recipient: message.userId }),
    ...(reply === "request_number"
      ? {
          type: "interactive",
          interactive: {
            type: "request_contact_info",
            body: { text: body },
            action: { name: "request_contact_info" },
          },
        }
      : { type: "text", text: { body } }),
  };
}

/** Best effort: the profile page shows the result even if this fails. */
export async function sendReply(
  config: WhatsappConfig,
  reply: VerificationReply,
  message: Pick<IncomingMessage, "phone" | "userId">,
): Promise<void> {
  try {
    const response = await fetch(
      `${GRAPH_API}/${config.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(buildReply(reply, message)),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.ok) return;
    const { error } = (await response.json().catch(() => ({}))) as {
      error?: { code?: number; message?: string };
    };
    console.error(
      `[whatsapp] reply "${reply}" failed: ${response.status}`,
      error?.code,
      error?.message,
    );
  } catch (error) {
    console.error(`[whatsapp] reply "${reply}" failed:`, error);
  }
}
