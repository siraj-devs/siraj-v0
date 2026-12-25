import { describe, expect, it } from "bun:test";
import { parseWhatsappGroupLink } from "./whatsapp-group-link";

const CLEAN = "https://chat.whatsapp.com/AbCdEf1234567890GhIjKl";

describe("parseWhatsappGroupLink", () => {
  it("accepts invite links and drops extras", () => {
    expect(parseWhatsappGroupLink(CLEAN)).toBe(CLEAN);
    expect(parseWhatsappGroupLink(`  ${CLEAN}?mode=ac_t \n`)).toBe(CLEAN);
    expect(parseWhatsappGroupLink(CLEAN.replace("https://", ""))).toBe(CLEAN);
    expect(
      parseWhatsappGroupLink(CLEAN.replace(".com/", ".com/invite/")),
    ).toBe(CLEAN);
  });

  it("rejects anything that is not a group invite", () => {
    for (const value of [
      "",
      "hello",
      "https://wa.me/212612345678",
      "https://chat.whatsapp.com/",
      "https://chat.whatsapp.com.evil.com/AbCdEf1234567890GhIjKl",
      "https://evil.com/?u=https://chat.whatsapp.com/AbCdEf1234567890GhIjKl",
      "https://chat.whatsapp.com@evil.com/AbCdEf1234567890GhIjKl",
      "javascript:alert(1)",
    ]) {
      expect(parseWhatsappGroupLink(value)).toBeNull();
    }
  });
});
