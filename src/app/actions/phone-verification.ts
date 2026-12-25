"use server";

import { getMemberForSession } from "@/lib/members";
import {
  INVALID_PHONE_MESSAGE,
  canonicalPhone,
  isValidPhone,
  samePhone,
  whatsappUrl,
} from "@/lib/phone";
import { getSession } from "@/lib/session";
import {
  CODE_TTL_MS,
  createVerificationCode,
  hashVerificationCode,
  verificationMessage,
} from "@/lib/whatsapp/code";
import { getWhatsappConfig } from "@/lib/whatsapp/config";
import { verificationStore } from "@/lib/whatsapp/store";
import { finishVerification } from "@/lib/whatsapp/verification";
import { revalidatePath } from "next/cache";

export type PhoneVerificationState =
  | { status: "none" }
  /** `newPhone` is set while replacing a number that is already verified. */
  | {
      status: "pending" | "needs_contact" | "taken";
      newPhone: string | null;
    }
  /** The code came from `phone`, not from the number being verified. */
  | { status: "mismatch"; phone: string; newPhone: string | null }
  | { status: "verified"; phone: string };

type Failure = { success: false; error: string };

const UNEXPECTED: Failure = { success: false, error: "حدث خطأ غير متوقع" };

function revalidatePhone() {
  revalidatePath("/profile");
  revalidatePath("/dashboard/members");
}

async function getCurrentMember() {
  return getMemberForSession(await getSession());
}

/** Whether the club's WhatsApp number is connected. */
export async function isPhoneVerificationAvailable(): Promise<boolean> {
  return getWhatsappConfig() != null;
}

/** The signed-in member's own progress; polled while they are in WhatsApp. */
export async function getMyPhoneVerification(): Promise<PhoneVerificationState> {
  const member = await getCurrentMember();
  if (!member) return { status: "none" };
  const settled: PhoneVerificationState =
    member.phone_verified_at && member.phone
      ? { status: "verified", phone: member.phone }
      : { status: "none" };

  const request = await verificationStore.findByMember(member.id);
  if (
    !request ||
    request.status === "verified" ||
    request.expiresAt < Date.now() ||
    // Left over from before the profile's own number was verified.
    (settled.status === "verified" && !request.newPhone)
  ) {
    return settled;
  }
  const { status, newPhone, receivedPhone } = request;
  if (status !== "mismatch") return { status, newPhone };
  return receivedPhone ? { status, phone: receivedPhone, newPhone } : settled;
}

/**
 * Creates a new code (replacing any earlier one) and the message to send.
 * `newPhone` replaces a verified number, which stays until then; it is ignored
 * when the profile's own number isn't verified yet.
 */
export async function startPhoneVerification(newPhone?: string): Promise<
  | {
      success: true;
      url: string;
      message: string;
      clubNumber: string;
      expiresAt: number;
    }
  | Failure
> {
  try {
    const member = await getCurrentMember();
    if (!member) return { success: false, error: "يجب تسجيل الدخول أولاً" };
    const replacing = member.phone_verified_at != null;
    const target = (replacing ? newPhone : member.phone) ?? "";
    if (replacing && (!target || samePhone(target, member.phone))) {
      return { success: false, error: "رقمك موثّق بالفعل" };
    }
    if (!isValidPhone(target)) {
      return { success: false, error: INVALID_PHONE_MESSAGE };
    }

    const config = getWhatsappConfig();
    const code = createVerificationCode();
    const message = verificationMessage(code);
    const url = whatsappUrl(config?.number, message);
    if (!config || !url) {
      return { success: false, error: "التوثيق عبر واتساب غير متاح حالياً" };
    }

    const expiresAt = Date.now() + CODE_TTL_MS;
    await verificationStore.start(member.id, {
      codeHash: hashVerificationCode(code),
      newPhone: replacing ? canonicalPhone(target) : null,
      expiresAt,
    });
    return {
      success: true,
      url,
      message,
      clubNumber: canonicalPhone(config.number) ?? config.number,
      expiresAt,
    };
  } catch (error) {
    console.error("Error starting phone verification:", error);
    return UNEXPECTED;
  }
}

/** Drops the request: the profile keeps its number. */
export async function cancelPhoneVerification(): Promise<
  { success: true } | Failure
> {
  try {
    const member = await getCurrentMember();
    if (!member) return { success: false, error: "يجب تسجيل الدخول أولاً" };
    await verificationStore.cancel(member.id);
    return { success: true };
  } catch (error) {
    console.error("Error cancelling phone verification:", error);
    return UNEXPECTED;
  }
}

/** Switches the profile to the number the code came from. */
export async function confirmReceivedPhone(): Promise<
  { success: true; phone: string } | Failure
> {
  try {
    const member = await getCurrentMember();
    if (!member) return { success: false, error: "يجب تسجيل الدخول أولاً" };

    // Read from our record, never from the browser.
    const request = await verificationStore.findByMember(member.id);
    if (
      request?.status !== "mismatch" ||
      !request.receivedPhone ||
      request.expiresAt < Date.now()
    ) {
      return { success: false, error: "انتهت المهلة. اطلب رمزاً جديداً." };
    }

    const phone = request.receivedPhone;
    const result = await finishVerification(request, phone, verificationStore);
    if (result === "taken") {
      return { success: false, error: "هذا الرقم موثّق في حساب آخر" };
    }
    revalidatePhone();
    return { success: true, phone };
  } catch (error) {
    console.error("Error confirming received phone:", error);
    return UNEXPECTED;
  }
}
