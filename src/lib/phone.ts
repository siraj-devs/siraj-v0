/** Digits of a phone number, without the 00 international prefix. */
function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "").replace(/^00/, "");
}

/**
 * wa.me link for a stored phone number, optionally with a message ready to
 * send. Local Moroccan numbers (06…, 07…) get the 212 country code; numbers
 * written with + or 00 keep theirs.
 * Returns null when there are too few digits to be a real number.
 */
export function whatsappUrl(
  phone: string | null | undefined,
  message?: string,
): string | null {
  if (!phone) return null;
  let digits = phoneDigits(phone);
  if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  if (digits.length < 8) return null;
  const url = `https://wa.me/${digits}`;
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
