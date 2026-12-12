import { useMemo, useState } from "react";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
} from "../../../domain/services/recipeFilter";
import { useHousehold } from "../../household/HouseholdContext";
import { ActiveFilterChips } from "../components/ActiveFilterChips";
import { EmptyCatalogState } from "../components/EmptyCatalogState";
import { FilterBottomSheet } from "../components/FilterBottomSheet";
import { RecipeCard } from "../components/RecipeCard";
import { RecipeSearchBar } from "../components/RecipeSearchBar";
import { RecipeToolbar } from "../components/RecipeToolbar";
import { useRecipeFilters } from "../context/RecipeFiltersContext";
import styles from "./RecipesCatalogPage.module.css";

interface RecipesCatalogPageProps {
  onOpenCatalogModal: () => void;
}

export function RecipesCatalogPage({ onOpenCatalogModal }: RecipesCatalogPageProps) {
  const { recipes, ingredientCatalog, favoriteIds, isLoading, error, toggleFavorite } =
    useHousehold();
  const {
    filters,
    setQuickFilter,
    setSearchQuery,
    addIngredientFilter,
    removeIngredientFilter,
    toggleHabitFilter,
    toggleMaxTimeFilter,
    togglePriceFilter,
    toggleVideoOnlyFilter,
    setSortBy,
    resetAdvancedFilters,
  } = useRecipeFilters();

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const filteredRecipes = useMemo(
    () => filterAndSortRecipes(recipes, filters, favoriteIds),
    [recipes, filters, favoriteIds]
  );

  const activeAdvancedCount = useMemo(() => countActiveAdvancedFilters(filters), [filters]);

  if (isLoading) {
    return (
      <main className="container">
        <p className={styles.emptyState}>Chargement de vos recettes…</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="container">
        <p className={styles.emptyState}>{error}</p>
      </main>
    );
  }

  if (recipes.length === 0) {
    return (
      <main className="container">
        <EmptyCatalogState onOpenImport={onOpenCatalogModal} />
      </main>
    );
  }

  return (
    <main className="container">
      <RecipeSearchBar
        query={filters.searchQuery}
        onQueryChange={setSearchQuery}
        ingredientCatalog={ingredientCatalog}
        onSelectIngredient={addIngredientFilter}
      />

      <RecipeToolbar
        recipeCount={filteredRecipes.length}
        quickFilter={filters.quickFilter}
        onQuickFilterChange={setQuickFilter}
        activeFiltersCount={activeAdvancedCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
        sortBy={filters.sortBy}
        onSortChange={setSortBy}
      />

      <ActiveFilterChips
        filters={filters}
        ingredientCatalog={ingredientCatalog}
        onRemoveIngredient={removeIngredientFilter}
        onRemoveHabit={toggleHabitFilter}
        onClearMaxTime={() => filters.maxTime && toggleMaxTimeFilter(filters.maxTime)}
        onClearPrice={() => filters.priceLevel && togglePriceFilter(filters.priceLevel)}
        onClearVideoOnly={toggleVideoOnlyFilter}
      />

      {filteredRecipes.length > 0 ? (
        <section className={styles.grid} aria-live="polite">
          {filteredRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              isFavorite={favoriteIds.has(recipe.id)}
              onToggleFavorite={(id) => void toggleFavorite(id)}
            />
          ))}
        </section>
      ) : (
        <div className={styles.emptyState}>
          <p>Aucune recette ne correspond à votre recherche.</p>
          {activeAdvancedCount > 0 || filters.searchQuery || filters.quickFilter === "favs" ? (
            <button
              type="button"
              className={styles.resetEmptyBtn}
              onClick={() => {
                resetAdvancedFilters();
                setSearchQuery("");
                setQuickFilter("all");
              }}
            >
              Réinitialiser les filtres
            </button>
          ) : null}
        </div>
      )}

      <FilterBottomSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        matchingCount={filteredRecipes.length}
        filters={filters}
        ingredientCatalog={ingredientCatalog}
        onAddIngredient={addIngredientFilter}
        onRemoveIngredient={removeIngredientFilter}
        onToggleHabit={toggleHabitFilter}
        onToggleMaxTime={toggleMaxTimeFilter}
        onTogglePrice={togglePriceFilter}
        onToggleVideoOnly={toggleVideoOnlyFilter}
        onResetAll={resetAdvancedFilters}
      />
    </main>
  );
}
