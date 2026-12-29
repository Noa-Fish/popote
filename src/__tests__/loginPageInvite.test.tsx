import type { SupabaseClient } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { PwaProvider } from "../features/pwa/PwaContext";

const mockSendOtpCode = vi.fn();
const mockVerifyOtpCode = vi.fn();
const mockRedeemAppInvite = vi.fn();
const mockClient = {} as SupabaseClient;

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => ({
    client: mockClient,
    sendOtpCode: mockSendOtpCode,
    verifyOtpCode: mockVerifyOtpCode,
  }),
}));

vi.mock("../storage/adapters/supabase/householdCloudService", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../storage/adapters/supabase/householdCloudService")>();
  return {
    ...actual,
    redeemAppInvite: (...args: unknown[]) => mockRedeemAppInvite(...args),
  };
});

describe("LoginPage invite code flow (E3-S6)", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/");
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(display-mode: standalone)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
    mockSendOtpCode.mockReset().mockResolvedValue(undefined);
    mockVerifyOtpCode.mockReset().mockResolvedValue(undefined);
    mockRedeemAppInvite.mockReset().mockResolvedValue({
      status: "created",
      email: "camille@exemple.fr",
      householdStatus: "added",
    });
  });

  it("detects ?invite=INV-XXXXXX from URL, redeems it on submit, then sends 6-digit OTP", async () => {
    window.history.replaceState({}, "", "/?invite=INV-AB23CD");

    render(
      <PwaProvider>
        <LoginPage />
      </PwaProvider>
    );

    const inviteInput = screen.getByLabelText("Code d'invitation") as HTMLInputElement;
    expect(inviteInput.value).toBe("INV-AB23CD");

    const emailInput = screen.getByLabelText("Votre adresse email");
    fireEvent.change(emailInput, { target: { value: "camille@exemple.fr" } });
    fireEvent.submit(emailInput.closest("form")!);

    await waitFor(() => {
      expect(mockRedeemAppInvite).toHaveBeenCalledWith(mockClient, {
        code: "INV-AB23CD",
        email: "camille@exemple.fr",
      });
    });
    expect(mockSendOtpCode).toHaveBeenCalledWith("camille@exemple.fr");
    expect(await screen.findByLabelText("Code à 6 chiffres")).toBeInTheDocument();
  });

  it("lets iOS PWA users reveal the invite code field manually when needed", async () => {
    render(
      <PwaProvider>
        <LoginPage />
      </PwaProvider>
    );

    expect(screen.queryByLabelText("Code d'invitation")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "J'ai un code d'invitation" }));

    const inviteInput = screen.getByLabelText("Code d'invitation");
    fireEvent.change(inviteInput, { target: { value: "ab23cd" } });
    fireEvent.change(screen.getByLabelText("Votre adresse email"), {
      target: { value: "camille@exemple.fr" },
    });
    fireEvent.submit(inviteInput.closest("form")!);

    await waitFor(() => {
      expect(mockRedeemAppInvite).toHaveBeenCalledWith(mockClient, {
        code: "AB23CD",
        email: "camille@exemple.fr",
      });
    });
    expect(mockSendOtpCode).toHaveBeenCalledWith("camille@exemple.fr");
  });
});
