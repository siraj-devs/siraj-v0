import { canonicalPhone } from "@/lib/phone";
import { findVerificationCode, hashVerificationCode } from "./code";
import type { IncomingMessage } from "./messages";

/** Time to come back and confirm, or to share a hidden number. */
export const FOLLOW_UP_TTL_MS = 30 * 60 * 1000;

export type VerificationStatus =
  | "pending"
  | "needs_contact"
  | "mismatch"
  | "taken"
  | "verified";

export type VerificationRequest = {
  memberId: number;
  codeHash: string;
  status: VerificationStatus;
  expiresAt: number;
  /** The number in the member's profile, as they wrote it. */
  profilePhone: string | null;
  /** Replaces a verified number once verified; null for the profile's own. */
  newPhone: string | null;
};

export type VerificationStore = {
  findByCodeHash(codeHash: string): Promise<VerificationRequest | null>;
  /** The latest request waiting for this sender to share their number. */
  findWaitingForContact(userId: string): Promise<VerificationRequest | null>;
  /** Verified on another member's account. */
  isVerifiedElsewhere(phone: string, memberId: number): Promise<boolean>;
  /** Saves `phone` as the member's verified number, unless it's taken. */
  saveVerifiedPhone(
    request: VerificationRequest,
    phone: string,
  ): Promise<"saved" | "taken">;
  update(
    request: VerificationRequest,
    change: {
      status: VerificationStatus;
      receivedPhone?: string;
      whatsappUserId?: string;
      expiresAt?: number;
    },
  ): Promise<void>;
};

export type VerificationResult =
  | "verified"
  | "mismatch"
  | "taken"
  | "invalid_code"
  | "request_number";

/**
 * Applies one received message and returns the result, or null when there is
 * nothing to do. Only `request_number` is answered on WhatsApp. Throws when
 * storage fails, so Meta delivers the message again; a repeat of a finished one
 * changes nothing.
 */
export async function handleVerificationMessage(
  message: IncomingMessage,
  store: VerificationStore,
  now: number,
): Promise<VerificationResult | null> {
  if (message.kind === "shared_number") {
    if (!message.userId || !message.phone) return null;
    const request = await store.findWaitingForContact(message.userId);
    if (!request || message.sentAt > request.expiresAt) return null;
    return applyPhone(request, message.phone, store, now);
  }

  const code = findVerificationCode(message.text);
  if (!code) return null;
  const request = await store.findByCodeHash(hashVerificationCode(code));
  if (!request) return "invalid_code";
  if (request.status !== "pending") return null;
  // When it was sent, not received: delivery can be late.
  if (message.sentAt > request.expiresAt) return "invalid_code";

  if (message.phone) return applyPhone(request, message.phone, store, now);
  if (!message.userId) return null;
  await store.update(request, {
    status: "needs_contact",
    whatsappUserId: message.userId,
    expiresAt: now + FOLLOW_UP_TTL_MS,
  });
  return "request_number";
}

async function applyPhone(
  request: VerificationRequest,
  phone: string,
  store: VerificationStore,
  now: number,
): Promise<VerificationResult> {
  if (await store.isVerifiedElsewhere(phone, request.memberId)) {
    await store.update(request, { status: "taken" });
    return "taken";
  }
  // A different number is never saved on its own: the member confirms it on
  // their profile, in case someone else sent the message.
  if ((request.newPhone ?? canonicalPhone(request.profilePhone)) !== phone) {
    await store.update(request, {
      status: "mismatch",
      receivedPhone: phone,
      expiresAt: now + FOLLOW_UP_TTL_MS,
    });
    return "mismatch";
  }
  return finishVerification(request, phone, store);
}

export async function finishVerification(
  request: VerificationRequest,
  phone: string,
  store: Pick<VerificationStore, "saveVerifiedPhone" | "update">,
): Promise<"verified" | "taken"> {
  // The member first: if the second write fails, a retry repeats both.
  const saved = await store.saveVerifiedPhone(request, phone);
  const status = saved === "taken" ? "taken" : "verified";
  await store.update(request, { status });
  return status;
}
