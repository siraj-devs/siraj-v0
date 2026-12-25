/** As typed, minus Arabic digits and the invisible marks that copying adds. */
export function cleanPhone(phone: string): string {
  return phone
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
    .trim();
}

/** Digits of a phone number, without the 00 international prefix. */
function phoneDigits(phone: string): string {
  return cleanPhone(phone).replace(/\D/g, "").replace(/^00/, "");
}

export const INVALID_PHONE_MESSAGE =
  "رقم الهاتف غير صالح. اكتبه مثل 0612345678، أو مع رمز الدولة إن كان من خارج المغرب.";

/**
 * Whether this can be saved as a phone number: a Moroccan number (05, 06 or
 * 07 and 8 more digits, or the same with +212), or a foreign one written with
 * + or 00 and its country code. Spaces, dots, dashes and brackets are fine;
 * letters are not.
 */
export function isValidPhone(phone: string): boolean {
  const text = cleanPhone(phone);
  if (!/^\+?[\d\s().-]+$/.test(text)) return false;
  // No country code starts with 0: "+0612…" is a slip.
  if (/^(\+|00)[\s().-]*0/.test(text)) return false;
  const number = canonicalPhone(text)?.slice(1);
  if (!number) return false;
  if (number.startsWith("212")) return /^212[5-7]\d{8}$/.test(number);
  // Without + or 00 there is no telling which country it belongs to.
  return /^(\+|00)/.test(text) && /^[1-9]\d{7,14}$/.test(number);
}

/**
 * One spelling per number, "+212612345678": local Moroccan numbers (06…, 07…)
 * get the 212 country code, numbers written with + or 00 keep theirs.
 * Returns null when there are too few digits to be a real number.
 */
export function canonicalPhone(
  phone: string | null | undefined,
): string | null {
  if (!phone) return null;
  const digits = phoneDigits(phone)
    .replace(/^0(?=[5-7]\d{8}$)/, "212")
    .replace(/^2120(?=[5-7]\d{8}$)/, "212");
  return digits.length < 8 ? null : `+${digits}`;
}

/** Same number, however either is written. */
export function samePhone(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const first = canonicalPhone(a);
  return first != null && first === canonicalPhone(b);
}

/**
 * wa.me link for a stored phone number, optionally with a message ready to
 * send. Returns null when there are too few digits to be a real number.
 */
export function whatsappUrl(
  phone: string | null | undefined,
  message?: string,
): string | null {
  const number = canonicalPhone(phone);
  if (!number) return null;
  const url = `https://wa.me/${number.slice(1)}`;
  return message ? `${url}?text=${encodeURIComponent(message)}` : url;
}

/** Moroccan number without 212 or the leading 0; null for other countries. */
function moroccanNumber(digits: string): string | null {
  if (digits.startsWith("212")) return digits.slice(3).replace(/^0/, "");
  return /^0[5-7]/.test(digits) ? digits.slice(1) : null;
}

/**
 * Whether a phone search matches a stored number, however either is written:
 * "+212 612", "00212612" and "0612" all find 0612345678 and +212612345678.
 */
export function phoneMatches(
  phone: string | null | undefined,
  query: string,
): boolean {
  const wanted = phoneDigits(query);
  if (!phone || !wanted) return false;
  const stored = phoneDigits(phone);
  if (stored.includes(wanted)) return true;

  const wantedLocal = moroccanNumber(wanted);
  if (!wantedLocal) return false;
  return moroccanNumber(stored)?.startsWith(wantedLocal) ?? false;
}
