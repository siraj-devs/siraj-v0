import env from "@/env";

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
