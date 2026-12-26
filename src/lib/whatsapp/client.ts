import type { WhatsappConfig } from "./config";

const GRAPH_API = "https://graph.facebook.com/v27.0";

/** The JSON Meta expects to ask someone whose number is hidden to share it. */
export function buildNumberRequest(userId: string) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    // Not `to`: that needs the number we don't have.
    recipient: userId,
    type: "interactive",
    interactive: {
      type: "request_contact_info",
      body: {
        text: "رقمك مخفي عنا في واتساب. اضغط الزر أدناه لمشاركته معنا وإكمال التوثيق.",
      },
      action: { name: "request_contact_info" },
    },
  };
}

/**
 * The only message we send: Meta charges for each one, and the site already
 * shows every other result. Best effort: they can start again from the site.
 */
export async function requestHiddenNumber(
  config: WhatsappConfig,
  userId: string,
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
        body: JSON.stringify(buildNumberRequest(userId)),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (response.ok) return;
    const { error } = (await response.json().catch(() => ({}))) as {
      error?: { code?: number; message?: string };
    };
    console.error(
      `[whatsapp] number request failed: ${response.status}`,
      error?.code,
      error?.message,
    );
  } catch (error) {
    console.error("[whatsapp] number request failed:", error);
  }
}
