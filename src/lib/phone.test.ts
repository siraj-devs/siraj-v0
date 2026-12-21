import { describe, expect, it } from "bun:test";
import { whatsappUrl } from "./phone";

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
