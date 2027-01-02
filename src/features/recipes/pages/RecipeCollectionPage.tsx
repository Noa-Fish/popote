import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeftIcon } from "../../../components/ui/Icons";
import { RecipeGridSkeleton } from "../../../components/ui/Skeleton";
import type { UserTastes } from "../../../domain/models/preferences";
import type { HabitKey } from "../../../domain/models/recipe";
import {
  countActiveAdvancedFilters,
  filterAndSortRecipes,
  resolveEffectivePreferences,
  type RecipeFilterState,
} from "../../../domain/services/recipeFilter";
import {
  DISH_TYPE_ORDER,
  getThemeLabel,
  THEME_LABELS,
  type DishType,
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
import { ActiveFilterChips } from "../components/ActiveFilterChips";
import { EmptyCatalogState } from "../components/EmptyCatalogState";
import { FilterBottomSheet } from "../components/FilterBottomSheet";
import { RecipeCard } from "../components/RecipeCard";
import { RecipeSearchBar } from "../components/RecipeSearchBar";
import { CATALOG_PAGE_SIZE, useRecipeFilters } from "../context/RecipeFiltersContext";
import styles from "./RecipeCollectionPage.module.css";

const SKELETON_COUNT = 10;

const DISH_TYPE_PLURAL_LABELS: Record<DishType, string> = {
  aperitif: "Apéritif",
  entree: "Entrées",
  plat: "Plats",
  dessert: "Desserts",
  boisson: "Boissons",
  sauce: "Sauces",
};

function capitalizeFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase("fr-FR") + value.slice(1);
}

export interface RecipeCollectionPageProps {
  mode: "favorites" | "theme" | "dishType" | "ingredient";
}

export function RecipeCollectionPage({ mode }: RecipeCollectionPageProps) {
  const { themeId, dishType, ingredient } = useParams<{
    themeId?: string;
    dishType?: string;
    ingredient?: string;
  }>();
  const location = useLocation();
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
    filters: globalFilters,
    lastViewedRecipeId,
    rememberViewedRecipe,
    toggleHabitFilter,
    toggleIgnoreMyTastes,
    toggleMemberTastesFilter,
  } = useRecipeFilters();

  const decodedThemeId = themeId ? decodeURIComponent(themeId) : "";
  const validThemeId =
    mode === "theme" && Object.prototype.hasOwnProperty.call(THEME_LABELS, decodedThemeId)
      ? (decodedThemeId as ThemeId)
      : null;

  const decodedDishType = dishType ? decodeURIComponent(dishType) : "";
  const validDishType =
    mode === "dishType" && DISH_TYPE_ORDER.includes(decodedDishType as DishType)
      ? (decodedDishType as DishType)
      : null;

  const decodedIngredient = ingredient ? decodeURIComponent(ingredient).trim() : "";
  const baseIngredientLower = decodedIngredient.toLowerCase();

  const collectionKey = `${mode}:${decodedThemeId}:${decodedDishType}:${baseIngredientLower}`;

  const [localQuery, setLocalQuery] = useState("");
  const [localIngredients, setLocalIngredients] = useState<string[]>([]);
  const [localExcluded, setLocalExcluded] = useState<string[]>([]);
  const [localDishTypes, setLocalDishTypes] = useState<DishType[]>([]);
  const [localMaxTime, setLocalMaxTime] = useState<number | null>(null);
  const [localPriceLevel, setLocalPriceLevel] = useState<number | null>(null);
  const [localVideoOnly, setLocalVideoOnly] = useState(false);

  // Favorites starts permissive so all saved favorites appear and match Profil/Foyer counts.
  const [favIgnoreMyTastes, setFavIgnoreMyTastes] = useState(true);
  const [favMemberIds, setFavMemberIds] = useState<string[]>([]);
  const [favHabits, setFavHabits] = useState<HabitKey[]>([]);

  const [visibleCount, setVisibleCount] = useState(CATALOG_PAGE_SIZE);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [floatingBarVisible, setFloatingBarVisible] = useState(false);
  const [activitySnapshot, setActivitySnapshot] = useState<UserActivitySnapshot>(() =>
    readCachedActivity(user?.id)
  );
  const [weather, setWeather] = useState<WeatherSnapshot | null>(() => readCachedWeather());
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const floatingBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFloatingBarVisible(false);
    if (typeof window === "undefined") return;
    let lastY = Math.max(0, window.scrollY || 0);
    let upAccum = 0;
    let downAccum = 0;

    const onScroll = () => {
      const y = window.scrollY || 0;
      const docEl = document.documentElement;
      const maxScroll = Math.max(0, docEl.scrollHeight - window.innerHeight);

      if (y <= 0 || y < 110) {
        setFloatingBarVisible(false);
        upAccum = 0;
        downAccum = 0;
        lastY = Math.max(0, y);
        return;
      }

      if (maxScroll > 0 && y >= maxScroll - 4) {
        lastY = y;
        return;
      }

      const delta = y - lastY;
      lastY = y;

      if (delta < 0) {
        upAccum += -delta;
        downAccum = 0;
        if (upAccum >= 12) {
          setFloatingBarVisible(true);
        }
      } else if (delta > 0) {
        downAccum += delta;
        upAccum = 0;
        if (
          downAccum >= 16 &&
          !floatingBarRef.current?.contains(document.activeElement)
        ) {
          setFloatingBarVisible(false);
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [collectionKey]);

  useEffect(() => {
    setLocalQuery("");
    setLocalIngredients([]);
    setLocalExcluded([]);
    setLocalDishTypes([]);
    setLocalMaxTime(null);
    setLocalPriceLevel(null);
    setLocalVideoOnly(false);
    setFavIgnoreMyTastes(true);
    setFavMemberIds([]);
    setFavHabits([]);
    setVisibleCount(CATALOG_PAGE_SIZE);
    setFilterSheetOpen(false);
    window.scrollTo(0, 0);
  }, [collectionKey]);

  useEffect(() => {
    if (mode !== "theme") return;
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
  }, [mode, client, user, isOnline]);

  useEffect(() => {
    if (mode !== "theme") return;
    let cancelled = false;
    void fetchLocalWeather(isOnline).then((snap) => {
      if (!cancelled && snap) {
        setWeather(snap);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, isOnline]);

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

  const activeIgnoreMyTastes =
    mode === "favorites" ? favIgnoreMyTastes : globalFilters.ignoreMyTastes;
  const activeMemberIds = mode === "favorites" ? favMemberIds : globalFilters.selectedMemberIds;
  const activeSelectedHabits = mode === "favorites" ? favHabits : globalFilters.selectedHabits;

  const effectivePrefs = useMemo(
    () =>
      resolveEffectivePreferences({
        myTastes,
        ignoreMyTastes: activeIgnoreMyTastes,
        householdMembers: needsHousehold ? [] : members,
        selectedMemberIds: activeMemberIds,
        householdExcludedUtensils:
          mode === "favorites" || needsHousehold ? [] : activeHousehold.excludedUtensils,
        currentUserId: user?.id ?? null,
      }),
    [
      myTastes,
      activeIgnoreMyTastes,
      needsHousehold,
      members,
      activeMemberIds,
      mode,
      activeHousehold.excludedUtensils,
      user?.id,
    ]
  );

  const combinedActiveHabits = useMemo(
    () => Array.from(new Set([...effectivePrefs.activeHabits, ...activeSelectedHabits])),
    [effectivePrefs.activeHabits, activeSelectedHabits]
  );

  const activeMemberTastes = useMemo(() => {
    if (activeMemberIds.length === 0) return [];
    const selectedSet = new Set(activeMemberIds);
    return effectivePrefs.otherMembersWithTastes.filter((m) => selectedSet.has(m.userId));
  }, [effectivePrefs.otherMembersWithTastes, activeMemberIds]);

  const collectionFilterState = useMemo<RecipeFilterState>(
    () => ({
      quickFilter: mode === "favorites" ? "favs" : "all",
      searchQuery: localQuery,
      selectedIngredients:
        mode === "ingredient" && baseIngredientLower
          ? Array.from(new Set([baseIngredientLower, ...localIngredients]))
          : localIngredients,
      excludedIngredients: localExcluded,
      selectedHabits: activeSelectedHabits,
      dishTypes: mode === "dishType" && validDishType ? [validDishType] : localDishTypes,
      theme: mode === "theme" ? validThemeId : null,
      maxTime: localMaxTime,
      priceLevel: localPriceLevel,
      videoOnly: localVideoOnly,
      ignoreMyTastes: activeIgnoreMyTastes,
      selectedMemberIds: activeMemberIds,
      sortBy: "default",
    }),
    [
      mode,
      localQuery,
      baseIngredientLower,
      localIngredients,
      localExcluded,
      activeSelectedHabits,
      validDishType,
      localDishTypes,
      validThemeId,
      localMaxTime,
      localPriceLevel,
      localVideoOnly,
      activeIgnoreMyTastes,
      activeMemberIds,
    ]
  );

  const displayFilterState = useMemo<RecipeFilterState>(
    () => ({
      ...collectionFilterState,
      quickFilter: "all",
      theme: null,
      dishTypes: mode === "dishType" ? [] : localDishTypes,
      selectedIngredients: localIngredients,
    }),
    [collectionFilterState, mode, localDishTypes, localIngredients]
  );

  const matchingRecipes = useMemo(
    () =>
      filterAndSortRecipes(recipes, collectionFilterState, favoriteIds, {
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
      collectionFilterState,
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

  const activeFiltersCount = useMemo(
    () =>
      countActiveAdvancedFilters(displayFilterState, {
        myTastesActive: effectivePrefs.myTastesActive,
        activeSelectedMemberCount: activeMemberTastes.length,
      }),
    [displayFilterState, effectivePrefs.myTastesActive, activeMemberTastes.length]
  );

  const stateTitle =
    location.state &&
    typeof location.state === "object" &&
    "title" in location.state &&
    typeof (location.state as { title?: unknown }).title === "string"
      ? (location.state as { title: string }).title
      : null;

  const pageTitle = useMemo(() => {
    if (mode === "favorites") return "Mes favoris";
    if (mode === "theme" && validThemeId) {
      return (
        stateTitle ||
        getThemeLabel(validThemeId, {
          householdName,
          weather,
          activeHabits: combinedActiveHabits,
          excludedIngredients: effectivePrefs.activeExcludedIngredients,
        })
      );
    }
    if (mode === "dishType" && validDishType) {
      return stateTitle || DISH_TYPE_PLURAL_LABELS[validDishType];
    }
    return (
      stateTitle ||
      ingredientCatalog.get(baseIngredientLower)?.name ||
      capitalizeFirst(decodedIngredient)
    );
  }, [
    mode,
    validThemeId,
    validDishType,
    stateTitle,
    householdName,
    weather,
    combinedActiveHabits,
    effectivePrefs.activeExcludedIngredients,
    ingredientCatalog,
    baseIngredientLower,
    decodedIngredient,
  ]);

  const hasMore = visibleCount < matchingRecipes.length;

  useEffect(() => {
    if (!hasMore || typeof IntersectionObserver === "undefined") return;
    const node = loadMoreRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(prev + CATALOG_PAGE_SIZE, matchingRecipes.length));
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, matchingRecipes.length]);

  if (mode === "theme" && !validThemeId) return <Navigate to="/" replace />;
  if (mode === "dishType" && !validDishType) return <Navigate to="/" replace />;
  if (mode === "ingredient" && !baseIngredientLower) return <Navigate to="/" replace />;

  const visibleRecipes = matchingRecipes.slice(0, visibleCount);
  const remainingCount = matchingRecipes.length - visibleRecipes.length;

  const handleBack = () => {
    if (location.key !== "default") {
      navigate(-1);
    } else {
      navigate(mode === "favorites" ? "/profil" : "/");
    }
  };

  const addLocalIngredient = (nameLower: string) => {
    const cleaned = nameLower.trim().toLowerCase();
    if (!cleaned) return;
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalIngredients((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
  };

  const removeLocalIngredient = (nameLower: string) => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalIngredients((prev) => prev.filter((item) => item !== nameLower));
  };

  const addLocalExcluded = (nameLower: string) => {
    const cleaned = nameLower.trim().toLowerCase();
    if (!cleaned) return;
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalExcluded((prev) => (prev.includes(cleaned) ? prev : [...prev, cleaned]));
  };

  const removeLocalExcluded = (nameLower: string) => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalExcluded((prev) => prev.filter((item) => item !== nameLower));
  };

  const toggleLocalDishType = (type: DishType) => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalDishTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
  };

  const handleToggleHabit = (habit: HabitKey) => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    if (mode === "favorites") {
      setFavHabits((prev) =>
        prev.includes(habit) ? prev.filter((item) => item !== habit) : [...prev, habit]
      );
      return;
    }
    toggleHabitFilter(habit);
  };

  const handleToggleIgnoreMyTastes = () => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    if (mode === "favorites") {
      setFavIgnoreMyTastes((prev) => !prev);
      return;
    }
    toggleIgnoreMyTastes();
  };

  const handleToggleMemberTastes = (memberUserId: string) => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    if (mode === "favorites") {
      setFavMemberIds((prev) =>
        prev.includes(memberUserId)
          ? prev.filter((item) => item !== memberUserId)
          : [...prev, memberUserId]
      );
      return;
    }
    toggleMemberTastesFilter(memberUserId);
  };

  const handleResetLocalFilters = () => {
    setVisibleCount(CATALOG_PAGE_SIZE);
    setLocalIngredients([]);
    setLocalExcluded([]);
    setLocalDishTypes([]);
    setLocalMaxTime(null);
    setLocalPriceLevel(null);
    setLocalVideoOnly(false);
    if (mode === "favorites") {
      setFavIgnoreMyTastes(true);
      setFavMemberIds([]);
      setFavHabits([]);
    }
  };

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

  const hasLocalResettableFilters =
    localQuery.trim() !== "" ||
    localIngredients.length > 0 ||
    localExcluded.length > 0 ||
    localDishTypes.length > 0 ||
    localMaxTime !== null ||
    localPriceLevel !== null ||
    localVideoOnly ||
    (mode === "favorites" &&
      (!favIgnoreMyTastes || favMemberIds.length > 0 || favHabits.length > 0));

  const isInitialSyncing = recipes.length === 0 && isSyncingCatalog;

  return (
    <main id="main-content" className={`container ${styles.page}`}>
      {floatingBarVisible ? (
        <div
          ref={floatingBarRef}
          className={styles.floatingBar}
          data-testid="collection-sticky-bar"
        >
          <div className={styles.floatingBarInner}>
            <button
              type="button"
              className={styles.backBtn}
              aria-label="Retour"
              onClick={handleBack}
            >
              <ChevronLeftIcon className={styles.backIcon} />
            </button>
            <div className={styles.floatingSearchWrap}>
              <RecipeSearchBar
                query={localQuery}
                onQueryChange={(next) => {
                  setVisibleCount(CATALOG_PAGE_SIZE);
                  setLocalQuery(next);
                }}
                ingredientCatalog={ingredientCatalog}
                onSelectIngredient={addLocalIngredient}
                activeFiltersCount={activeFiltersCount}
                onOpenFilters={() => setFilterSheetOpen(true)}
                placeholder={`Rechercher dans ${pageTitle}…`}
              />
            </div>
          </div>
        </div>
      ) : null}

      <header className={styles.header}>
        <button
          type="button"
          className={styles.backBtn}
          aria-label="Retour"
          onClick={handleBack}
        >
          <ChevronLeftIcon className={styles.backIcon} />
        </button>
        <div className={styles.heading}>
          <h1 className={styles.title}>{pageTitle}</h1>
          {!isLoading && !isInitialSyncing ? (
            <span className={styles.count}>
              {matchingRecipes.length} recette{matchingRecipes.length > 1 ? "s" : ""}
            </span>
          ) : null}
        </div>
      </header>

      <RecipeSearchBar
        query={localQuery}
        onQueryChange={(next) => {
          setVisibleCount(CATALOG_PAGE_SIZE);
          setLocalQuery(next);
        }}
        ingredientCatalog={ingredientCatalog}
        onSelectIngredient={addLocalIngredient}
        activeFiltersCount={activeFiltersCount}
        onOpenFilters={() => setFilterSheetOpen(true)}
        placeholder={`Rechercher dans ${pageTitle}…`}
      />

      <ActiveFilterChips
        filters={displayFilterState}
        ingredientCatalog={ingredientCatalog}
        currentUserAvatarUrl={profile?.avatarUrl}
        currentUserFirstName={profile?.firstName}
        myTastesActive={effectivePrefs.myTastesActive}
        activeMemberTastes={activeMemberTastes}
        onDisableMyTastes={handleToggleIgnoreMyTastes}
        onRemoveMemberTastes={handleToggleMemberTastes}
        onRemoveIngredient={removeLocalIngredient}
        onRemoveExcludedIngredient={removeLocalExcluded}
        onRemoveHabit={handleToggleHabit}
        onToggleDishType={mode === "dishType" ? undefined : toggleLocalDishType}
        onClearMaxTime={() => setLocalMaxTime(null)}
        onClearPrice={() => setLocalPriceLevel(null)}
        onClearVideoOnly={() => setLocalVideoOnly(false)}
      />

      {isLoading || isInitialSyncing ? (
        <RecipeGridSkeleton
          count={SKELETON_COUNT}
          syncMessage={
            isInitialSyncing ? "Synchronisation du catalogue de recettes…" : undefined
          }
        />
      ) : error ? (
        <p className={styles.emptyState}>{error}</p>
      ) : recipes.length === 0 ? (
        <EmptyCatalogState />
      ) : matchingRecipes.length > 0 ? (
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
                  setVisibleCount((prev) =>
                    Math.min(prev + CATALOG_PAGE_SIZE, matchingRecipes.length)
                  )
                }
              >
                Afficher {Math.min(CATALOG_PAGE_SIZE, remainingCount)} recettes de plus (
                {remainingCount.toLocaleString("fr-FR")} restantes)
              </button>
            </div>
          ) : null}
        </>
      ) : mode === "favorites" && favoriteIds.size === 0 ? (
        <div className={styles.emptyState}>
          <p>Vous n&apos;avez pas encore de favoris.</p>
          <p className={styles.emptyHint}>
            Touchez le cœur sur une recette pour la retrouver ici.
          </p>
          <Link to="/" className={styles.emptyCta}>
            Découvrir des recettes
          </Link>
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>Aucune recette ne correspond à vos filtres.</p>
          {hasLocalResettableFilters ? (
            <button
              type="button"
              className={styles.resetEmptyBtn}
              onClick={() => {
                handleResetLocalFilters();
                setLocalQuery("");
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
        matchingCount={matchingRecipes.length}
        filters={displayFilterState}
        ingredientCatalog={ingredientCatalog}
        currentUserAvatarUrl={profile?.avatarUrl}
        currentUserFirstName={profile?.firstName}
        myTastesActive={effectivePrefs.myTastesActive}
        hasMyTastesConfigured={effectivePrefs.hasMyTastesConfigured}
        otherMembersWithTastes={effectivePrefs.otherMembersWithTastes}
        onAddIngredient={addLocalIngredient}
        onRemoveIngredient={removeLocalIngredient}
        onAddExcludedIngredient={addLocalExcluded}
        onRemoveExcludedIngredient={removeLocalExcluded}
        onToggleIgnoreMyTastes={handleToggleIgnoreMyTastes}
        onToggleMemberTastes={handleToggleMemberTastes}
        onToggleHabit={handleToggleHabit}
        onToggleDishType={mode === "dishType" ? undefined : toggleLocalDishType}
        onToggleMaxTime={(mins) => {
          setVisibleCount(CATALOG_PAGE_SIZE);
          setLocalMaxTime((prev) => (prev === mins ? null : mins));
        }}
        onTogglePrice={(level) => {
          setVisibleCount(CATALOG_PAGE_SIZE);
          setLocalPriceLevel((prev) => (prev === level ? null : level));
        }}
        onToggleVideoOnly={() => {
          setVisibleCount(CATALOG_PAGE_SIZE);
          setLocalVideoOnly((prev) => !prev);
        }}
        onResetAll={handleResetLocalFilters}
      />
    </main>
  );
}
