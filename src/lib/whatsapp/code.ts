import { createHash, randomInt } from "node:crypto";

/** How long a code can be sent for. */
export const CODE_TTL_MS = 10 * 60 * 1000;

/** No 0/O or 1/I/L, in case someone types it by hand. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_LENGTH = 8;
const CODE_PATTERN = new RegExp(
  `(?<![A-Z0-9])SIRAJ-([${ALPHABET}]{${CODE_LENGTH}})(?![A-Z0-9])`,
  "i",
);

export function createVerificationCode(): string {
  return Array.from(
    { length: CODE_LENGTH },
    () => ALPHABET[randomInt(ALPHABET.length)],
  ).join("");
}

export function hashVerificationCode(code: string): string {
  return createHash("sha256").update(code.toUpperCase()).digest("hex");
}

/** The ready-to-send message; it says what sending it does. */
export function verificationMessage(code: string): string {
  return `توثيق رقمي في منصة سراج\nSIRAJ-${code}`;
}

/** The code in a received message, or null when it isn't about verification. */
export function findVerificationCode(text: string): string | null {
  return CODE_PATTERN.exec(text)?.[1]?.toUpperCase() ?? null;
}
