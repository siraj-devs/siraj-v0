import env from "@/env";
import type { AppMember } from "@/lib/members";

export type WhatsappConfig = {
  /** The club's number, as members see it. */
  number: string;
  phoneNumberId: string;
  accessToken: string;
  appSecret: string;
};

/** Null until every value is set; verification then stays hidden. */
export function getWhatsappConfig(): WhatsappConfig | null {
  const {
    WHATSAPP_NUMBER: number,
    WHATSAPP_PHONE_NUMBER_ID: phoneNumberId,
    WHATSAPP_ACCESS_TOKEN: accessToken,
    WHATSAPP_APP_SECRET: appSecret,
    WHATSAPP_VERIFY_TOKEN: verifyToken,
  } = env;
  if (!number || !phoneNumberId || !accessToken || !appSecret || !verifyToken) {
    return null;
  }
  return { number, phoneNumberId, accessToken, appSecret };
}

/**
 * Whether this member must verify their number before joining a class or its
 * WhatsApp group. Never while verification is off: nobody could do it.
 */
export function needsPhoneVerification(
  member: Pick<AppMember, "phone_verified_at">,
): boolean {
  return !member.phone_verified_at && getWhatsappConfig() != null;
}
