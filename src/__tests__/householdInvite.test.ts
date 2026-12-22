import { describe, expect, it } from "vitest";
import {
  formatMemberDisplayName,
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
} from "../domain/models/household";
import { translateHouseholdError } from "../storage/adapters/supabase/householdCloudService";

describe("household invite codes", () => {
  it("generates valid POP-XXXX codes", () => {
    for (let i = 0; i < 10; i++) {
      const code = generateInviteCode();
      expect(code).toMatch(/^POP-[A-Z0-9]{4}$/);
      expect(isValidInviteCode(code)).toBe(true);
    }
  });

  it("normalizes short codes, lowercase, and whitespace", () => {
    expect(normalizeInviteCode("  pop-7k2m ")).toBe("POP-7K2M");
    expect(normalizeInviteCode("7k2m")).toBe("POP-7K2M");
    expect(isValidInviteCode("7k2m")).toBe(true);
  });

  it("rejects malformed invite codes", () => {
    expect(isValidInviteCode("")).toBe(false);
    expect(isValidInviteCode("POP-12")).toBe(false);
    expect(isValidInviteCode("BAD-1234")).toBe(false);
    expect(isValidInviteCode("POP-12345")).toBe(false);
  });

  it("translates known Supabase household error messages to French", () => {
    expect(translateHouseholdError("Invalid or expired invite code")).toBe(
      "Ce code d'invitation est invalide ou a été révoqué."
    );
    expect(translateHouseholdError("User is not authenticated")).toBe(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
    expect(translateHouseholdError("Custom error")).toBe("Custom error");
  });

  it("formats member display names with graceful fallbacks", () => {
    expect(
      formatMemberDisplayName({
        firstName: "Camille",
        lastName: "Dupont",
        email: "camille@example.com",
      })
    ).toBe("Camille Dupont");
    expect(formatMemberDisplayName({ firstName: "Camille", lastName: " ", email: "c@e.com" })).toBe(
      "Camille"
    );
    expect(formatMemberDisplayName({ firstName: "", lastName: "", email: "c@e.com" })).toBe(
      "c@e.com"
    );
    expect(formatMemberDisplayName({ firstName: "", lastName: "", email: "" })).toBe("Membre");
  });
});
