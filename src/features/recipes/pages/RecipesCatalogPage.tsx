import { useEffect, useMemo, useRef, useState } from "react";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
} from "../../../domain/services/recipeFilter";
import { useSyncStatus } from "../../../storage/StorageContext";
import { useHousehold } from "../../household/HouseholdContext";
import { ActiveFilterChips } from "../components/ActiveFilterChips";
import { EmptyCatalogState } from "../components/EmptyCatalogState";
import { FilterBottomSheet } from "../components/FilterBottomSheet";
import { RecipeCard } from "../components/RecipeCard";
import { RecipeSearchBar } from "../components/RecipeSearchBar";
import { RecipeToolbar } from "../components/RecipeToolbar";
import { useRecipeFilters } from "../context/RecipeFiltersContext";
import styles from "./RecipesCatalogPage.module.css";

const PAGE_SIZE = 30;
const SKELETON_COUNT = 10;

export function RecipesCatalogPage() {
  const { recipes, ingredientCatalog, favoriteIds, isLoading, error, toggleFavorite } =
    useHousehold();
  const { syncStatus } = useSyncStatus();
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
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const filteredRecipes = useMemo(
    () => filterAndSortRecipes(recipes, filters, favoriteIds),
    [recipes, filters, favoriteIds]
  );

  const activeAdvancedCount = useMemo(() => countActiveAdvancedFilters(filters), [filters]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters]);

  const hasMore = visibleCount < filteredRecipes.length;

  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === "undefined") return;
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRecipes.length));
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, filteredRecipes.length]);

  const visibleRecipes = useMemo(
    () => filteredRecipes.slice(0, visibleCount),
    [filteredRecipes, visibleCount]
  );

  const isInitialSyncing = recipes.length === 0 && syncStatus.state === "syncing";

  if (isLoading || isInitialSyncing) {
    return (
      <main id="main-content" className="container">
        <h1 className="sr-only">Catalogue des recettes</h1>
        <p className={styles.loadingBanner}>
          {isInitialSyncing
            ? "Synchronisation du catalogue de recettes…"
            : "Chargement de vos recettes…"}
        </p>
        <section className={styles.grid} aria-busy="true" aria-label="Chargement des recettes">
          {Array.from({ length: SKELETON_COUNT }, (_, idx) => (
            <div key={idx} className={styles.skeletonCard} aria-hidden="true">
              <div className={styles.skeletonAvatar} />
              <div className={styles.skeletonLine} />
              <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
            </div>
          ))}
        </section>
      </main>
    );
  }

  if (error) {
    return (
      <main id="main-content" className="container">
        <h1 className="sr-only">Catalogue des recettes</h1>
        <p className={styles.emptyState}>{error}</p>
      </main>
    );
  }

  if (recipes.length === 0) {
    return (
      <main id="main-content" className="container">
        <EmptyCatalogState />
      </main>
    );
  }

  const remainingCount = filteredRecipes.length - visibleRecipes.length;

  return (
    <main id="main-content" className="container">
      <h1 className="sr-only">Catalogue des recettes</h1>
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
        <>
          <section className={styles.grid} aria-live="polite">
            {visibleRecipes.map((recipe, idx) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                priority={idx < 4}
                isFavorite={favoriteIds.has(recipe.id)}
                onToggleFavorite={(id) => void toggleFavorite(id)}
              />
            ))}
          </section>

          {hasMore ? (
            <div ref={loadMoreRef} className={styles.loadMoreWrap}>
              <button
                type="button"
                className={styles.loadMoreBtn}
                onClick={() =>
                  setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredRecipes.length))
                }
              >
                Afficher {Math.min(PAGE_SIZE, remainingCount)} recettes de plus (
                {remainingCount.toLocaleString("fr-FR")} restantes)
              </button>
            </div>
          ) : null}
        </>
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
