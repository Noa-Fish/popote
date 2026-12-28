import type { SupabaseClient, User } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCAL_HOUSEHOLD } from "../domain/models/household";
import { offsetIsoDate } from "../domain/services/stockService";
import { HouseholdPage } from "../features/household/pages/HouseholdPage";
import { StockPage } from "../features/stock/pages/StockPage";

const mockSetQuickFilter = vi.fn();
const mockListHouseholdInvites = vi.fn();

const mockAuthState = {
  client: {} as SupabaseClient | null,
  user: { id: "user-1", email: "camille@example.com" } as User | null,
  signOut: vi.fn(),
};

const mockProfileState = {
  profile: {
    userId: "user-1",
    firstName: "Camille",
    avatarUrl: "",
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

const mockHouseholdState = {
  activeHousehold: {
    ...DEFAULT_LOCAL_HOUSEHOLD,
    id: "hh-1",
    name: "Maison",
    mode: "cloud" as const,
    role: "owner" as const,
    excludedUtensils: [] as string[],
  },
  households: [
    {
      ...DEFAULT_LOCAL_HOUSEHOLD,
      id: "hh-1",
      name: "Maison",
      mode: "cloud" as const,
      role: "owner" as const,
      excludedUtensils: [] as string[],
    },
  ],
  members: [
    {
      householdId: "hh-1",
      userId: "user-1",
      role: "owner" as const,
      joinedAt: "2026-12-01T00:00:00Z",
      email: "camille@example.com",
      firstName: "Camille",
      avatarUrl: "",
    },
  ],
  recipes: [
    {
      id: "r-1",
      slug: "gratin-dauphinois",
      title: "Gratin dauphinois",
      description: "",
      author: null,
      backgroundColor: "",
      backgroundPatternUrl: "",
      difficulty: 1,
      likes: 0,
      votesCount: 0,
      calories: 400,
      nutritionalFacts: [],
      utensils: ["Four", "Casserole"],
      scores: [],
      rating: 4.5,
      preparationTime: 15,
      cookingTime: 45,
      totalTime: 60,
      covers: 4,
      priceLevel: 1,
      priceLabel: "",
      eatingHabits: {},
      image: "",
      video: null,
      constituents: [],
      directions: [],
    },
  ],
  needsHousehold: false,
  isOnline: true,
  isLoading: false,
  stockItems: [
    {
      uid: "s-1",
      householdId: "hh-1",
      ingredientId: "",
      name: "Yaourt",
      qty: 2,
      unit: "pièce",
      zone: "frigo" as const,
      expiresAt: offsetIsoDate(1),
      imageUrl: "",
      addedAt: offsetIsoDate(0),
      updatedAt: "2026-12-28T08:00:00Z",
    },
    {
      uid: "s-2",
      householdId: "hh-1",
      ingredientId: "",
      name: "Riz",
      qty: 1,
      unit: "kg",
      zone: "placard" as const,
      expiresAt: "",
      imageUrl: "",
      addedAt: offsetIsoDate(0),
      updatedAt: "2026-12-28T08:00:00Z",
    },
  ],
  favoriteIds: new Set(["r-1", "r-2", "r-3"]),
  ingredientCatalog: new Map(),
  switchHousehold: vi.fn(),
  createHousehold: vi.fn(),
  renameHousehold: vi.fn(),
  deleteHousehold: vi.fn(),
  leaveHousehold: vi.fn(),
  joinHouseholdByCode: vi.fn(),
  refreshMembers: vi.fn(),
  updateHouseholdEquipment: vi.fn(),
  addStockItem: vi.fn(),
  updateStockItem: vi.fn(),
  removeStockItem: vi.fn(),
  restoreStockItems: vi.fn(),
};

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("../features/profile/ProfileContext", () => ({
  useProfile: () => mockProfileState,
}));

vi.mock("../features/household/HouseholdContext", () => ({
  useHousehold: () => mockHouseholdState,
}));

vi.mock("../features/recipes/context/RecipeFiltersContext", () => ({
  useRecipeFilters: () => ({
    setQuickFilter: mockSetQuickFilter,
  }),
}));

vi.mock("../storage/adapters/supabase/householdCloudService", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../storage/adapters/supabase/householdCloudService")>();
  return {
    ...actual,
    listHouseholdInvites: (...args: unknown[]) => mockListHouseholdInvites(...args),
  };
});

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

describe("HouseholdPage shortcuts & StockPage back link (E3-S5)", () => {
  beforeEach(() => {
    mockSetQuickFilter.mockReset();
    mockHouseholdState.refreshMembers = vi.fn().mockResolvedValue(mockHouseholdState.members);
    mockHouseholdState.updateHouseholdEquipment = vi
      .fn()
      .mockImplementation(async (next: string[]) => next);
    mockListHouseholdInvites.mockResolvedValue([]);
  });

  it("renders Stock & Favoris shortcuts, removes Account/Application/SignOut, and triggers favs filter", async () => {
    render(
      <MemoryRouter initialEntries={["/foyer"]}>
        <Routes>
          <Route path="/foyer" element={<HouseholdPage />} />
          <Route path="/" element={<LocationEcho />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Raccourcis du foyer" })).toBeInTheDocument();

    const stockLink = screen.getByRole("link", { name: /Stock du foyer/i });
    expect(stockLink).toHaveAttribute("href", "/stock");
    expect(stockLink).toHaveTextContent("2 articles");
    expect(screen.getByLabelText("1 aliment à DLC proche")).toHaveTextContent("1");

    expect(screen.queryByRole("heading", { name: /Compte & profil/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Application" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Camille")).toBeInTheDocument();
    });

    expect(screen.getByRole("heading", { name: "Équipements de cuisine" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Four" }));
    await waitFor(() => {
      expect(mockHouseholdState.updateHouseholdEquipment).toHaveBeenCalledWith(["four"]);
    });

    const favsBtn = screen.getByRole("button", { name: /Favoris du foyer/i });
    expect(favsBtn).toHaveTextContent("3 recettes");
    fireEvent.click(favsBtn);

    expect(mockSetQuickFilter).toHaveBeenCalledWith("favs");
    expect(screen.getByTestId("location")).toHaveTextContent("/");
  });

  it("renders a discrete back link to /foyer on StockPage", () => {
    render(
      <MemoryRouter initialEntries={["/stock"]}>
        <StockPage />
      </MemoryRouter>
    );

    const backLink = screen.getByRole("link", { name: "Foyer" });
    expect(backLink).toHaveAttribute("href", "/foyer");
  });
});
