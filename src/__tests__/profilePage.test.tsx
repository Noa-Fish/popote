import type { SupabaseClient, User } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCAL_HOUSEHOLD } from "../domain/models/household";
import type { HabitKey, Recipe } from "../domain/models/recipe";
import { WHATS_NEW_SEEN_KEY } from "../domain/services/pwaService";
import { ProfilePage } from "../features/profile/pages/ProfilePage";
import { PwaProvider } from "../features/pwa/PwaContext";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { RecipesCatalogPage } from "../features/recipes/pages/RecipesCatalogPage";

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
    dietHabits: [] as HabitKey[],
    excludedIngredients: [] as string[],
  },
  isProfileLoading: false,
  updateFirstName: vi.fn(),
  updateAvatar: vi.fn(),
  removeAvatar: vi.fn(),
  updateTastes: vi.fn(),
  refreshProfile: vi.fn(),
};

let mockOnline = true;

const SAMPLE_RECIPES: Recipe[] = [
  {
    id: "rec-veg",
    slug: "curry-legumes",
    title: "Curry de légumes",
    description: "",
    author: null,
    backgroundColor: "",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 10,
    votesCount: 5,
    calories: 400,
    nutritionalFacts: [],
    utensils: [],
    scores: [],
    rating: 4.5,
    preparationTime: 10,
    cookingTime: 15,
    totalTime: 25,
    covers: 2,
    priceLevel: 1,
    priceLabel: "",
    eatingHabits: { vegetarian: true },
    image: "",
    video: null,
    constituents: [],
    directions: [],
  },
  {
    id: "rec-meat",
    slug: "poulet-roti",
    title: "Poulet rôti",
    description: "",
    author: null,
    backgroundColor: "",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 12,
    votesCount: 6,
    calories: 500,
    nutritionalFacts: [],
    utensils: [],
    scores: [],
    rating: 4.7,
    preparationTime: 10,
    cookingTime: 35,
    totalTime: 45,
    covers: 2,
    priceLevel: 2,
    priceLabel: "",
    eatingHabits: { vegetarian: false },
    image: "",
    video: null,
    constituents: [],
    directions: [],
  },
];

const mockCreateAppInviteLink = vi.fn();
const mockListAppInvites = vi.fn();

const mockHouseholdState = {
  activeHousehold: DEFAULT_LOCAL_HOUSEHOLD,
  members: [],
  needsHousehold: true,
  recipes: SAMPLE_RECIPES,
  ingredientCatalog: new Map(),
  favoriteIds: new Set<string>(),
  isOnline: true,
  isSyncingCatalog: false,
  isLoading: false,
  error: null,
  toggleFavorite: vi.fn(),
  refreshMembers: vi.fn(),
};

vi.mock("../storage/adapters/supabase/householdCloudService", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../storage/adapters/supabase/householdCloudService")>();
  return {
    ...actual,
    createAppInviteLink: (...args: unknown[]) => mockCreateAppInviteLink(...args),
    listAppInvites: (...args: unknown[]) => mockListAppInvites(...args),
  };
});

vi.mock("../app/useOnlineStatus", () => ({
  useOnlineStatus: () => mockOnline,
}));

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("../features/profile/ProfileContext", () => ({
  useProfile: () => mockProfileState,
  useOptionalProfile: () => mockProfileState,
}));

vi.mock("../features/household/HouseholdContext", () => ({
  useHousehold: () => mockHouseholdState,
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
    mockProfileState.updateTastes = vi.fn().mockResolvedValue(undefined);
    mockHouseholdState.activeHousehold = DEFAULT_LOCAL_HOUSEHOLD;
    mockHouseholdState.needsHousehold = true;
    mockHouseholdState.favoriteIds = new Set<string>(["rec-veg", "rec-meat"]);
    mockHouseholdState.refreshMembers = vi.fn().mockResolvedValue([]);
    mockCreateAppInviteLink.mockReset();
    mockListAppInvites.mockReset().mockResolvedValue({ isAdmin: false, invites: [] });
  });

  it("renders identity, Application card, and sign-out without requiring a household", async () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "old-release");

    render(
      <MemoryRouter>
        <PwaProvider>
          <ProfilePage />
        </PwaProvider>
      </MemoryRouter>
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
    expect(screen.getByRole("button", { name: /Retirer la photo/i })).toBeEnabled();
    expect(screen.getByRole("heading", { name: /Mes goûts & allergies/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Préférences alimentaires/i })).toHaveAttribute(
      "href",
      "/profil/regimes"
    );
    const favsLink = screen.getByRole("link", { name: /Mes favoris/i });
    expect(favsLink).toHaveAttribute("href", "/favoris");
    expect(favsLink).toHaveTextContent("2 recettes enregistrées");
    expect(screen.getByRole("button", { name: /Installer l'application/i })).toBeInTheDocument();
    expect(screen.getByText("Nouveau")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Se déconnecter" }));
    expect(mockAuthState.signOut).toHaveBeenCalledTimes(1);
  });

  it("hides install row in standalone mode", () => {
    mockMatchMedia(true);

    render(
      <MemoryRouter>
        <PwaProvider>
          <ProfilePage />
        </PwaProvider>
      </MemoryRouter>
    );

    expect(
      screen.queryByRole("button", { name: /Installer l'application/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeInTheDocument();
  });

  it("switches identity controls to read-only when offline", () => {
    mockOnline = false;

    render(
      <MemoryRouter>
        <PwaProvider>
          <ProfilePage />
        </PwaProvider>
      </MemoryRouter>
    );

    expect(screen.getByLabelText("Prénom")).toBeDisabled();
    expect(screen.getByRole("button", { name: /Changer la photo/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Retirer la photo/i })).toBeDisabled();
    expect(screen.getByRole("link", { name: /Préférences alimentaires/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeEnabled();
  });

  it("shows local mode notice when Supabase client is unavailable", () => {
    mockAuthState.client = null;
    mockAuthState.user = null;

    render(
      <MemoryRouter>
        <PwaProvider>
          <ProfilePage />
        </PwaProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Mode local actif/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nouveautés & À venir/i })).toBeInTheDocument();
  });

  it("wires RecipesCatalogPage to ProfileContext tastes immediately even when needsHousehold is true", () => {
    mockProfileState.profile = {
      ...mockProfileState.profile,
      dietHabits: ["vegetarian"],
      excludedIngredients: [],
    };

    const { rerender } = render(
      <PwaProvider>
        <MemoryRouter initialEntries={["/"]}>
          <RecipeFiltersProvider>
            <RecipesCatalogPage />
          </RecipeFiltersProvider>
        </MemoryRouter>
      </PwaProvider>
    );

    expect(screen.getByText("Curry de légumes")).toBeInTheDocument();
    expect(screen.queryByText("Poulet rôti")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Désactiver mes goûts" })).toBeInTheDocument();

    mockProfileState.profile = {
      ...mockProfileState.profile,
      dietHabits: [],
      excludedIngredients: [],
    };

    rerender(
      <PwaProvider>
        <MemoryRouter initialEntries={["/"]}>
          <RecipeFiltersProvider>
            <RecipesCatalogPage />
          </RecipeFiltersProvider>
        </MemoryRouter>
      </PwaProvider>
    );

    expect(screen.getByText("Curry de légumes")).toBeInTheDocument();
    expect(screen.getByText("Poulet rôti")).toBeInTheDocument();
  });

  it("omits the paused tastes banner on /?tastes=0 and lets users re-enable tastes inside FilterBottomSheet", () => {
    mockProfileState.profile = {
      ...mockProfileState.profile,
      dietHabits: ["vegetarian"],
      excludedIngredients: [],
    };

    render(
      <PwaProvider>
        <MemoryRouter initialEntries={["/?tastes=0"]}>
          <RecipeFiltersProvider>
            <RecipesCatalogPage />
          </RecipeFiltersProvider>
        </MemoryRouter>
      </PwaProvider>
    );

    expect(screen.getByText("Poulet rôti")).toBeInTheDocument();
    expect(screen.queryByText(/Mes goûts sont en pause/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Filtres" }));
    fireEvent.click(screen.getByRole("button", { name: "Mes goûts" }));

    expect(screen.queryByText("Poulet rôti")).not.toBeInTheDocument();
    expect(screen.getByText("Curry de légumes")).toBeInTheDocument();
  });

  it("lets authenticated users generate a ready-to-share app invite link with optional household toggle", async () => {
    mockHouseholdState.needsHousehold = false;
    mockHouseholdState.activeHousehold = {
      ...DEFAULT_LOCAL_HOUSEHOLD,
      id: "hh-1",
      name: "Maison",
      mode: "cloud",
      role: "owner",
    };
    mockCreateAppInviteLink
      .mockResolvedValueOnce({
        code: "INV-APP123",
        expiresAt: "2027-01-04T22:00:00.000Z",
        maxUses: 1,
        usesCount: 0,
        redeemedEmails: [],
        householdId: null,
        isAdmin: false,
      })
      .mockResolvedValueOnce({
        code: "INV-HH4567",
        expiresAt: "2027-01-04T22:00:00.000Z",
        maxUses: 1,
        usesCount: 0,
        redeemedEmails: [],
        householdId: "hh-1",
        isAdmin: false,
      });

    render(
      <MemoryRouter>
        <PwaProvider>
          <ProfilePage />
        </PwaProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Inviter un proche/i }));
    expect(mockCreateAppInviteLink).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "QR code" }));
    await waitFor(() => {
      expect(mockCreateAppInviteLink).toHaveBeenCalledWith(mockAuthState.client, {
        householdId: null,
        label: "",
      });
    });
    expect((await screen.findAllByText("INV-APP123")).length).toBeGreaterThanOrEqual(1);

    const checkbox = screen.getByRole("checkbox", {
      name: /Ajouter aussi au foyer « Maison »/i,
    });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    expect(mockCreateAppInviteLink).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "QR code" }));
    await waitFor(() => {
      expect(mockCreateAppInviteLink).toHaveBeenCalledWith(mockAuthState.client, {
        householdId: "hh-1",
        label: "",
      });
    });
    expect((await screen.findAllByText("INV-HH4567")).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByLabelText("Utilisations")).not.toBeInTheDocument();
  });
});
