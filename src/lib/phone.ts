/**
 * wa.me link for a stored phone number. Local Moroccan numbers (06…, 07…)
 * get the 212 country code; numbers written with + or 00 keep theirs.
 * Returns null when there are too few digits to be a real number.
 */
export function whatsappUrl(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}`;
}
