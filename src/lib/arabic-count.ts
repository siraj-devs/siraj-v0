const rules = new Intl.PluralRules("ar");

export type ArabicCountForms = {
  /** 0, e.g. "لا مهام". */
  zero: string;
  /** 1, e.g. "مهمة واحدة". */
  one: string;
  /** 2, e.g. "مهمتان". */
  two: string;
  /** 3–10, the noun after the number, e.g. "مهام". */
  few: string;
  /** 11–99, e.g. "مهمة". */
  many: string;
  /** 100 and the like, e.g. "مهمة". */
  other: string;
};

/** The count with its noun in the form Arabic uses for that number. */
export function arabicCount(count: number, forms: ArabicCountForms): string {
  const rule = rules.select(count);
  if (rule === "zero" || rule === "one" || rule === "two") return forms[rule];
  return `${count} ${forms[rule]}`;
}
