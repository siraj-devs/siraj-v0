import { describe, expect, it } from "bun:test";
import { phoneMatches, whatsappUrl } from "./phone";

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
