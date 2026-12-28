import type { SupabaseClient, User } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProfilePage } from "../features/profile/pages/ProfilePage";
import { PwaProvider } from "../features/pwa/PwaContext";
import { WHATS_NEW_SEEN_KEY } from "../domain/services/pwaService";

const mockAuthState = {
  client: {} as SupabaseClient | null,
  user: { id: "user-1", email: "camille@example.com" } as User | null,
  signOut: vi.fn(),
};

const mockProfileState = {
  profile: {
    userId: "user-1",
    firstName: "Camille",
    avatarUrl: "https://cdn.example/user-1/avatar.webp",
    dietHabits: [],
    excludedIngredients: [],
  },
  isProfileLoading: false,
  updateFirstName: vi.fn(),
  updateAvatar: vi.fn(),
  removeAvatar: vi.fn(),
  updateTastes: vi.fn(),
  refreshProfile: vi.fn(),
};

let mockOnline = true;

vi.mock("../app/useOnlineStatus", () => ({
  useOnlineStatus: () => mockOnline,
}));

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("../features/profile/ProfileContext", () => ({
  useProfile: () => mockProfileState,
}));

function mockMatchMedia(matchesStandalone: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(display-mode: standalone)" ? matchesStandalone : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

describe("ProfilePage", () => {
  beforeEach(() => {
    localStorage.clear();
    mockMatchMedia(false);
    mockOnline = true;
    mockAuthState.client = {} as SupabaseClient;
    mockAuthState.user = { id: "user-1", email: "camille@example.com" } as User;
    mockAuthState.signOut = vi.fn().mockResolvedValue(undefined);
    mockProfileState.profile = {
      userId: "user-1",
      firstName: "Camille",
      avatarUrl: "https://cdn.example/user-1/avatar.webp",
      dietHabits: [],
      excludedIngredients: [],
    };
    mockProfileState.updateFirstName = vi.fn().mockImplementation(async (name: string) => ({
      ...mockProfileState.profile,
      firstName: name,
    }));
    mockProfileState.updateAvatar = vi.fn().mockResolvedValue("https://cdn.example/new.webp");
    mockProfileState.removeAvatar = vi.fn().mockResolvedValue(undefined);
  });

  it("renders identity, Application card, and sign-out without requiring a household", async () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "old-release");

    render(
      <PwaProvider>
        <ProfilePage />
      </PwaProvider>
    );

    expect(screen.getByRole("heading", { name: "Profil" })).toBeInTheDocument();
    expect(screen.getByText("camille@example.com")).toBeInTheDocument();

    const firstNameInput = screen.getByLabelText("Prénom");
    expect(firstNameInput).toHaveValue("Camille");
    expect(firstNameInput).toBeEnabled();

    fireEvent.change(firstNameInput, { target: { value: "Élodie" } });
    fireEvent.blur(firstNameInput);
    await waitFor(() => {
      expect(mockProfileState.updateFirstName).toHaveBeenCalledWith("Élodie");
    });

    expect(screen.getByRole("button", { name: /Changer la photo/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Installer l'application/i })).toBeInTheDocument();
    expect(screen.getByText("Nouveau")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(mockAuthState.signOut).toHaveBeenCalledTimes(1);
  });

  it("hides install row in standalone mode", () => {
    mockMatchMedia(true);

    render(
      <PwaProvider>
        <ProfilePage />
      </PwaProvider>
    );

    expect(
      screen.queryByRole("button", { name: /Installer l'application/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeInTheDocument();
  });

  it("switches identity controls to read-only when offline", () => {
    mockOnline = false;

    render(
      <PwaProvider>
        <ProfilePage />
      </PwaProvider>
    );

    expect(screen.getByLabelText("Prénom")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Changer la photo/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeEnabled();
  });

  it("shows local mode notice when Supabase client is unavailable", () => {
    mockAuthState.client = null;
    mockAuthState.user = null;

    render(
      <PwaProvider>
        <ProfilePage />
      </PwaProvider>
    );

    expect(screen.getByText(/Mode local actif/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeInTheDocument();
  });
});
