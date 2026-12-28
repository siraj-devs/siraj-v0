import { describe, expect, it } from "bun:test";
import { accountCountLabel, noteCountLabel } from "./list-entry";

describe("Arabic counts", () => {
  it("follows the number for accounts", () => {
    expect([0, 1, 2, 3, 12, 100].map(accountCountLabel)).toEqual([
      "لا حسابات",
      "حساب واحد",
      "حسابان",
      "3 حسابات",
      "12 حساباً",
      "100 حساب",
    ]);
  });

  it("follows the number for notes", () => {
    expect([1, 2, 5, 11].map(noteCountLabel)).toEqual([
      "ملاحظة واحدة",
      "ملاحظتان",
      "5 ملاحظات",
      "11 ملاحظة",
    ]);
  });
});
