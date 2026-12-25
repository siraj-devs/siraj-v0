import { describe, expect, it } from "bun:test";
import {
  canonicalPhone,
  isValidPhone,
  phoneMatches,
  samePhone,
  whatsappUrl,
} from "./phone";

describe("whatsappUrl", () => {
  it("adds the Moroccan code to local numbers", () => {
    expect(whatsappUrl("06 12 34 56 78")).toBe("https://wa.me/212612345678");
    expect(whatsappUrl("0712345678")).toBe("https://wa.me/212712345678");
  });

  it("keeps international numbers", () => {
    expect(whatsappUrl("+212 612-345678")).toBe("https://wa.me/212612345678");
    expect(whatsappUrl("0033612345678")).toBe("https://wa.me/33612345678");
  });

  it("refuses empty or too short numbers", () => {
    expect(whatsappUrl(null)).toBeNull();
    expect(whatsappUrl("123")).toBeNull();
  });
});

describe("whatsappUrl with a message", () => {
  it("encodes the text", () => {
    expect(whatsappUrl("0612345678", "سلام & أهلا\nhttps://a.b/c?d=1")).toBe(
      `https://wa.me/212612345678?text=${encodeURIComponent("سلام & أهلا\nhttps://a.b/c?d=1")}`,
    );
  });
});

describe("phoneMatches", () => {
  const spellings = ["0612345678", "+212 612-345678", "00212612345678"];

  it("finds a Moroccan number whichever way each side is written", () => {
    for (const stored of spellings) {
      for (const query of [...spellings, "+212612", "0612", "612345", "5678"]) {
        expect(phoneMatches(stored, query)).toBe(true);
      }
    }
  });

  it("does not match other numbers", () => {
    expect(phoneMatches("0612345678", "+212613")).toBe(false);
    expect(phoneMatches("0612345678", "0712")).toBe(false);
    expect(phoneMatches("+33612345678", "+212612")).toBe(false);
    expect(phoneMatches("+33612345678", "0612")).toBe(false);
  });

  it("ignores searches without digits and missing numbers", () => {
    expect(phoneMatches("0612345678", "أحمد")).toBe(false);
    expect(phoneMatches(null, "0612")).toBe(false);
  });
});

describe("canonicalPhone", () => {
  it("gives every spelling of a number the same form", () => {
    for (const phone of [
      "0612345678",
      "06 12-34.56 78",
      "+212612345678",
      "+212 (0)612345678",
      "00212612345678",
      "٠٦١٢٣٤٥٦٧٨",
    ]) {
      expect(canonicalPhone(phone)).toBe("+212612345678");
    }
    expect(canonicalPhone("+33 6 12 34 56 78")).toBe("+33612345678");
  });

  it("rejects what can't be a number", () => {
    for (const phone of [null, undefined, "", "12345", "لا يوجد"]) {
      expect(canonicalPhone(phone)).toBeNull();
    }
  });
});

describe("samePhone", () => {
  it("compares numbers, not spellings", () => {
    expect(samePhone("0612345678", "+212 612 345 678")).toBe(true);
    expect(samePhone("0612345678", "0612345679")).toBe(false);
    expect(samePhone("", "")).toBe(false);
  });
});

describe("isValidPhone", () => {
  it("accepts Moroccan numbers and foreign ones with a country code", () => {
    for (const phone of [
      "0612345678",
      "07 12-34.56 78",
      "0522123456",
      "+212612345678",
      "+212 (0) 612 345 678",
      "00212612345678",
      "212612345678",
      "٠٦١٢٣٤٥٦٧٨",
      "\u202a+212 612-345678\u202c",
      "+33 6 12 34 56 78",
      "0033612345678",
      "+1 (555) 655-7047",
    ]) {
      expect([phone, isValidPhone(phone)]).toEqual([phone, true]);
    }
  });

  it("rejects everything else", () => {
    for (const phone of [
      "",
      "   ",
      "abcdefgh",
      "+21261d23d45d67fd8f9df10",
      "0612345678 ext",
      "061234567",
      "06123456789",
      "0112345678",
      "+212112345678",
      "+21261234567",
      "612345678",
      "+0612345678",
      "+1234567",
      "+1234567890123456",
      "06+12345678",
      "--------",
    ]) {
      expect([phone, isValidPhone(phone)]).toEqual([phone, false]);
    }
  });
});
