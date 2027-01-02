import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HouseholdMember } from "../domain/models/household";
import type { HabitKey, Recipe } from "../domain/models/recipe";
import type { StockItem } from "../domain/models/stock";
import { INITIAL_FILTER_STATE } from "../domain/services/recipeFilter";
import { buildThemeCarousels, getThemeLabel } from "../domain/services/recipeThemes";
import { offsetIsoDate } from "../domain/services/stockService";
import { readCachedActivity } from "../storage/adapters/supabase/activityCloudService";
import { ActiveFilterChips } from "../features/recipes/components/ActiveFilterChips";
import { CategoryCardsRow } from "../features/recipes/components/CategoryCardsRow";
import { FilterBottomSheet } from "../features/recipes/components/FilterBottomSheet";
import { ThemeCarouselRow } from "../features/recipes/components/ThemeCarouselRow";
import { RecipeFiltersProvider } from "../features/recipes/context/RecipeFiltersContext";
import { RecipeCollectionPage } from "../features/recipes/pages/RecipeCollectionPage";
import { RecipesCatalogPage } from "../features/recipes/pages/RecipesCatalogPage";

let mockRecipes: Recipe[] = [];
let mockStockItems: StockItem[] = [];
let mockMembers: HouseholdMember[] = [];
let mockFavoriteIds: Set<string> = new Set<string>();
let mockUser: { id: string } | null = null;
let mockProfile: { dietHabits: HabitKey[]; excludedIngredients: string[] } | null = null;

vi.mock("../features/auth/AuthContext", () => ({
  useAuth: () => ({ user: mockUser }),
}));

vi.mock("../features/profile/ProfileContext", () => ({
  useOptionalProfile: () => (mockProfile ? { profile: mockProfile } : null),
}));

vi.mock("../features/household/HouseholdContext", () => ({
  useHousehold: () => ({
    activeHousehold: {
      id: "h-1",
      name: "Maison",
      excludedUtensils: [],
    },
    members: mockMembers,
    needsHousehold: false,
    recipes: mockRecipes,
    stockItems: mockStockItems,
    ingredientCatalog: new Map(),
    favoriteIds: mockFavoriteIds,
    isOnline: true,
    isSyncingCatalog: false,
    isLoading: false,
    error: null,
    toggleFavorite: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("../features/pwa/components/PwaInstallBanner", () => ({
  PwaInstallBanner: () => null,
}));

function makeRecipe(id: string, overrides: Partial<Recipe> = {}): Recipe {
  return {
    id,
    slug: id,
    title: `Recette ${id}`,
    description: "",
    author: null,
    backgroundColor: "#c6eaf6",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 10,
    votesCount: 10,
    calories: 600,
    nutritionalFacts: [],
    utensils: [],
    scores: [],
    rating: 4.5,
    preparationTime: 10,
    cookingTime: 10,
    totalTime: 20,
    covers: 2,
    priceLevel: 2,
    priceLabel: "€€",
    eatingHabits: {},
    image: "",
    video: null,
    constituents: [],
    directions: [],
    ...overrides,
  };
}

beforeEach(() => {
  mockStockItems = [];
  mockMembers = [];
  mockFavoriteIds = new Set<string>();
  mockUser = null;
  mockProfile = null;
  localStorage.clear();
});

describe("ThemeCarouselRow", () => {
  it("renders title, recipe cards and Voir tout button calling onSeeAll", () => {
    const onSeeAll = vi.fn();
    const onToggleFavorite = vi.fn();
    const recipes = Array.from({ length: 5 }, (_, i) =>
      makeRecipe(`quick-${i}`, { title: `Plat rapide ${i}`, totalTime: 15 })
    );
    const [carousel] = buildThemeCarousels(recipes, { minCount: 5, limit: 12 });
    expect(carousel).toBeDefined();

    render(
      <MemoryRouter>
        <ThemeCarouselRow
          carousel={carousel}
          isFavorite={() => false}
          onToggleFavorite={onToggleFavorite}
          onSeeAll={onSeeAll}
          priority
        />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 2, name: carousel.title })).toBeInTheDocument();
    const seeAllBtn = screen.getByRole("button", {
      name: new RegExp(`Voir tout.*${carousel.title}`, "i"),
    });
    fireEvent.click(seeAllBtn);
    expect(onSeeAll).toHaveBeenCalledWith(carousel.id);
    expect(screen.getByText("Plat rapide 0")).toBeInTheDocument();
  });
});

describe("FilterBottomSheet & ActiveFilterChips (dishTypes & theme)", () => {
  it("toggles dish type chips in FilterBottomSheet and renders removable chips in ActiveFilterChips", () => {
    const onToggleDishType = vi.fn();
    const onClearTheme = vi.fn();

    render(
      <MemoryRouter>
        <FilterBottomSheet
          open
          onClose={vi.fn()}
          matchingCount={12}
          filters={{ ...INITIAL_FILTER_STATE, dishTypes: ["plat"] }}
          ingredientCatalog={new Map()}
          onAddIngredient={vi.fn()}
          onRemoveIngredient={vi.fn()}
          onAddExcludedIngredient={vi.fn()}
          onRemoveExcludedIngredient={vi.fn()}
          onToggleIgnoreMyTastes={vi.fn()}
          onToggleMemberTastes={vi.fn()}
          onToggleHabit={vi.fn()}
          onToggleDishType={onToggleDishType}
          onToggleMaxTime={vi.fn()}
          onTogglePrice={vi.fn()}
          onToggleVideoOnly={vi.fn()}
          onResetAll={vi.fn()}
        />
        <ActiveFilterChips
          filters={{ ...INITIAL_FILTER_STATE, dishTypes: ["dessert"], theme: "quick" }}
          ingredientCatalog={new Map()}
          onRemoveIngredient={vi.fn()}
          onRemoveHabit={vi.fn()}
          onToggleDishType={onToggleDishType}
          themeLabel="Rapide"
          onClearTheme={onClearTheme}
          onClearMaxTime={vi.fn()}
          onClearPrice={vi.fn()}
          onClearVideoOnly={vi.fn()}
        />
      </MemoryRouter>
    );

    const platBtn = screen.getByRole("button", { name: "Plat" });
    expect(platBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Entrée" }));
    expect(onToggleDishType).toHaveBeenCalledWith("entree");

    fireEvent.click(screen.getByRole("button", { name: "Retirer Dessert" }));
    expect(onToggleDishType).toHaveBeenCalledWith("dessert");

    fireEvent.click(screen.getByRole("button", { name: /Retirer le thème/i }));
    expect(onClearTheme).toHaveBeenCalledTimes(1);
  });
});

describe("RecipesCatalogPage carousels", () => {
  it("hides carousels with fewer than 5 recipes and falls back to the flat grid", () => {
    mockRecipes = Array.from({ length: 4 }, (_, i) =>
      makeRecipe(`few-${i}`, { title: `Recette courte ${i}`, totalTime: 15 })
    );

    render(
      <MemoryRouter initialEntries={["/"]}>
        <RecipeFiltersProvider>
          <RecipesCatalogPage />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.queryByRole("button", { name: /Voir tout/i })).not.toBeInTheDocument();
    expect(screen.getByText("Recette courte 0")).toBeInTheDocument();
    expect(screen.queryByText(/Aucune recette ne correspond/i)).not.toBeInTheDocument();
  });

  it("renders Fridge #1 with urgent badge and Hero card before other carousels", () => {
    mockStockItems = [
      {
        uid: "st-1",
        householdId: "h-1",
        ingredientId: "ing-urgent",
        name: "Tomates cerises",
        qty: 1,
        unit: "barquette",
        zone: "frigo",
        expiresAt: offsetIsoDate(1),
        imageUrl: "",
        addedAt: offsetIsoDate(0),
        updatedAt: new Date().toISOString(),
      },
    ];
    mockRecipes = Array.from({ length: 6 }, (_, i) =>
      makeRecipe(`r-${i}`, {
        title: `Plat maison ${i}`,
        totalTime: 15,
        rating: 4.7,
        constituents:
          i === 0
            ? [
                {
                  id: "ing-urgent",
                  name: "Tomates cerises",
                  quantityPerCover: 1,
                  isOptional: false,
                  imageUrl: "",
                  unit: null,
                },
              ]
            : [],
      })
    );

    render(
      <MemoryRouter initialEntries={["/"]}>
        <RecipeFiltersProvider>
          <RecipesCatalogPage />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings[0]).toHaveTextContent("Avec votre frigo");
    expect(screen.getByText("DLC urgente")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Raccourcis d'envies" })).not.toBeInTheDocument();
    expect(screen.getByText("Cuisiner")).toBeInTheDocument();
  });

  it("keeps Home clean without Favoris/Par défaut toolbar and navigates to dedicated theme page on Voir tout", () => {
    const quickRecipes = Array.from({ length: 6 }, (_, i) =>
      makeRecipe(`q-${i}`, { title: `Express ${i}`, totalTime: 15, priceLevel: 2 })
    );
    const budgetRecipes = Array.from({ length: 3 }, (_, i) =>
      makeRecipe(`b-${i}`, { title: `Pas cher ${i}`, totalTime: 45, priceLevel: 1 })
    );
    mockRecipes = [...quickRecipes, ...budgetRecipes];

    render(
      <MemoryRouter initialEntries={["/"]}>
        <RecipeFiltersProvider>
          <Routes>
            <Route path="/" element={<RecipesCatalogPage />} />
            <Route
              path="/explorer/theme/:themeId"
              element={<RecipeCollectionPage mode="theme" />}
            />
          </Routes>
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.queryByRole("button", { name: /Par défaut/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Favoris$/i })).not.toBeInTheDocument();

    const seeAllButtons = screen.getAllByRole("button", { name: /Voir tout/i });
    expect(seeAllButtons).toHaveLength(1);

    fireEvent.click(seeAllButtons[0]);

    expect(readCachedActivity(null).recentThemeIds).toContain("quick");
    expect(screen.getByRole("heading", { level: 1, name: "Rapide" })).toBeInTheDocument();
    expect(screen.getByText("6 recettes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Par défaut/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Filtres" })).toHaveTextContent("");
    expect(screen.getByText("Express 0")).toBeInTheDocument();
    expect(screen.queryByText("Pas cher 0")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retour" }));
    expect(screen.getAllByRole("button", { name: /Voir tout/i })).toHaveLength(1);
  });

  it("renders dedicated ingredient collection page with internal search and back button", () => {
    mockRecipes = [
      makeRecipe("p-1", {
        title: "Fondue de poireaux",
        constituents: [
          {
            id: "ing-p",
            name: "Poireau",
            quantityPerCover: 1,
            isOptional: false,
            imageUrl: "",
            unit: null,
          },
        ],
      }),
      makeRecipe("p-2", {
        title: "Tarte aux poireaux",
        constituents: [
          {
            id: "ing-p",
            name: "Poireau",
            quantityPerCover: 1,
            isOptional: false,
            imageUrl: "",
            unit: null,
          },
        ],
      }),
      makeRecipe("o-1", { title: "Pâtes au pesto" }),
    ];

    render(
      <MemoryRouter initialEntries={["/explorer/ingredient/poireau"]}>
        <RecipeFiltersProvider>
          <Routes>
            <Route
              path="/explorer/ingredient/:ingredient"
              element={<RecipeCollectionPage mode="ingredient" />}
            />
          </Routes>
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1, name: "Poireau" })).toBeInTheDocument();
    expect(screen.getByText("2 recettes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retour" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Par défaut/i })).not.toBeInTheDocument();
    expect(screen.getByText("Fondue de poireaux")).toBeInTheDocument();
    expect(screen.queryByText("Pâtes au pesto")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "tarte" } });
    expect(screen.getByText("1 recette")).toBeInTheDocument();
    expect(screen.getByText("Tarte aux poireaux")).toBeInTheDocument();
    expect(screen.queryByText("Fondue de poireaux")).not.toBeInTheDocument();
  });

  it("renders dedicated /favoris page with saved recipes and empty state CTA", () => {
    mockRecipes = [
      makeRecipe("fav-1", { title: "Risotto aux champignons" }),
      makeRecipe("other-1", { title: "Soupe de légumes" }),
    ];
    mockFavoriteIds = new Set(["fav-1"]);

    const { unmount } = render(
      <MemoryRouter initialEntries={["/favoris"]}>
        <RecipeFiltersProvider>
          <RecipeCollectionPage mode="favorites" />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { level: 1, name: "Mes favoris" })).toBeInTheDocument();
    expect(screen.getByText("1 recette")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Par défaut/i })).not.toBeInTheDocument();
    expect(screen.getByText("Risotto aux champignons")).toBeInTheDocument();
    expect(screen.queryByText("Soupe de légumes")).not.toBeInTheDocument();
    unmount();

    mockFavoriteIds = new Set();
    render(
      <MemoryRouter initialEntries={["/favoris"]}>
        <RecipeFiltersProvider>
          <RecipeCollectionPage mode="favorites" />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Vous n'avez pas encore de favoris/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Découvrir des recettes" })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("renders dynamic theme label in ActiveFilterChips", () => {
    const seasonalLabel = getThemeLabel("season");
    render(
      <ActiveFilterChips
        filters={{ ...INITIAL_FILTER_STATE, theme: "season" }}
        ingredientCatalog={new Map()}
        onRemoveIngredient={vi.fn()}
        onRemoveHabit={vi.fn()}
        onClearTheme={vi.fn()}
        onClearMaxTime={vi.fn()}
        onClearPrice={vi.fn()}
        onClearVideoOnly={vi.fn()}
      />
    );
    expect(screen.getByText(seasonalLabel)).toBeInTheDocument();

    render(
      <ActiveFilterChips
        filters={{ ...INITIAL_FILTER_STATE, theme: "forHousehold" }}
        ingredientCatalog={new Map()}
        onRemoveIngredient={vi.fn()}
        onRemoveHabit={vi.fn()}
        themeLabel="Pour La Maison"
        onClearTheme={vi.fn()}
        onClearMaxTime={vi.fn()}
        onClearPrice={vi.fn()}
        onClearVideoOnly={vi.fn()}
      />
    );
    expect(screen.getByText("Pour La Maison")).toBeInTheDocument();
  });

  it("switches from carousels to flat grid when selecting a Type de plat chip", () => {
    mockRecipes = Array.from({ length: 6 }, (_, i) =>
      makeRecipe(`p-${i}`, {
        title: `Pâtes ${i}`,
        totalTime: 15,
        eatingHabits: {},
      })
    );

    render(
      <MemoryRouter initialEntries={["/"]}>
        <RecipeFiltersProvider>
          <RecipesCatalogPage />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.getAllByRole("button", { name: /Voir tout/i }).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: "Filtres" }));
    fireEvent.click(screen.getByRole("button", { name: "Plat" }));

    expect(screen.queryByRole("button", { name: /Voir tout/i })).not.toBeInTheDocument();
  });

  it("keeps carousels active when filtering by a household member's tastes and never shows paused tastes banner", () => {
    mockUser = { id: "u-me" };
    mockProfile = { dietHabits: ["glutenFree"], excludedIngredients: [] };
    mockMembers = [
      {
        householdId: "h-1",
        userId: "u-partner",
        role: "member",
        joinedAt: "2026-01-01T00:00:00Z",
        firstName: "Camille",
        dietHabits: ["vegetarian"],
        excludedIngredients: [],
      },
    ];
    const vegRecipes = Array.from({ length: 6 }, (_, i) =>
      makeRecipe(`v-${i}`, {
        title: `Bol végé ${i}`,
        totalTime: 15,
        eatingHabits: { vegetarian: true, glutenFree: true },
      })
    );
    const fishRecipes = Array.from({ length: 2 }, (_, i) =>
      makeRecipe(`f-${i}`, {
        title: `Saumon grillé ${i}`,
        totalTime: 15,
        eatingHabits: { pescatarian: true, glutenFree: true },
      })
    );
    mockRecipes = [...vegRecipes, ...fishRecipes];

    render(
      <MemoryRouter initialEntries={["/?members=u-partner&tastes=0"]}>
        <RecipeFiltersProvider>
          <RecipesCatalogPage />
        </RecipeFiltersProvider>
      </MemoryRouter>
    );

    expect(screen.queryByText(/Mes goûts sont en pause/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Voir tout/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Bol végé 0")).toBeInTheDocument();
    expect(screen.queryByText("Saumon grillé 0")).not.toBeInTheDocument();
  });

  it("renders CategoryCardsRow and dispatches theme and ingredient selection", () => {
    const onSelect = vi.fn();
    render(
      <CategoryCardsRow
        id="test-cats"
        title="Tour du monde"
        layout="pill"
        items={[
          {
            id: "it",
            title: "Italienne",
            subtitle: "20 recettes",
            tone: "radish",
            images: [],
            action: { kind: "theme", themeId: "cuisineItalian" },
          },
          {
            id: "poireau",
            title: "Poireaux",
            subtitle: "15 recettes",
            tone: "kale",
            images: [],
            action: { kind: "ingredient", ingredientName: "poireau" },
          },
        ]}
        onSelect={onSelect}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Italienne/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: "theme", themeId: "cuisineItalian" } })
    );

    fireEvent.click(screen.getByRole("button", { name: /Poireaux/i }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ action: { kind: "ingredient", ingredientName: "poireau" } })
    );
  });

  it("renders only the initial batch of home blocks and reveals more via IntersectionObserver", () => {
    const callbacks: IntersectionObserverCallback[] = [];
    const originalIO = globalThis.IntersectionObserver;
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "";
      readonly thresholds = [];
      constructor(cb: IntersectionObserverCallback) {
        callbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    globalThis.IntersectionObserver = MockIntersectionObserver;

    try {
      const recipes: Recipe[] = [];
      for (let i = 0; i < 40; i++) {
        recipes.push(
          makeRecipe(`prog-${i}`, {
            title: `Recette prog ${i}`,
            totalTime: i % 2 === 0 ? 15 : 25,
            priceLevel: 1,
            calories: 350,
            likes: 100 + i,
            eatingHabits: { vegetarian: i % 2 === 0, glutenFree: i % 3 === 0 },
            tags:
              i % 4 === 0
                ? ["dish:plat", "cuisine:italienne", "mood:comfort", "temp:warm"]
                : i % 4 === 1
                  ? ["dish:dessert", "mood:brunch"]
                  : i % 4 === 2
                    ? ["dish:plat", "cuisine:asiatique", "method:one_pot", "temp:warm"]
                    : ["dish:aperitif", "mood:apero", "temp:fresh"],
          })
        );
      }
      mockRecipes = recipes;

      render(
        <MemoryRouter initialEntries={["/"]}>
          <RecipeFiltersProvider>
            <RecipesCatalogPage />
          </RecipeFiltersProvider>
        </MemoryRouter>
      );

      const initialHeadings = screen.getAllByRole("heading", { level: 2 });
      expect(initialHeadings.length).toBeLessThanOrEqual(5);
      const sentinel = screen.getByTestId("home-blocks-sentinel");
      expect(sentinel).toBeInTheDocument();

      act(() => {
        callbacks.forEach((cb) =>
          cb(
            [{ isIntersecting: true, target: sentinel } as unknown as IntersectionObserverEntry],
            {} as IntersectionObserver
          )
        );
      });

      const expandedHeadings = screen.getAllByRole("heading", { level: 2 });
      expect(expandedHeadings.length).toBeGreaterThan(initialHeadings.length);
    } finally {
      globalThis.IntersectionObserver = originalIO;
    }
  });

  it("shows floating back+search+filter bar on upward scroll in RecipeCollectionPage and hides at top", () => {
    mockRecipes = Array.from({ length: 12 }, (_, i) =>
      makeRecipe(`col-${i}`, { title: `Plat rapides ${i}`, totalTime: 15 })
    );
    const originalScrollY = Object.getOwnPropertyDescriptor(window, "scrollY");
    let currentY = 0;
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      get: () => currentY,
    });

    try {
      render(
        <MemoryRouter initialEntries={["/explorer/theme/quick"]}>
          <RecipeFiltersProvider>
            <Routes>
              <Route
                path="/explorer/theme/:themeId"
                element={<RecipeCollectionPage mode="theme" />}
              />
            </Routes>
          </RecipeFiltersProvider>
        </MemoryRouter>
      );

      expect(screen.queryByTestId("collection-sticky-bar")).not.toBeInTheDocument();

      act(() => {
        currentY = 420;
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.queryByTestId("collection-sticky-bar")).not.toBeInTheDocument();

      act(() => {
        currentY = 390;
        window.dispatchEvent(new Event("scroll"));
      });
      const bar = screen.getByTestId("collection-sticky-bar");
      expect(bar).toBeInTheDocument();
      expect(bar.querySelector('button[aria-label="Retour"]')).not.toBeNull();
      expect(bar.querySelector('button[aria-label^="Filtres"]')).not.toBeNull();
      expect(bar.querySelector('input[type="search"]')).not.toBeNull();

      act(() => {
        currentY = 40;
        window.dispatchEvent(new Event("scroll"));
      });
      expect(screen.queryByTestId("collection-sticky-bar")).not.toBeInTheDocument();
    } finally {
      if (originalScrollY) {
        Object.defineProperty(window, "scrollY", originalScrollY);
      } else {
        Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
      }
    }
  });
});
