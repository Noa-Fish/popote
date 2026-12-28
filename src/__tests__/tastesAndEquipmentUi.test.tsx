import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { HouseholdMember } from "../domain/models/household";
import type { CatalogIngredient } from "../domain/models/ingredient";
import type { Recipe } from "../domain/models/recipe";
import { INITIAL_FILTER_STATE } from "../domain/services/recipeFilter";
import { HouseholdEquipmentCard } from "../features/household/components/HouseholdEquipmentCard";
import { ProfileTastesCard } from "../features/profile/components/ProfileTastesCard";
import { ActiveFilterChips } from "../features/recipes/components/ActiveFilterChips";
import { FilterBottomSheet } from "../features/recipes/components/FilterBottomSheet";
import {
  RecipeFiltersProvider,
  useRecipeFilters,
} from "../features/recipes/context/RecipeFiltersContext";

function makeCatalog(): Map<string, CatalogIngredient> {
  const entries: CatalogIngredient[] = [
    {
      id: "ing-1",
      name: "Coriandre",
      imageUrl: "",
      isBasicIngredient: false,
      searchKey: "coriandre",
      defaultUnit: "g",
      category: "Fruits & Légumes",
      usageCount: 20,
    },
    {
      id: "ing-2",
      name: "Arachide",
      imageUrl: "",
      isBasicIngredient: false,
      searchKey: "arachide",
      defaultUnit: "g",
      category: "Épicerie",
      usageCount: 10,
    },
  ];
  return new Map(entries.map((e) => [e.name.toLowerCase(), e]));
}

function makeRecipe(id: string, utensils: string[]): Recipe {
  return {
    id,
    slug: id,
    title: `Recette ${id}`,
    description: "",
    author: null,
    backgroundColor: "",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 0,
    votesCount: 0,
    calories: 400,
    nutritionalFacts: [],
    utensils,
    scores: [],
    rating: 4.5,
    preparationTime: 10,
    cookingTime: 10,
    totalTime: 20,
    covers: 2,
    priceLevel: 1,
    priceLabel: "",
    eatingHabits: {},
    image: "",
    video: null,
    constituents: [],
    directions: [],
  };
}

describe("ProfileTastesCard", () => {
  it("shows diets summary link, adds free-text and catalog excluded ingredients, and disables controls offline", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const catalog = makeCatalog();

    const { rerender } = render(
      <MemoryRouter>
        <ProfileTastesCard
          dietHabits={["vegetarian"]}
          excludedIngredients={["Coriandre"]}
          ingredientCatalog={catalog}
          onSave={onSave}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: /Régimes alimentaires/i })).toHaveAttribute(
      "href",
      "/profil/regimes"
    );
    expect(screen.getByText("Végétarien")).toBeInTheDocument();

    const input = screen.getByLabelText(/ingrédients à éviter/i);
    fireEvent.change(input, { target: { value: "Céleri" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => {
      expect(onSave).toHaveBeenLastCalledWith({
        dietHabits: ["vegetarian"],
        excludedIngredients: ["Coriandre", "Céleri"],
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /retirer coriandre/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenLastCalledWith({
        dietHabits: ["vegetarian"],
        excludedIngredients: ["Céleri"],
      });
    });

    rerender(
      <MemoryRouter>
        <ProfileTastesCard
          dietHabits={["vegetarian"]}
          excludedIngredients={["Coriandre"]}
          ingredientCatalog={catalog}
          disabled
          onSave={onSave}
        />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/ingrédients à éviter/i)).toBeDisabled();
  });

  it("rolls back optimistic change and displays error when onSave rejects", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("Erreur réseau"));
    render(
      <MemoryRouter>
        <ProfileTastesCard
          dietHabits={[]}
          excludedIngredients={[]}
          ingredientCatalog={makeCatalog()}
          onSave={onSave}
        />
      </MemoryRouter>
    );

    const input = screen.getByLabelText(/ingrédients à éviter/i);
    fireEvent.change(input, { target: { value: "Céleri" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Erreur réseau");
    });
    expect(screen.queryByText("Céleri")).not.toBeInTheDocument();
  });
});

describe("HouseholdEquipmentCard", () => {
  it("renders non-trivial equipment ON by default, toggles OFF/ON, and disables offline", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const recipes = [
      makeRecipe("1", ["Casserole", "Poêle", "Four", "Mixeur"]),
      makeRecipe("2", ["Four", "Airfryer"]),
    ];

    const { rerender } = render(
      <HouseholdEquipmentCard recipes={recipes} excludedUtensils={[]} onSave={onSave} />
    );

    expect(screen.queryByRole("button", { name: "Casserole" })).not.toBeInTheDocument();
    const fourBtn = screen.getByRole("button", { name: "Four" });
    expect(fourBtn).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(fourBtn);
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(["four"]);
    });
    expect(fourBtn).toHaveAttribute("aria-pressed", "false");

    rerender(
      <HouseholdEquipmentCard
        recipes={recipes}
        excludedUtensils={["four"]}
        disabled
        onSave={onSave}
      />
    );
    expect(screen.getByRole("button", { name: "Four" })).toBeDisabled();
  });
});

describe("FilterBottomSheet & ActiveFilterChips", () => {
  const alex: HouseholdMember = {
    householdId: "h1",
    userId: "u-alex",
    role: "member",
    joinedAt: "2026-01-01T00:00:00Z",
    firstName: "Alex",
    dietHabits: ["vegetarian"],
    excludedIngredients: [],
  };

  it("shows personal tastes, household members, no equipment block, and zero nutrition controls", () => {
    const onToggleIgnoreMyTastes = vi.fn();
    const onToggleMemberTastes = vi.fn();

    render(
      <MemoryRouter>
        <FilterBottomSheet
          open
          onClose={vi.fn()}
          matchingCount={12}
          filters={INITIAL_FILTER_STATE}
          ingredientCatalog={makeCatalog()}
          myTastesActive
          hasMyTastesConfigured
          otherMembersWithTastes={[alex]}
          onAddIngredient={vi.fn()}
          onRemoveIngredient={vi.fn()}
          onAddExcludedIngredient={vi.fn()}
          onRemoveExcludedIngredient={vi.fn()}
          onToggleIgnoreMyTastes={onToggleIgnoreMyTastes}
          onToggleMemberTastes={onToggleMemberTastes}
          onToggleHabit={vi.fn()}
          onToggleMaxTime={vi.fn()}
          onTogglePrice={vi.fn()}
          onToggleVideoOnly={vi.fn()}
          onResetAll={vi.fn()}
        />
      </MemoryRouter>
    );

    const myTastesBtn = screen.getByRole("button", { name: "Mes goûts" });
    expect(myTastesBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(myTastesBtn);
    expect(onToggleIgnoreMyTastes).toHaveBeenCalledTimes(1);

    const alexBtn = screen.getByRole("button", { name: /appliquer les goûts de alex/i });
    fireEvent.click(alexBtn);
    expect(onToggleMemberTastes).toHaveBeenCalledWith("u-alex");

    // No equipment block and no nutrition controls
    expect(screen.queryByText(/équipements du foyer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/kcal|protéines|calories/i)).not.toBeInTheDocument();
  });

  it("renders removable chips for Mes goûts, other members, and punctual exclusions", () => {
    const onDisableMyTastes = vi.fn();
    const onRemoveMemberTastes = vi.fn();
    const onRemoveExcludedIngredient = vi.fn();

    render(
      <ActiveFilterChips
        filters={{
          ...INITIAL_FILTER_STATE,
          excludedIngredients: ["coriandre"],
          selectedMemberIds: ["u-alex"],
        }}
        ingredientCatalog={makeCatalog()}
        myTastesActive
        activeMemberTastes={[alex]}
        onDisableMyTastes={onDisableMyTastes}
        onRemoveMemberTastes={onRemoveMemberTastes}
        onRemoveIngredient={vi.fn()}
        onRemoveExcludedIngredient={onRemoveExcludedIngredient}
        onRemoveHabit={vi.fn()}
        onClearMaxTime={vi.fn()}
        onClearPrice={vi.fn()}
        onClearVideoOnly={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Désactiver mes goûts" }));
    expect(onDisableMyTastes).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Retirer les goûts de Alex" }));
    expect(onRemoveMemberTastes).toHaveBeenCalledWith("u-alex");

    fireEvent.click(screen.getByRole("button", { name: /retirer l'exclusion coriandre/i }));
    expect(onRemoveExcludedIngredient).toHaveBeenCalledWith("coriandre");
  });
});

describe("RecipeFiltersProvider URL sync for E4-S1 params and incoming navigation", () => {
  it("parses ex, tastes=0, members from URL and syncs incoming /?f=favs navigation", () => {
    const { result } = renderHook(
      () => ({
        ctx: useRecipeFilters(),
        navigate: useNavigate(),
      }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={["/?ex=coriandre,arachide&tastes=0&members=u-alex"]}>
            <RecipeFiltersProvider>{children}</RecipeFiltersProvider>
          </MemoryRouter>
        ),
      }
    );

    expect(result.current.ctx.filters.excludedIngredients).toEqual(["coriandre", "arachide"]);
    expect(result.current.ctx.filters.ignoreMyTastes).toBe(true);
    expect(result.current.ctx.filters.selectedMemberIds).toEqual(["u-alex"]);

    act(() => {
      result.current.navigate("/foyer");
    });
    act(() => {
      result.current.navigate("/?f=favs");
    });

    expect(result.current.ctx.filters.quickFilter).toBe("favs");
    expect(result.current.ctx.filters.ignoreMyTastes).toBe(false);
  });
});
