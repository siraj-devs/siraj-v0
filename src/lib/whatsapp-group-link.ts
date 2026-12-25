import type { MemberGender } from "@/lib/profile-fields";

/** Invite link of each group in a class; empty string when not set. */
export type ClassWhatsappLinks = Record<MemberGender, string>;

export const EMPTY_WHATSAPP_LINKS: ClassWhatsappLinks = {
  male: "",
  female: "",
};

/**
 * Clean invite link (`https://chat.whatsapp.com/<code>`) from what a manager
 * pasted, dropping tracking parameters. Null when it is not a group invite.
 */
export function parseWhatsappGroupLink(value: string): string | null {
  const text = value.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.host !== "chat.whatsapp.com") return null;
  const code = /^\/(?:invite\/)?([A-Za-z0-9_-]{10,})\/?$/.exec(url.pathname);
  return code ? `https://chat.whatsapp.com/${code[1]}` : null;
}
