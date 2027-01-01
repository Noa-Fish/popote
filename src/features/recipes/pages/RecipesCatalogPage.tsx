import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { UserTastes } from "../../../domain/models/preferences";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
  hasExplicitCatalogFilter,
  resolveEffectivePreferences,
} from "../../../domain/services/recipeFilter";
import {
  buildCravingCategoryCards,
  buildDishTypeCategoryCards,
  buildMoodCategoryCards,
  buildOccasionCategoryCards,
  buildSeasonalProduceCards,
  buildSweetCategoryCards,
  buildThemeCarousels,
  buildWorldCuisineCards,
  getThemeLabel,
  selectHeroRecipe,
  type CategoryCardItem,
  type ThemeId,
} from "../../../domain/services/recipeThemes";
import {
  fetchLocalWeather,
  readCachedWeather,
  type WeatherSnapshot,
} from "../../../domain/services/weatherService";
import {
  fetchRecentUserActivity,
  readCachedActivity,
  trackUserActivity,
  type UserActivitySnapshot,
} from "../../../storage/adapters/supabase/activityCloudService";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../../household/HouseholdContext";
import { useOptionalProfile } from "../../profile/ProfileContext";
import { PwaInstallBanner } from "../../pwa/components/PwaInstallBanner";
import { ActiveFilterChips } from "../components/ActiveFilterChips";
import { CategoryCardsRow } from "../components/CategoryCardsRow";
import { EmptyCatalogState } from "../components/EmptyCatalogState";
import { FilterBottomSheet } from "../components/FilterBottomSheet";
import { HomeHeroCard } from "../components/HomeHeroCard";
import { RecipeCard } from "../components/RecipeCard";
import { RecipeSearchBar } from "../components/RecipeSearchBar";
import { ThemeCarouselRow } from "../components/ThemeCarouselRow";
import { CATALOG_PAGE_SIZE, useRecipeFilters } from "../context/RecipeFiltersContext";
import styles from "./RecipesCatalogPage.module.css";

const SKELETON_COUNT = 10;

export function RecipesCatalogPage() {
  const navigate = useNavigate();
  const { client = null, user } = useAuth();
  const profileContext = useOptionalProfile();
  const profile = profileContext?.profile ?? null;
  const {
    activeHousehold,
    members,
    needsHousehold,
    recipes,
    stockItems = [],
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
    rememberCatalogScroll,
    peekPendingScroll,
    consumePendingScroll,
    setQuickFilter,
    setSearchQuery,
    addIngredientFilter,
    removeIngredientFilter,
    addExcludedIngredientFilter,
    removeExcludedIngredientFilter,
    toggleHabitFilter,
    toggleDishType,
    setThemeFilter,
    toggleMaxTimeFilter,
    togglePriceFilter,
    toggleVideoOnlyFilter,
    toggleIgnoreMyTastes,
    toggleMemberTastesFilter,
    resetAdvancedFilters,
  } = useRecipeFilters();

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [activitySnapshot, setActivitySnapshot] = useState<UserActivitySnapshot>(() =>
    readCachedActivity(user?.id)
  );
  const [weather, setWeather] = useState<WeatherSnapshot | null>(() => readCachedWeather());
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActivitySnapshot(readCachedActivity(user?.id));
    if (!client || !user || !isOnline) return;
    let cancelled = false;
    void fetchRecentUserActivity(client, user.id).then((snap) => {
      if (!cancelled) {
        setActivitySnapshot(snap);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [client, user, isOnline]);

  useEffect(() => {
    let cancelled = false;
    void fetchLocalWeather(isOnline).then((snap) => {
      if (!cancelled && snap) {
        setWeather(snap);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const effectiveStockItems = useMemo(
    () => (needsHousehold ? [] : stockItems),
    [needsHousehold, stockItems]
  );

  const householdName = needsHousehold ? null : activeHousehold.name;

  const myTastes = useMemo<UserTastes | null>(() => {
    if (!user) return null;
    if (profile) {
      return {
        dietHabits: profile.dietHabits ?? [],
        excludedIngredients: profile.excludedIngredients ?? [],
      };
    }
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
    return null;
  }, [user, profile, members]);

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
        householdName,
        stockItems: effectiveStockItems,
        weather,
        favoriteIds,
        cookedRecipeIds: activitySnapshot.cookedRecipeIds,
        viewedRecipeIds: activitySnapshot.viewedRecipeIds,
        recentRecipeIds: activitySnapshot.recentRecipeIds,
      }),
    [
      recipes,
      filters,
      favoriteIds,
      effectivePrefs,
      householdName,
      effectiveStockItems,
      weather,
      activitySnapshot.cookedRecipeIds,
      activitySnapshot.viewedRecipeIds,
      activitySnapshot.recentRecipeIds,
    ]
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
    resetAdvancedFilters();
  };

  const combinedActiveHabits = useMemo(
    () => Array.from(new Set([...effectivePrefs.activeHabits, ...filters.selectedHabits])),
    [effectivePrefs.activeHabits, filters.selectedHabits]
  );

  const showCarousels = !hasExplicitCatalogFilter(filters) && filters.searchQuery.trim() === "";

  const heroPick = useMemo(
    () =>
      showCarousels
        ? selectHeroRecipe(filteredRecipes, {
            userId: user?.id ?? null,
            householdName,
            activeHabits: combinedActiveHabits,
            excludedIngredients: effectivePrefs.activeExcludedIngredients,
            excludedUtensils: effectivePrefs.householdExcludedUtensils,
            favoriteIds,
            stockItems: effectiveStockItems,
            weather,
          })
        : null,
    [
      showCarousels,
      filteredRecipes,
      user?.id,
      householdName,
      combinedActiveHabits,
      effectivePrefs.activeExcludedIngredients,
      effectivePrefs.householdExcludedUtensils,
      favoriteIds,
      effectiveStockItems,
      weather,
    ]
  );

  const carousels = useMemo(
    () =>
      showCarousels
        ? buildThemeCarousels(filteredRecipes, {
            limit: 12,
            minCount: 5,
            maxCarousels: 20,
            excludeIds: heroPick ? new Set([heroPick.recipe.id]) : undefined,
            signals: {
              userId: user?.id ?? null,
              householdName,
              activeHabits: combinedActiveHabits,
              excludedIngredients: effectivePrefs.activeExcludedIngredients,
              excludedUtensils: effectivePrefs.householdExcludedUtensils,
              favoriteIds,
              stockItems: effectiveStockItems,
              recentRecipeIds: activitySnapshot.recentRecipeIds,
              recentThemeIds: activitySnapshot.recentThemeIds,
              cookedRecipeIds: activitySnapshot.cookedRecipeIds,
              viewedRecipeIds: activitySnapshot.viewedRecipeIds,
              themeClickCounts: activitySnapshot.themeClickCounts,
              weather,
            },
          })
        : [],
    [
      showCarousels,
      filteredRecipes,
      heroPick,
      user?.id,
      householdName,
      combinedActiveHabits,
      effectivePrefs.activeExcludedIngredients,
      effectivePrefs.householdExcludedUtensils,
      favoriteIds,
      effectiveStockItems,
      activitySnapshot.recentRecipeIds,
      activitySnapshot.recentThemeIds,
      activitySnapshot.cookedRecipeIds,
      activitySnapshot.viewedRecipeIds,
      activitySnapshot.themeClickCounts,
      weather,
    ]
  );

  const seasonalCards = useMemo(
    () =>
      showCarousels
        ? buildSeasonalProduceCards(filteredRecipes, {
            excludedIngredients: effectivePrefs.activeExcludedIngredients,
          })
        : [],
    [showCarousels, filteredRecipes, effectivePrefs.activeExcludedIngredients]
  );

  const moodCards = useMemo(
    () =>
      showCarousels
        ? buildMoodCategoryCards(filteredRecipes, {
            excludedUtensils: effectivePrefs.householdExcludedUtensils,
          })
        : [],
    [showCarousels, filteredRecipes, effectivePrefs.householdExcludedUtensils]
  );

  const worldCards = useMemo(
    () => (showCarousels ? buildWorldCuisineCards(filteredRecipes) : []),
    [showCarousels, filteredRecipes]
  );

  const sweetCards = useMemo(
    () => (showCarousels ? buildSweetCategoryCards(filteredRecipes) : []),
    [showCarousels, filteredRecipes]
  );

  const dishTypeCards = useMemo(
    () => (showCarousels ? buildDishTypeCategoryCards(filteredRecipes) : []),
    [showCarousels, filteredRecipes]
  );

  const occasionCards = useMemo(
    () => (showCarousels ? buildOccasionCategoryCards(filteredRecipes) : []),
    [showCarousels, filteredRecipes]
  );

  const cravingCards = useMemo(
    () =>
      showCarousels
        ? buildCravingCategoryCards(filteredRecipes, {
            activeHabits: combinedActiveHabits,
            excludedUtensils: effectivePrefs.householdExcludedUtensils,
          })
        : [],
    [
      showCarousels,
      filteredRecipes,
      combinedActiveHabits,
      effectivePrefs.householdExcludedUtensils,
    ]
  );

  const handleSelectCategoryCard = (item: CategoryCardItem) => {
    if (item.action.kind === "theme") {
      handleSeeAllTheme(item.action.themeId, item.title);
    } else if (item.action.kind === "dishType") {
      rememberCatalogScroll();
      navigate(`/explorer/plat/${encodeURIComponent(item.action.dishType)}`, {
        state: { title: item.title },
      });
    } else {
      rememberCatalogScroll();
      navigate(`/explorer/ingredient/${encodeURIComponent(item.action.ingredientName)}`, {
        state: { title: item.title },
      });
    }
  };

  const activeThemeLabel = useMemo(() => {
    if (filters.theme === null) return undefined;
    return getThemeLabel(filters.theme, {
      householdName,
      weather,
      activeHabits: combinedActiveHabits,
      excludedIngredients: effectivePrefs.activeExcludedIngredients,
    });
  }, [
    filters.theme,
    householdName,
    weather,
    combinedActiveHabits,
    effectivePrefs.activeExcludedIngredients,
  ]);

  const handleToggleFavorite = (id: string) => {
    const isAdding = !favoriteIds.has(id);
    void toggleFavorite(id)
      .then(() => {
        if (isAdding) {
          setActivitySnapshot(
            trackUserActivity(client, {
              userId: user?.id ?? null,
              householdId: needsHousehold ? null : activeHousehold.id,
              eventType: "recipe_favorited",
              targetId: id,
              isOnline,
            })
          );
        }
      })
      .catch(() => {});
  };

  const handleSeeAllTheme = (themeId: ThemeId, customTitle?: string) => {
    setActivitySnapshot(
      trackUserActivity(client, {
        userId: user?.id ?? null,
        householdId: needsHousehold ? null : activeHousehold.id,
        eventType: "theme_opened",
        targetId: themeId,
        isOnline,
      })
    );
    rememberCatalogScroll();
    navigate(
      `/explorer/theme/${encodeURIComponent(themeId)}`,
      customTitle ? { state: { title: customTitle } } : undefined
    );
  };

  const hasMore = !showCarousels && visibleCount < filteredRecipes.length;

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
              <div className={styles.skeletonTile} />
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
  const fridgeFirst = carousels[0]?.id === "fridge" ? carousels[0] : null;
  const remainingCarousels = fridgeFirst ? carousels.slice(1) : carousels;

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

      <ActiveFilterChips
        filters={filters}
        ingredientCatalog={ingredientCatalog}
        currentUserAvatarUrl={profile?.avatarUrl}
        currentUserFirstName={profile?.firstName}
        myTastesActive={effectivePrefs.myTastesActive}
        activeMemberTastes={activeMemberTastes}
        onDisableMyTastes={toggleIgnoreMyTastes}
        onRemoveMemberTastes={toggleMemberTastesFilter}
        onRemoveIngredient={removeIngredientFilter}
        onRemoveExcludedIngredient={removeExcludedIngredientFilter}
        onRemoveHabit={toggleHabitFilter}
        onToggleDishType={toggleDishType}
        themeLabel={activeThemeLabel}
        onClearTheme={() => setThemeFilter(null)}
        onClearMaxTime={() => filters.maxTime && toggleMaxTimeFilter(filters.maxTime)}
        onClearPrice={() => filters.priceLevel && togglePriceFilter(filters.priceLevel)}
        onClearVideoOnly={toggleVideoOnlyFilter}
      />

      {showCarousels && carousels.length > 0 ? (
        <div className={styles.carousels} aria-live="polite">
          {fridgeFirst ? (
            <ThemeCarouselRow
              key={fridgeFirst.id}
              carousel={fridgeFirst}
              priority
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ) : null}

          {heroPick ? (
            <HomeHeroCard hero={heroPick} onOpenRecipe={rememberViewedRecipe} />
          ) : null}

          {remainingCarousels.slice(0, 2).map((carousel, idx) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              priority={!fridgeFirst && idx === 0}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="seasonal"
            title="C'est de saison !"
            subtitle="Les produits du moment à cuisiner maintenant"
            items={seasonalCards}
            layout="pill"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(2, 5).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="moods"
            title="Des idées selon vos envies"
            subtitle="Explorer en un geste"
            items={moodCards}
            layout="editorial"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(5, 8).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="dish-types"
            title="Par type de plat"
            subtitle="De l'apéro jusqu'au dessert"
            items={dishTypeCards}
            layout="pill"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(8, 11).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="world"
            title="Tour du monde"
            subtitle="Voyagez sans quitter votre cuisine"
            items={worldCards}
            layout="pill"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(11, 14).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="occasions"
            title="Selon le moment"
            subtitle="Du brunch du dimanche à la lunchbox"
            items={occasionCards}
            layout="editorial"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(14, 17).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="sweet"
            title="Envies sucrées & goûter"
            subtitle="Desserts, gâteaux, crêpes & chocolat"
            items={sweetCards}
            layout="pill"
            onSelect={handleSelectCategoryCard}
          />

          {remainingCarousels.slice(17).map((carousel) => (
            <ThemeCarouselRow
              key={carousel.id}
              carousel={carousel}
              isFavorite={(id) => favoriteIds.has(id)}
              favoriteDisabled={!isOnline}
              lastViewedRecipeId={lastViewedRecipeId}
              onOpenRecipe={rememberViewedRecipe}
              onToggleFavorite={handleToggleFavorite}
              onSeeAll={handleSeeAllTheme}
            />
          ))}

          <CategoryCardsRow
            id="cravings"
            title="Par envie gourmande"
            subtitle="Pâtes, gratins, soupes & réconfort"
            items={cravingCards}
            layout="pill"
            onSelect={handleSelectCategoryCard}
          />
        </div>
      ) : filteredRecipes.length > 0 ? (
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
                onToggleFavorite={handleToggleFavorite}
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
      ) : filters.quickFilter === "favs" && favoriteIds.size === 0 ? (
        <div className={styles.emptyState}>
          <p>Vous n'avez pas encore de favoris.</p>
          <p className={styles.emptyEquipmentHint}>
            Touchez le cœur d'une recette pour la retrouver ici.
          </p>
        </div>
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
        currentUserAvatarUrl={profile?.avatarUrl}
        currentUserFirstName={profile?.firstName}
        myTastesActive={effectivePrefs.myTastesActive}
        hasMyTastesConfigured={effectivePrefs.hasMyTastesConfigured}
        otherMembersWithTastes={effectivePrefs.otherMembersWithTastes}
        onAddIngredient={addIngredientFilter}
        onRemoveIngredient={removeIngredientFilter}
        onAddExcludedIngredient={addExcludedIngredientFilter}
        onRemoveExcludedIngredient={removeExcludedIngredientFilter}
        onToggleIgnoreMyTastes={toggleIgnoreMyTastes}
        onToggleMemberTastes={toggleMemberTastesFilter}
        onToggleHabit={toggleHabitFilter}
        onToggleDishType={toggleDishType}
        onToggleMaxTime={toggleMaxTimeFilter}
        onTogglePrice={togglePriceFilter}
        onToggleVideoOnly={toggleVideoOnlyFilter}
        onResetAll={handleResetAdvanced}
      />
    </main>
  );
}
