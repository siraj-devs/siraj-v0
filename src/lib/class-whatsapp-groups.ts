import type { MemberGender } from "@/lib/profile-fields";
import { createClient } from "@/lib/supabase/server";
import {
  EMPTY_WHATSAPP_LINKS,
  type ClassWhatsappLinks,
} from "@/lib/whatsapp-group-link";

/**
 * Invite links by class id, for course managers only. Callers must check
 * edit access; learner pages use `getClassIdsWithWhatsappGroup` instead.
 */
export async function getClassWhatsappLinks(
  classIds: number[],
): Promise<Record<number, ClassWhatsappLinks>> {
  if (classIds.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_whatsapp_groups")
    .select("class_id, gender, invite_url")
    .in("class_id", classIds);

  // Throw: an empty form here could make a manager overwrite saved links.
  if (error) {
    console.error("Error fetching class WhatsApp links:", error);
    throw new Error("تعذر تحميل روابط واتساب");
  }

  const links: Record<number, ClassWhatsappLinks> = {};
  for (const row of data ?? []) {
    const classId = row.class_id as number;
    links[classId] = {
      ...(links[classId] ?? EMPTY_WHATSAPP_LINKS),
      [row.gender as MemberGender]: row.invite_url as string,
    };
  }
  return links;
}

/** Which of these classes have a group for this gender. Never the link. */
export async function getClassIdsWithWhatsappGroup(
  classIds: number[],
  gender: MemberGender | null,
): Promise<Set<number>> {
  if (classIds.length === 0 || !gender) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_whatsapp_groups")
    .select("class_id")
    .eq("gender", gender)
    .in("class_id", classIds);

  if (error) {
    console.error("Error fetching class WhatsApp groups:", error);
    return new Set();
  }
  return new Set((data ?? []).map((row) => row.class_id as number));
}

/** The invite link to redirect an enrolled member to. */
export async function getWhatsappInviteUrl(
  classId: number,
  gender: MemberGender,
): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("class_whatsapp_groups")
    .select("invite_url")
    .eq("class_id", classId)
    .eq("gender", gender)
    .maybeSingle();

  if (error) console.error("Error fetching WhatsApp invite link:", error);
  return (data?.invite_url as string | undefined) ?? null;
}
