import type { SupabaseClient, User } from "@supabase/supabase-js";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LOCAL_HOUSEHOLD } from "../domain/models/household";
import { offsetIsoDate } from "../domain/services/stockService";
import { HouseholdPage } from "../features/household/pages/HouseholdPage";
import { StockPage } from "../features/stock/pages/StockPage";

const mockSetQuickFilter = vi.fn();
const mockSetSearchQuery = vi.fn();
const mockResetAdvancedFilters = vi.fn();
const mockListHouseholdInvites = vi.fn();
const mockCreateAppInviteLink = vi.fn();
const mockListAppInvites = vi.fn();
const mockUpdateAppInviteLimits = vi.fn();
const mockRenameAppInvite = vi.fn();
const mockDeleteAppInvite = vi.fn();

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
    {
      ...DEFAULT_LOCAL_HOUSEHOLD,
      id: "hh-2",
      name: "Vacances",
      mode: "cloud" as const,
      role: "member" as const,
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
    setSearchQuery: mockSetSearchQuery,
    resetAdvancedFilters: mockResetAdvancedFilters,
  }),
}));

vi.mock("../storage/adapters/supabase/householdCloudService", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../storage/adapters/supabase/householdCloudService")>();
  return {
    ...actual,
    listHouseholdInvites: (...args: unknown[]) => mockListHouseholdInvites(...args),
    createAppInviteLink: (...args: unknown[]) => mockCreateAppInviteLink(...args),
    listAppInvites: (...args: unknown[]) => mockListAppInvites(...args),
    updateAppInviteLimits: (...args: unknown[]) => mockUpdateAppInviteLimits(...args),
    renameAppInvite: (...args: unknown[]) => mockRenameAppInvite(...args),
    deleteAppInvite: (...args: unknown[]) => mockDeleteAppInvite(...args),
  };
});

function LocationEcho() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

describe("HouseholdPage shortcuts & StockPage back link (E3-S5)", () => {
  beforeEach(() => {
    mockSetQuickFilter.mockReset();
    mockHouseholdState.switchHousehold = vi.fn().mockResolvedValue(undefined);
    mockHouseholdState.refreshMembers = vi.fn().mockResolvedValue(mockHouseholdState.members);
    mockHouseholdState.updateHouseholdEquipment = vi
      .fn()
      .mockImplementation(async (next: string[]) => next);
    mockListHouseholdInvites.mockResolvedValue([
      {
        code: "POP-7K2M",
        householdId: "hh-1",
        expiresAt: null,
        maxUses: null,
        usesCount: 1,
        revoked: false,
      },
    ]);
    mockCreateAppInviteLink.mockReset();
    mockListAppInvites.mockReset().mockResolvedValue({ isAdmin: false, invites: [] });
    mockUpdateAppInviteLimits.mockReset();
    mockRenameAppInvite.mockReset().mockImplementation(async (_c: unknown, code: string, label: string) => ({
      code,
      label,
      expiresAt: "2027-01-04T22:00:00.000Z",
      maxUses: 3,
      usesCount: 1,
      redeemedEmails: ["alex@exemple.fr"],
      householdId: "hh-1",
    }));
    mockDeleteAppInvite.mockReset().mockResolvedValue(undefined);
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

    expect(screen.getByRole("link", { name: /Équipements/i })).toHaveAttribute(
      "href",
      "/foyer/equipements"
    );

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

  it("switches household immediately on click without closing modal or showing Passer à ce foyer", async () => {
    render(
      <MemoryRouter initialEntries={["/foyer"]}>
        <HouseholdPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Foyer actif/i }));
    expect(screen.getByRole("heading", { name: "Changer de foyer" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Vacances/i }));

    expect(mockHouseholdState.switchHousehold).toHaveBeenCalledWith("hh-2");
    expect(screen.queryByRole("button", { name: "Passer à ce foyer" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Créer un foyer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rejoindre un foyer" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Changer de foyer" })).toBeInTheDocument();
  });

  it("generates household invite only on QR/Share click (not on open), with admin tracking and delete", async () => {
    mockCreateAppInviteLink.mockResolvedValueOnce({
      code: "INV-9K2M4P",
      expiresAt: "2027-01-04T22:00:00.000Z",
      maxUses: 1,
      usesCount: 0,
      redeemedEmails: [],
      householdId: "hh-1",
      isAdmin: true,
    });
    mockListAppInvites.mockResolvedValueOnce({
      isAdmin: true,
      invites: [
        {
          code: "INV-OLD123",
          expiresAt: "2027-01-04T22:00:00.000Z",
          maxUses: 3,
          usesCount: 1,
          redeemedEmails: ["alex@exemple.fr"],
          householdId: "hh-1",
          createdByName: "Camille",
          createdByEmail: "camille@example.com",
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/foyer"]}>
        <HouseholdPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Foyer actif/i }));
    fireEvent.click(screen.getByRole("button", { name: "Modifier Maison" }));
    fireEvent.click(screen.getByRole("button", { name: "Inviter dans ce foyer" }));

    // Opening the modal must NOT auto-create a link
    expect(await screen.findByText("POP-7K2M")).toBeInTheDocument();
    expect(mockCreateAppInviteLink).not.toHaveBeenCalled();

    // Admin controls & history are already available
    expect(await screen.findByLabelText("Utilisations")).toBeInTheDocument();
    expect(screen.getByLabelText("Durée")).toBeInTheDocument();

    // Clicking QR code creates the link once and shows the local QR SVG
    fireEvent.click(screen.getByRole("button", { name: "QR code" }));
    await waitFor(() => {
      expect(mockCreateAppInviteLink).toHaveBeenCalledTimes(1);
    });
    expect((await screen.findAllByText("INV-9K2M4P")).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText("QR code d'invitation Popote")).toBeInTheDocument();
    expect(
      screen.queryByText(/Ouvre ce lien ou installe l'app/i)
    ).not.toBeInTheDocument();

    expect(screen.getByRole("heading", { name: "Suivi des invitations" })).toBeInTheDocument();
    expect(screen.getByText("alex@exemple.fr")).toBeInTheDocument();
    expect(screen.getByText(/Créé par Camille \(camille@example\.com\)/i)).toBeInTheDocument();

    const renameInput = screen.getByLabelText("Renommer le lien INV-OLD123");
    fireEvent.change(renameInput, { target: { value: "Pour Alex" } });
    fireEvent.blur(renameInput);
    await waitFor(() => {
      expect(mockRenameAppInvite).toHaveBeenCalledWith(
        mockAuthState.client,
        "INV-OLD123",
        "Pour Alex"
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Supprimer le lien INV-OLD123" }));
    await waitFor(() => {
      expect(mockDeleteAppInvite).toHaveBeenCalledWith(mockAuthState.client, "INV-OLD123");
    });
    expect(screen.queryByText("INV-OLD123")).not.toBeInTheDocument();
  });
});
