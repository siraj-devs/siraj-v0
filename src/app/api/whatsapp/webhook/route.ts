import env from "@/env";
import { sendReply } from "@/lib/whatsapp/client";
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
      const reply = await handleVerificationMessage(
        message,
        verificationStore,
        Date.now(),
      );
      // After responding: a slow reply must not make Meta send this again.
      if (reply && config) after(() => sendReply(config, reply, message));
    },
  });
}
