import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  buildAppInviteShareText,
  buildAppInviteUrl,
  formatAppInviteLimits,
  formatMemberDisplayName,
  generateInviteCode,
  isValidAppInviteCode,
  isValidInviteCode,
  isValidInviteEmail,
  normalizeAppInviteCode,
  normalizeInviteCode,
  normalizeInviteEmail,
} from "../domain/models/household";
import {
  createAppInviteLink,
  createCloudHousehold,
  listAppInvites,
  redeemAppInvite,
  translateHouseholdError,
  updateAppInviteLimits,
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

  it("normalizes and validates invite emails and app invite codes", () => {
    expect(normalizeInviteEmail("  Camille@Exemple.FR ")).toBe("camille@exemple.fr");
    expect(isValidInviteEmail("camille@exemple.fr")).toBe(true);
    expect(isValidInviteEmail("bad-email")).toBe(false);
    expect(isValidInviteEmail("")).toBe(false);

    expect(normalizeAppInviteCode("  inv-ab23cd ")).toBe("INV-AB23CD");
    expect(normalizeAppInviteCode("ab23cd")).toBe("INV-AB23CD");
    expect(isValidAppInviteCode("ab23cd")).toBe(true);
    expect(isValidAppInviteCode("INV-123")).toBe(false);
  });

  it("builds iOS-safe invite URL and WhatsApp/SMS share text without magic link tokens", () => {
    expect(buildAppInviteUrl("ab23cd")).toBe(
      "https://popote-eight-pied.vercel.app/?invite=INV-AB23CD"
    );

    const appText = buildAppInviteShareText({ code: "INV-AB23CD" });
    expect(appText).toContain("?invite=INV-AB23CD");
    expect(appText).toContain("code à 6 chiffres");
    expect(appText).not.toContain("access_token");

    const householdText = buildAppInviteShareText({
      code: "INV-AB23CD",
      householdName: "Maison",
    });
    expect(householdText).toContain("« Maison »");

    const now = Date.parse("2026-12-28T12:00:00Z");
    expect(
      formatAppInviteLimits(
        { maxUses: 1, usesCount: 0, expiresAt: "2027-01-04T12:00:00Z" },
        now
      )
    ).toBe("1 utilisation · 7 j");
    expect(
      formatAppInviteLimits(
        { maxUses: null, usesCount: 2, expiresAt: null },
        now
      )
    ).toBe("2 / ∞ · Sans expiration");
  });

  it("creates, updates (admin), lists, and redeems app invites via Edge Function", async () => {
    const invoke = vi.fn().mockResolvedValueOnce({
      data: {
        code: "INV-AB23CD",
        expiresAt: "2027-01-04T22:00:00.000Z",
        maxUses: 1,
        usesCount: 0,
        redeemedEmails: [],
        householdId: "hh-1",
        isAdmin: true,
      },
      error: null,
    });
    const mockClient = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "tok" } } }),
        signOut: vi.fn().mockResolvedValue({ error: null }),
      },
      functions: { invoke },
    } as unknown as SupabaseClient;

    const created = await createAppInviteLink(mockClient, { householdId: "hh-1" });
    expect(invoke).toHaveBeenCalledWith("invite-app-user", {
      body: { action: "create", householdId: "hh-1" },
    });
    expect(created.code).toBe("INV-AB23CD");
    expect(created.isAdmin).toBe(true);

    invoke.mockResolvedValueOnce({
      data: {
        code: "INV-AB23CD",
        expiresAt: null,
        maxUses: 5,
        usesCount: 0,
        redeemedEmails: [],
        householdId: "hh-1",
        isAdmin: true,
      },
      error: null,
    });
    const updated = await updateAppInviteLimits(mockClient, {
      code: "INV-AB23CD",
      maxUses: 5,
      expiresInHours: null,
    });
    expect(invoke).toHaveBeenCalledWith("invite-app-user", {
      body: { action: "update", code: "INV-AB23CD", maxUses: 5, expiresInHours: null },
    });
    expect(updated.maxUses).toBe(5);
    expect(updated.expiresAt).toBeNull();

    invoke.mockResolvedValueOnce({
      data: {
        isAdmin: true,
        invites: [
          {
            code: "INV-AB23CD",
            expiresAt: null,
            maxUses: 5,
            usesCount: 1,
            redeemedEmails: ["camille@exemple.fr"],
            householdId: "hh-1",
          },
        ],
      },
      error: null,
    });
    const listed = await listAppInvites(mockClient, { householdId: "hh-1" });
    expect(listed.isAdmin).toBe(true);
    expect(listed.invites[0]?.redeemedEmails).toEqual(["camille@exemple.fr"]);

    invoke.mockResolvedValueOnce({
      data: {
        status: "created",
        email: "camille@exemple.fr",
        householdStatus: "added",
      },
      error: null,
    });
    const redeemed = await redeemAppInvite(mockClient, {
      code: "ab23cd",
      email: "  Camille@Exemple.FR ",
    });
    expect(invoke).toHaveBeenCalledWith("invite-app-user", {
      body: { action: "redeem", code: "INV-AB23CD", email: "camille@exemple.fr" },
    });
    expect(redeemed).toEqual({
      status: "created",
      email: "camille@exemple.fr",
      householdStatus: "added",
    });

    invoke.mockResolvedValueOnce({
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: {
          status: 400,
          clone: () => ({
            json: async () => ({ error: "invalid_or_expired_invite" }),
          }),
        },
      },
    });
    await expect(
      redeemAppInvite(mockClient, { code: "INV-AB23CD", email: "autre@exemple.fr" })
    ).rejects.toThrow("Ce code d'invitation est invalide, expiré ou déjà utilisé.");

    invoke.mockResolvedValueOnce({
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: {
          status: 403,
          clone: () => ({
            json: async () => ({ error: "app_user_limit_reached" }),
          }),
        },
      },
    });
    await expect(
      redeemAppInvite(mockClient, { code: "INV-AB23CD", email: "autre@exemple.fr" })
    ).rejects.toThrow("La limite d'utilisateurs de cette instance privée est atteinte.");
  });
});
