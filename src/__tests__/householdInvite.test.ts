import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  formatMemberDisplayName,
  generateInviteCode,
  isValidInviteCode,
  normalizeInviteCode,
} from "../domain/models/household";
import {
  createCloudHousehold,
  translateHouseholdError,
} from "../storage/adapters/supabase/householdCloudService";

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
    expect(translateHouseholdError("permission denied for function create_household")).toBe(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
    expect(translateHouseholdError("permission denied for function join_household_by_code")).toBe(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
    expect(translateHouseholdError("Unauthorized")).toBe(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
    expect(translateHouseholdError("new row violates row-level security policy")).toBe(
      "Vous n'avez pas l'autorisation d'effectuer cette action."
    );
    expect(translateHouseholdError("Custom error")).toBe("Custom error");
  });

  it("signs out locally and rejects before calling rpc when session is missing", async () => {
    const signOut = vi.fn().mockResolvedValue({ error: null });
    const rpc = vi.fn();
    const mockClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        signOut,
      },
      rpc,
    } as unknown as SupabaseClient;

    await expect(createCloudHousehold(mockClient, "Maison")).rejects.toThrow(
      "Votre session a expiré. Veuillez vous reconnecter."
    );
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("formats member display names with graceful fallbacks", () => {
    expect(
      formatMemberDisplayName({
        firstName: "Camille",
        email: "camille@example.com",
      })
    ).toBe("Camille");
    expect(formatMemberDisplayName({ firstName: "  ", email: "c@e.com" })).toBe("c@e.com");
    expect(formatMemberDisplayName({ firstName: "", email: "" })).toBe("Membre");
  });
});
