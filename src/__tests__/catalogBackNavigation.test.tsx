import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import { RecipeCard } from "../features/recipes/components/RecipeCard";
import {
  CATALOG_PAGE_SIZE,
  RecipeFiltersProvider,
  useRecipeFilters,
} from "../features/recipes/context/RecipeFiltersContext";

const SAMPLE_RECIPE: Recipe = {
  id: "rec-42",
  slug: "pates-au-pesto",
  title: "Pâtes au pesto",
  description: "",
  author: null,
  backgroundColor: "",
  backgroundPatternUrl: "",
  difficulty: 1,
  likes: 120,
  votesCount: 30,
  calories: 520,
  nutritionalFacts: [],
  utensils: [],
  scores: [],
  rating: 4.8,
  preparationTime: 10,
  cookingTime: 10,
  totalTime: 20,
  covers: 2,
  priceLevel: 1,
  priceLabel: "Bon marché",
  eatingHabits: {
    vegetarian: true,
    vegan: false,
    glutenFree: false,
    dairyFree: false,
    porkless: true,
  },
  image: "",
  remoteImageUrl: "",
  video: null,
  constituents: [],
  directions: [],
};

describe("RecipeCard last-viewed state", () => {
  it("calls onOpenRecipe on click and displays 'Vue à l'instant' badge only when isLastViewed", () => {
    const onOpenRecipe = vi.fn();
    const onToggleFavorite = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <RecipeCard
          recipe={SAMPLE_RECIPE}
          isFavorite={false}
          isLastViewed={false}
          onOpenRecipe={onOpenRecipe}
          onToggleFavorite={onToggleFavorite}
        />
      </MemoryRouter>
    );

    expect(screen.queryByText("Vue à l'instant")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ajouter aux favoris/i }));
    expect(onToggleFavorite).toHaveBeenCalledWith("rec-42");
    expect(onOpenRecipe).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("link", { name: /pâtes au pesto/i }));
    expect(onOpenRecipe).toHaveBeenCalledWith("rec-42");

    rerender(
      <MemoryRouter>
        <RecipeCard
          recipe={SAMPLE_RECIPE}
          isFavorite={false}
          isLastViewed
          onOpenRecipe={onOpenRecipe}
          onToggleFavorite={onToggleFavorite}
        />
      </MemoryRouter>
    );
    expect(screen.getByText("Vue à l'instant")).toBeInTheDocument();
  });
});

describe("RecipeFiltersProvider back-navigation state", () => {
  it("preserves visibleCount, lastViewedRecipeId, and scrollY until consumed, and resets on filter change", () => {
    Object.defineProperty(window, "scrollY", { value: 940, configurable: true });

    const { result } = renderHook(() => useRecipeFilters(), {
      wrapper: ({ children }) => (
        <MemoryRouter initialEntries={["/"]}>
          <RecipeFiltersProvider>{children}</RecipeFiltersProvider>
        </MemoryRouter>
      ),
    });

    expect(result.current.visibleCount).toBe(CATALOG_PAGE_SIZE);

    act(() => {
      result.current.setVisibleCount(60);
      result.current.rememberViewedRecipe("rec-42");
    });

    expect(result.current.visibleCount).toBe(60);
    expect(result.current.lastViewedRecipeId).toBe("rec-42");

    let restored: { scrollY: number; cardOffsetTop: number | null } | null = null;
    act(() => {
      restored = result.current.consumePendingScroll();
    });
    expect(restored).toEqual({ scrollY: 940, cardOffsetTop: null });
    expect(result.current.consumePendingScroll()).toBeNull();
    // Keeps badge highlighted after scroll is restored
    expect(result.current.lastViewedRecipeId).toBe("rec-42");
    expect(result.current.visibleCount).toBe(60);

    // Changing a filter resets pagination and clears the badge
    act(() => {
      result.current.setSearchQuery("poulet");
    });
    expect(result.current.visibleCount).toBe(CATALOG_PAGE_SIZE);
    expect(result.current.lastViewedRecipeId).toBeNull();
    expect(result.current.consumePendingScroll()).toBeNull();
  });
});
