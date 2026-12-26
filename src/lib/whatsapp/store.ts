import { createClient } from "@/lib/supabase/server";
import type {
  VerificationRequest,
  VerificationStatus,
  VerificationStore,
} from "./verification";

const COLUMNS =
  "member_id, code_hash, status, received_phone, new_phone, expires_at, members(phone)";

type Row = {
  member_id: number;
  code_hash: string;
  status: VerificationStatus;
  received_phone: string | null;
  new_phone: string | null;
  expires_at: string;
  members: { phone: string | null } | null;
};

export type StoredVerification = VerificationRequest & {
  receivedPhone: string | null;
};

function toRequest(data: unknown): StoredVerification | null {
  if (!data) return null;
  const row = data as Row;
  return {
    memberId: row.member_id,
    codeHash: row.code_hash,
    status: row.status,
    receivedPhone: row.received_phone,
    expiresAt: Date.parse(row.expires_at),
    profilePhone: row.members?.phone ?? null,
    newPhone: row.new_phone,
  };
}

/** Every method throws on a database error. */
export const verificationStore = {
  async start(
    memberId: number,
    request: { codeHash: string; newPhone: string | null; expiresAt: number },
  ) {
    const supabase = await createClient();
    const { error } = await supabase.from("phone_verifications").upsert({
      member_id: memberId,
      code_hash: request.codeHash,
      status: "pending",
      received_phone: null,
      new_phone: request.newPhone,
      whatsapp_user_id: null,
      expires_at: new Date(request.expiresAt).toISOString(),
      created_at: new Date().toISOString(),
    });
    if (error) throw error;
  },

  async cancel(memberId: number) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("phone_verifications")
      .delete()
      .eq("member_id", memberId);
    if (error) throw error;
  },

  async findByMember(memberId: number) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("phone_verifications")
      .select(COLUMNS)
      .eq("member_id", memberId)
      .maybeSingle();
    if (error) throw error;
    return toRequest(data);
  },

  async findByCodeHash(codeHash: string) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("phone_verifications")
      .select(COLUMNS)
      .eq("code_hash", codeHash)
      .maybeSingle();
    if (error) throw error;
    return toRequest(data);
  },

  async findWaitingForContact(userId: string) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("phone_verifications")
      .select(COLUMNS)
      .eq("whatsapp_user_id", userId)
      .eq("status", "needs_contact")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return toRequest(data);
  },

  async isVerifiedElsewhere(phone: string, memberId: number) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("members")
      .select("id")
      .eq("phone", phone)
      .not("phone_verified_at", "is", null)
      .neq("id", memberId)
      .limit(1);
    if (error) throw error;
    return data.length > 0;
  },

  async saveVerifiedPhone(request: VerificationRequest, phone: string) {
    const supabase = await createClient();
    const update = supabase
      .from("members")
      .update({
        phone,
        phone_verified_at: new Date().toISOString(),
        phone_verified_by: null,
      })
      .eq("id", request.memberId);
    // Only if the profile still has the number this was decided on.
    const { data, error } = await (
      request.profilePhone == null
        ? update.is("phone", null)
        : update.eq("phone", request.profilePhone)
    ).select("id");
    if (error?.code === "23505") return "taken" as const;
    if (error) throw error;
    if (data.length === 0) throw new Error("the profile's phone just changed");
    return "saved" as const;
  },

  async update(
    request: VerificationRequest,
    change: Parameters<VerificationStore["update"]>[1],
  ) {
    const supabase = await createClient();
    const { error } = await supabase
      .from("phone_verifications")
      .update({
        status: change.status,
        ...(change.receivedPhone && { received_phone: change.receivedPhone }),
        ...(change.whatsappUserId && {
          whatsapp_user_id: change.whatsappUserId,
        }),
        ...(change.expiresAt && {
          expires_at: new Date(change.expiresAt).toISOString(),
        }),
      })
      .eq("member_id", request.memberId)
      // Not a newer request the member has started meanwhile.
      .eq("code_hash", request.codeHash);
    if (error) throw error;
  },
} satisfies VerificationStore & Record<string, unknown>;
