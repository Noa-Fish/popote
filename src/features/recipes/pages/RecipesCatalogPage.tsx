import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { UserProfile } from "../../../domain/models/household";
import type { UserTastes } from "../../../domain/models/preferences";
import type { HabitKey } from "../../../domain/models/recipe";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
  resolveEffectivePreferences,
} from "../../../domain/services/recipeFilter";
import { getUserProfile } from "../../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../../household/HouseholdContext";
import { PwaInstallBanner } from "../../pwa/components/PwaInstallBanner";
import { ActiveFilterChips } from "../components/ActiveFilterChips";
import { EmptyCatalogState } from "../components/EmptyCatalogState";
import { FilterBottomSheet } from "../components/FilterBottomSheet";
import { RecipeCard } from "../components/RecipeCard";
import { RecipeSearchBar } from "../components/RecipeSearchBar";
import { RecipeToolbar } from "../components/RecipeToolbar";
import { CATALOG_PAGE_SIZE, useRecipeFilters } from "../context/RecipeFiltersContext";
import styles from "./RecipesCatalogPage.module.css";

const SKELETON_COUNT = 10;

function readCachedUserTastes(userId: string): UserTastes | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(`popote_user_profile_${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const dietHabits = Array.isArray(parsed.dietHabits) ? (parsed.dietHabits as HabitKey[]) : [];
    const excludedIngredients = Array.isArray(parsed.excludedIngredients)
      ? parsed.excludedIngredients.filter((x): x is string => typeof x === "string")
      : [];
    return { dietHabits, excludedIngredients };
  } catch {
    return null;
  }
}

export function RecipesCatalogPage() {
  const { client, user } = useAuth();
  const {
    activeHousehold,
    members,
    needsHousehold,
    recipes,
    ingredientCatalog,
    favoriteIds,
    isOnline,
    isSyncingCatalog,
    isLoading,
    error,
    toggleFavorite,
  } = useHousehold();
  const {
    filters,
    visibleCount,
    setVisibleCount,
    lastViewedRecipeId,
    rememberViewedRecipe,
    peekPendingScroll,
    consumePendingScroll,
    setQuickFilter,
    setSearchQuery,
    addIngredientFilter,
    removeIngredientFilter,
    addExcludedIngredientFilter,
    removeExcludedIngredientFilter,
    toggleHabitFilter,
    toggleMaxTimeFilter,
    togglePriceFilter,
    toggleVideoOnlyFilter,
    toggleIgnoreMyTastes,
    toggleMemberTastesFilter,
    setSortBy,
    resetAdvancedFilters,
  } = useRecipeFilters();

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [fallbackTastes, setFallbackTastes] = useState<UserTastes | null>(() =>
    user ? readCachedUserTastes(user.id) : null
  );
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Keep fallback tastes synced from local cache and (when without household) from Supabase profile.
  useEffect(() => {
    if (!user) {
      setFallbackTastes(null);
      return;
    }
    setFallbackTastes(readCachedUserTastes(user.id));

    if (!client || !isOnline || !needsHousehold) return;
    let cancelled = false;
    void getUserProfile(client, user.id)
      .then((profile) => {
        if (cancelled) return;
        setFallbackTastes({
          dietHabits: profile.dietHabits ?? [],
          excludedIngredients: profile.excludedIngredients ?? [],
        });
      })
      .catch(() => {
        // Offline / transient error: keep cached fallback
      });
    return () => {
      cancelled = true;
    };
  }, [client, user, isOnline, needsHousehold]);

  const myTastes = useMemo<UserTastes | null>(() => {
    if (!user) return null;
    const selfMember = members.find((m) => m.userId === user.id);
    if (
      selfMember &&
      (selfMember.dietHabits !== undefined || selfMember.excludedIngredients !== undefined)
    ) {
      return {
        dietHabits: selfMember.dietHabits ?? [],
        excludedIngredients: selfMember.excludedIngredients ?? [],
      };
    }
    return fallbackTastes;
  }, [user, members, fallbackTastes]);

  const effectivePrefs = useMemo(
    () =>
      resolveEffectivePreferences({
        myTastes,
        ignoreMyTastes: filters.ignoreMyTastes,
        householdMembers: needsHousehold ? [] : members,
        selectedMemberIds: filters.selectedMemberIds,
        householdExcludedUtensils: needsHousehold ? [] : activeHousehold.excludedUtensils,
        currentUserId: user?.id ?? null,
      }),
    [
      myTastes,
      filters.ignoreMyTastes,
      filters.selectedMemberIds,
      needsHousehold,
      members,
      activeHousehold.excludedUtensils,
      user?.id,
    ]
  );

  const activeMemberTastes = useMemo(() => {
    if (filters.selectedMemberIds.length === 0) return [];
    const selectedSet = new Set(filters.selectedMemberIds);
    return effectivePrefs.otherMembersWithTastes.filter((m) => selectedSet.has(m.userId));
  }, [effectivePrefs.otherMembersWithTastes, filters.selectedMemberIds]);

  const filteredRecipes = useMemo(
    () =>
      filterAndSortRecipes(recipes, filters, favoriteIds, {
        activeHabits: effectivePrefs.activeHabits,
        activeExcludedIngredients: effectivePrefs.activeExcludedIngredients,
        householdExcludedUtensils: effectivePrefs.householdExcludedUtensils,
      }),
    [recipes, filters, favoriteIds, effectivePrefs]
  );

  const activeAdvancedCount = useMemo(
    () =>
      countActiveAdvancedFilters(filters, {
        myTastesActive: effectivePrefs.myTastesActive,
        activeSelectedMemberCount: activeMemberTastes.length,
      }),
    [filters, effectivePrefs.myTastesActive, activeMemberTastes.length]
  );

  const handleResetAdvanced = () => {
    resetAdvancedFilters({ disableMyTastes: effectivePrefs.hasMyTastesConfigured });
  };

  const hasMore = visibleCount < filteredRecipes.length;

  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === "undefined") return;
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + CATALOG_PAGE_SIZE, filteredRecipes.length));
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, filteredRecipes.length, setVisibleCount]);

  const visibleRecipes = useMemo(
    () => filteredRecipes.slice(0, visibleCount),
    [filteredRecipes, visibleCount]
  );

  // Restore exact card viewport position when returning from a recipe detail page.
  // Peek first and consume only after the scroll commits so React StrictMode double-mounts stay safe.
  useEffect(() => {
    if (isLoading || visibleRecipes.length === 0) return;
    const saved = peekPendingScroll();
    if (!saved) return;

    const scrollToInstant = (top: number) => {
      try {
        window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
      } catch {
        window.scrollTo(0, top);
      }
    };

    let raf1 = 0;
    let raf2 = 0;

    raf1 = window.requestAnimationFrame(() => {
      scrollToInstant(saved.scrollY);
      raf2 = window.requestAnimationFrame(() => {
        consumePendingScroll();
        if (!lastViewedRecipeId) return;
        const cardEl = Array.from(document.querySelectorAll<HTMLElement>("[data-recipe-id]")).find(
          (el) => el.dataset.recipeId === lastViewedRecipeId
        );
        if (!cardEl) return;

        const rect = cardEl.getBoundingClientRect();
        if (saved.cardOffsetTop !== null) {
          const delta = rect.top - saved.cardOffsetTop;
          if (Math.abs(delta) > 1) {
            scrollToInstant(Math.max(0, window.scrollY + delta));
          }
          return;
        }

        const viewportH = window.innerHeight || document.documentElement.clientHeight;
        if (rect.bottom < 0 || rect.top > viewportH) {
          try {
            cardEl.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
          } catch {
            cardEl.scrollIntoView?.({ block: "center" });
          }
        }
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [isLoading, visibleRecipes.length, lastViewedRecipeId, peekPendingScroll, consumePendingScroll]);

  const isInitialSyncing = recipes.length === 0 && isSyncingCatalog;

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
  const excludedEquipmentCount = effectivePrefs.householdExcludedUtensils.length;

  return (
    <main id="main-content" className="container">
      <h1 className="sr-only">Catalogue des recettes</h1>
      <PwaInstallBanner />
      <RecipeSearchBar
        query={filters.searchQuery}
        onQueryChange={setSearchQuery}
        ingredientCatalog={ingredientCatalog}
        onSelectIngredient={addIngredientFilter}
        activeFiltersCount={activeAdvancedCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
      />

      <RecipeToolbar
        quickFilter={filters.quickFilter}
        onQuickFilterChange={setQuickFilter}
        sortBy={filters.sortBy}
        onSortChange={setSortBy}
      />

      <ActiveFilterChips
        filters={filters}
        ingredientCatalog={ingredientCatalog}
        myTastesActive={effectivePrefs.myTastesActive}
        activeMemberTastes={activeMemberTastes}
        onDisableMyTastes={toggleIgnoreMyTastes}
        onRemoveMemberTastes={toggleMemberTastesFilter}
        onRemoveIngredient={removeIngredientFilter}
        onRemoveExcludedIngredient={removeExcludedIngredientFilter}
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
                favoriteDisabled={!isOnline}
                isLastViewed={recipe.id === lastViewedRecipeId}
                onOpenRecipe={rememberViewedRecipe}
                onToggleFavorite={(id) => void toggleFavorite(id).catch(() => {})}
              />
            ))}
          </section>

          {hasMore ? (
            <div ref={loadMoreRef} className={styles.loadMoreWrap}>
              <button
                type="button"
                className={styles.loadMoreBtn}
                onClick={() =>
                  setVisibleCount((prev) => Math.min(prev + CATALOG_PAGE_SIZE, filteredRecipes.length))
                }
              >
                Afficher {Math.min(CATALOG_PAGE_SIZE, remainingCount)} recettes de plus (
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
                handleResetAdvanced();
                setSearchQuery("");
                setQuickFilter("all");
              }}
            >
              Réinitialiser les filtres
            </button>
          ) : null}
          {excludedEquipmentCount > 0 ? (
            <p className={styles.emptyEquipmentHint}>
              {excludedEquipmentCount} équipement{excludedEquipmentCount > 1 ? "s" : ""} exclu
              {excludedEquipmentCount > 1 ? "s" : ""} dans votre foyer ·{" "}
              <Link to="/foyer" className={styles.emptyEquipmentLink}>
                Modifier dans Foyer
              </Link>
            </p>
          ) : null}
        </div>
      )}

      <FilterBottomSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        matchingCount={filteredRecipes.length}
        filters={filters}
        ingredientCatalog={ingredientCatalog}
        myTastesActive={effectivePrefs.myTastesActive}
        hasMyTastesConfigured={effectivePrefs.hasMyTastesConfigured}
        otherMembersWithTastes={effectivePrefs.otherMembersWithTastes}
        householdExcludedUtensilsCount={excludedEquipmentCount}
        needsHousehold={needsHousehold}
        onAddIngredient={addIngredientFilter}
        onRemoveIngredient={removeIngredientFilter}
        onAddExcludedIngredient={addExcludedIngredientFilter}
        onRemoveExcludedIngredient={removeExcludedIngredientFilter}
        onToggleIgnoreMyTastes={toggleIgnoreMyTastes}
        onToggleMemberTastes={toggleMemberTastesFilter}
        onToggleHabit={toggleHabitFilter}
        onToggleMaxTime={toggleMaxTimeFilter}
        onTogglePrice={togglePriceFilter}
        onToggleVideoOnly={toggleVideoOnlyFilter}
        onResetAll={handleResetAdvanced}
      />
    </main>
  );
}
