import env from "@/env";
import { requestHiddenNumber } from "@/lib/whatsapp/client";
import { getWhatsappConfig } from "@/lib/whatsapp/config";
import { verificationStore } from "@/lib/whatsapp/store";
import { handleVerificationMessage } from "@/lib/whatsapp/verification";
import {
  handleWebhookChallenge,
  handleWebhookMessages,
} from "@/lib/whatsapp/webhook";
import { after } from "next/server";

/**
 * Meta's WhatsApp webhook. Outside `proxy.ts` (its matcher skips `/api`);
 * messages are authenticated by Meta's signature. See docs/WHATSAPP.md.
 */
export function GET(request: Request) {
  return handleWebhookChallenge(request, env.WHATSAPP_VERIFY_TOKEN);
}

export async function POST(request: Request) {
  const config = getWhatsappConfig();
  return handleWebhookMessages(request, {
    config,
    async onMessage(message) {
      const result = await handleVerificationMessage(
        message,
        verificationStore,
        Date.now(),
      );
      const { userId } = message;
      if (result === "request_number" && userId && config) {
        // After responding: a slow call must not make Meta send this again.
        after(() => requestHiddenNumber(config, userId));
      }
    },
  });
}
