import { describe, expect, it } from "vitest";
import type { Recipe } from "../domain/models/recipe";
import type { StockItem } from "../domain/models/stock";
import {
  buildCravingCategoryCards,
  buildDishTypeCategoryCards,
  buildMoodCategoryCards,
  buildOccasionCategoryCards,
  buildSeasonalProduceCards,
  buildSweetCategoryCards,
  buildThemeCarousels,
  buildWorldCuisineCards,
  classifyDishType,
  DISH_TYPE_LABELS,
  DISH_TYPE_ORDER,
  getActiveCalendarEvent,
  getCurrentSeason,
  getIsoWeekSeed,
  getMonthlySeasonalProduce,
  getRecipeProteinGrams,
  getThemeLabel,
  getWeeklyStarIngredient,
  matchesTheme,
  selectHeroRecipe,
  THEME_LABELS,
} from "../domain/services/recipeThemes";
import { offsetIsoDate } from "../domain/services/stockService";

function makeRecipe(overrides: Partial<Recipe>): Recipe {
  return {
    id: "r1",
    slug: "r1",
    title: "Recette test",
    description: "",
    author: null,
    backgroundColor: "#ffc847",
    backgroundPatternUrl: "",
    difficulty: 1,
    likes: 100,
    votesCount: 10,
    calories: 600,
    nutritionalFacts: [],
    utensils: [],
    scores: [],
    rating: 4.5,
    preparationTime: 10,
    cookingTime: 15,
    totalTime: 25,
    covers: 2,
    priceLevel: 2,
    priceLabel: "",
    eatingHabits: {},
    image: "",
    video: null,
    constituents: [],
    directions: [],
    ...overrides,
  };
}

describe("recipeThemes", () => {
  it("exposes expected dish type order and French labels", () => {
    expect(DISH_TYPE_ORDER).toEqual([
      "aperitif",
      "entree",
      "plat",
      "dessert",
      "boisson",
      "sauce",
    ]);
    expect(DISH_TYPE_LABELS.aperitif).toBe("Apéritif");
    expect(DISH_TYPE_LABELS.entree).toBe("Entrée");
    expect(THEME_LABELS.quick).toBe("Rapide");
    expect(THEME_LABELS.fakeaway).toBe("Comme au resto");
    expect(THEME_LABELS.onePot).toBe("Peu de vaisselle");
    expect(THEME_LABELS.balanced).toBe("Équilibré");
  });

  it("prefers structured recipe.tags when present and falls back to regex otherwise", () => {
    const taggedDessert = makeRecipe({
      title: "Création sucrée mystère",
      tags: ["dish:dessert"],
    });
    expect(classifyDishType(taggedDessert)).toBe("dessert");

    const taggedStreet = makeRecipe({
      title: "Plat maison",
      tags: ["dish:plat", "cuisine:street_food", "method:one_pot", "mood:balanced", "temp:warm"],
    });
    expect(matchesTheme(taggedStreet, "fakeaway")).toBe(true);
    expect(matchesTheme(taggedStreet, "onePot")).toBe(true);
    expect(matchesTheme(taggedStreet, "balanced")).toBe(true);
    expect(
      matchesTheme(taggedStreet, "weather", {
        weather: { available: true, tempC: 6, isRainy: false, mood: "cold", fetchedAt: 0 },
      })
    ).toBe(true);
    expect(
      matchesTheme(taggedStreet, "weather", {
        weather: { available: true, tempC: 30, isRainy: false, mood: "hot", fetchedAt: 0 },
      })
    ).toBe(false);

    // Fallback with no utensils must NOT spuriously match onePot
    expect(matchesTheme(makeRecipe({ title: "Recette lambda", utensils: [] }), "onePot")).toBe(false);
    expect(
      matchesTheme(makeRecipe({ title: "Recette une casserole", utensils: ["Casserole", "Spatule"] }), "onePot")
    ).toBe(true);
  });

  it("classifies sauces, drinks, desserts, aperitifs, entrees, and plats accurately", () => {
    expect(classifyDishType(makeRecipe({ title: "Sauce tomate maison" }))).toBe("sauce");
    expect(classifyDishType(makeRecipe({ title: "Smoothie mangue banane" }))).toBe("boisson");
    expect(classifyDishType(makeRecipe({ title: "Gâteau au chocolat" }))).toBe("dessert");
    expect(classifyDishType(makeRecipe({ title: "Tiramisu classique" }))).toBe("dessert");
    expect(classifyDishType(makeRecipe({ title: "Muffin au saumon & aneth" }))).not.toBe("dessert");
    expect(classifyDishType(makeRecipe({ title: "Cake salé aux olives" }))).toBe("aperitif");
    expect(classifyDishType(makeRecipe({ title: "Houmous de pois chiches" }))).toBe("aperitif");
    expect(classifyDishType(makeRecipe({ title: "Velouté de potimarron" }))).toBe("entree");
    expect(classifyDishType(makeRecipe({ title: "Pâtes carbonara" }))).toBe("plat");
  });

  it("extracts protein grams from nutritionalFacts", () => {
    const withProtein = makeRecipe({
      nutritionalFacts: [
        { label: "Glucides", amount: 42, unit: "g" },
        { label: "Protéines", amount: 31, unit: "g" },
      ],
    });
    expect(getRecipeProteinGrams(withProtein)).toBe(31);
    expect(getRecipeProteinGrams(makeRecipe({ nutritionalFacts: [] }))).toBeNull();
  });

  it("evaluates theme matching and excludes non-savory items from savory rows", () => {
    const savoryQuick = makeRecipe({
      id: "s1",
      title: "Pâtes rapides",
      totalTime: 15,
      priceLevel: 1,
      eatingHabits: { vegetarian: true },
      nutritionalFacts: [{ label: "Protéines", amount: 28, unit: "g" }],
    });

    expect(matchesTheme(savoryQuick, "quick")).toBe(true);
    expect(matchesTheme(savoryQuick, "vegetarian")).toBe(true);
    expect(matchesTheme(savoryQuick, "protein")).toBe(true);
    expect(matchesTheme(savoryQuick, "budget")).toBe(true);
    expect(matchesTheme(savoryQuick, "dessert")).toBe(false);

    const sweetQuick = makeRecipe({
      id: "d1",
      title: "Mug cake fondant au chocolat",
      totalTime: 10,
      priceLevel: 1,
      eatingHabits: { vegetarian: true },
    });
    expect(matchesTheme(sweetQuick, "dessert")).toBe(true);
    expect(matchesTheme(sweetQuick, "quick")).toBe(false);
    expect(matchesTheme(sweetQuick, "vegetarian")).toBe(false);
  });

  it("computes deterministic ISO week seeds", () => {
    const mon = new Date("2026-01-05T08:00:00Z");
    const sun = new Date("2026-01-11T22:00:00Z");
    const nextMon = new Date("2026-01-12T08:00:00Z");

    expect(getIsoWeekSeed(mon)).toBe(getIsoWeekSeed(sun));
    expect(getIsoWeekSeed(nextMon)).not.toBe(getIsoWeekSeed(mon));
  });

  it("builds carousels with minCount, cap, determinism, and weekly variation", () => {
    const quickRecipes = Array.from({ length: 15 }, (_, i) =>
      makeRecipe({
        id: `q-${i + 1}`,
        title: `Plat rapide ${i + 1}`,
        totalTime: 15,
        priceLevel: 2,
      })
    );
    const fewDesserts = Array.from({ length: 4 }, (_, i) =>
      makeRecipe({
        id: `d-${i + 1}`,
        title: `Gâteau chocolat ${i + 1}`,
        totalTime: 35,
      })
    );
    const source = [...quickRecipes, ...fewDesserts];

    const week1A = buildThemeCarousels(source, { seed: 202601 });
    const week1B = buildThemeCarousels(source, { seed: 202601 });
    const week2 = buildThemeCarousels(source, { seed: 202602 });

    expect(week1A.map((c) => c.id)).toEqual(["quick"]);
    expect(week1A[0].totalCount).toBe(15);
    expect(week1A[0].recipes).toHaveLength(12);
    expect(week1A[0].recipes.map((r) => r.id)).toEqual(week1B[0].recipes.map((r) => r.id));
    expect(week2[0].recipes.map((r) => r.id)).not.toEqual(week1A[0].recipes.map((r) => r.id));
  });

  it("resolves seasons, monthly produce, calendar events, dynamic labels, and dietary-safe star ingredients", () => {
    expect(getCurrentSeason(new Date("2027-01-15T12:00:00Z"))).toBe("winter");
    expect(getMonthlySeasonalProduce(new Date("2027-01-15T12:00:00Z")).monthLabel).toBe("janvier");
    expect(getActiveCalendarEvent(new Date("2027-01-10T12:00:00Z"))?.id).toBe("raclette");
    expect(getActiveCalendarEvent(new Date("2027-10-25T12:00:00Z"))?.id).toBe("halloween");
    expect(getActiveCalendarEvent(new Date("2027-12-20T12:00:00Z"))?.id).toBe("noel");

    expect(getThemeLabel("forHousehold", { householdName: "La Maison" })).toBe("Pour La Maison");
    expect(
      getThemeLabel("weather", {
        weather: { available: true, tempC: 7, isRainy: true, mood: "cold", fetchedAt: 0 },
      })
    ).toBe("7 °C et pluie · Bien au chaud");
    expect(
      getThemeLabel("weather", {
        weather: { available: true, tempC: 29, isRainy: false, mood: "hot", fetchedAt: 0 },
      })
    ).toBe("29 °C dehors · Frais & sans four");

    const veganStar = getWeeklyStarIngredient({
      date: new Date("2027-01-15T12:00:00Z"),
      activeHabits: ["vegan"],
      excludedIngredients: ["champignon"],
    });
    expect(veganStar).not.toBeNull();
    expect(["poulet", "saumon", "chevre", "crevette", "mozzarella", "champignon"]).not.toContain(
      veganStar?.id
    );
  });

  it("pins fridge #1 even with 1 match, deduplicates across carousels, caps count, and picks a hero", () => {
    const now = new Date("2027-01-13T18:00:00Z"); // Wed, winter, raclette window
    const stock: StockItem[] = [
      {
        uid: "s1",
        householdId: "h1",
        ingredientId: "ing-urgent",
        name: "Poireaux",
        qty: 2,
        unit: "pièce",
        zone: "frigo",
        expiresAt: offsetIsoDate(1, now),
        imageUrl: "",
        addedAt: offsetIsoDate(0, now),
        updatedAt: now.toISOString(),
      },
    ];

    const recipes: Recipe[] = [];
    for (let i = 0; i < 12; i += 1) {
      recipes.push(
        makeRecipe({
          id: `r-${i}`,
          title: `Gratin de poireaux ${i}`,
          totalTime: 18,
          likes: 12000,
          rating: 4.8,
          priceLevel: 1,
          tags: [
            "dish:plat",
            "cuisine:italienne",
            "cuisine:street_food",
            "method:one_pot",
            "mood:balanced",
            "temp:warm",
            "event:raclette",
          ],
          eatingHabits: { vegetarian: i % 2 === 0 },
          nutritionalFacts: [{ label: "Protéines", amount: 30, unit: "g" }],
          constituents:
            i === 0
              ? [
                  {
                    id: "ing-urgent",
                    name: "Poireaux",
                    quantityPerCover: 1,
                    isOptional: false,
                    imageUrl: "",
                    unit: null,
                  },
                  {
                    id: "ing-other",
                    name: "Crème",
                    quantityPerCover: 1,
                    isOptional: false,
                    imageUrl: "",
                    unit: null,
                  },
                ]
              : [
                  {
                    id: "ing-other",
                    name: "Pâtes",
                    quantityPerCover: 1,
                    isOptional: false,
                    imageUrl: "",
                    unit: null,
                  },
                ],
        })
      );
    }

    const carousels = buildThemeCarousels(recipes, {
      seed: 202702,
      limit: 6,
      maxCarousels: 5,
      signals: {
        userId: "user-1",
        householdName: "Foyer Test",
        stockItems: stock,
        favoriteIds: new Set(["r-1"]),
        cookedRecipeIds: ["r-2"],
        viewedRecipeIds: ["r-3"],
        themeClickCounts: { fakeaway: 5 },
        weather: { available: true, tempC: 6, isRainy: false, mood: "cold", fetchedAt: now.getTime() },
        now,
      },
    });

    expect(carousels).toHaveLength(5);
    expect(carousels[0].id).toBe("fridge");
    expect(carousels[0].variant).toBe("fridge");
    expect(carousels[0].recipes).toHaveLength(1);
    expect(carousels[0].recipes[0].id).toBe("r-0");
    expect(carousels[0].stockMatches?.["r-0"]).toEqual({
      matchedCount: 1,
      totalIngredients: 2,
      urgentCount: 1,
    });

    // Cross-carousel dedup: next carousel should prefer recipes not shown in fridge (r-0)
    expect(carousels[1].recipes.slice(0, 5).map((r) => r.id)).not.toContain("r-0");

    const hero = selectHeroRecipe(recipes, {
      userId: "user-1",
      stockItems: stock,
      weather: { available: true, tempC: 6, isRainy: false, mood: "cold", fetchedAt: now.getTime() },
      excludeRecipeIds: new Set(["r-0"]),
      now,
    });
    expect(hero).not.toBeNull();
    expect(hero?.recipe.id).not.toBe("r-0");
    expect(hero?.kicker).toContain("Idée du soir");
  });

  it("ranks cooked recipes and repeated theme clicks higher than single views", () => {
    const now = new Date("2027-01-13T18:00:00Z");
    const world = Array.from({ length: 6 }, (_, i) =>
      makeRecipe({
        id: `world-${i}`,
        title: `Curry thaï ${i}`,
        tags: ["dish:plat", "cuisine:asiatique"],
      })
    );
    const pasta = Array.from({ length: 6 }, (_, i) =>
      makeRecipe({
        id: `pasta-${i}`,
        title: `Spaghetti ${i}`,
        tags: ["dish:plat", "cuisine:italienne"],
      })
    );
    const all = [...world, ...pasta];

    const worldFavored = buildThemeCarousels(all, {
      seed: 202702,
      signals: {
        userId: "u1",
        cookedRecipeIds: ["world-0", "world-1", "world-2"],
        viewedRecipeIds: ["pasta-0"],
        themeClickCounts: { world: 4 },
        now,
      },
    });
    const pastaFavored = buildThemeCarousels(all, {
      seed: 202702,
      signals: {
        userId: "u1",
        cookedRecipeIds: ["pasta-0", "pasta-1", "pasta-2"],
        viewedRecipeIds: ["world-0"],
        themeClickCounts: { pasta: 4 },
        now,
      },
    });

    expect(worldFavored.findIndex((c) => c.id === "world")).toBeLessThan(
      worldFavored.findIndex((c) => c.id === "pasta")
    );
    expect(pastaFavored.findIndex((c) => c.id === "pasta")).toBeLessThan(
      pastaFavored.findIndex((c) => c.id === "world")
    );
  });

  it("skips media:opaque recipes for Hero selection and alternates colored carousel bands cleanly", () => {
    const now = new Date("2027-01-13T18:00:00Z"); // Wed, winter
    const recipes: Recipe[] = Array.from({ length: 12 }, (_, i) =>
      makeRecipe({
        id: `rec-${i}`,
        title: `Gratin de poireaux ${i}`,
        totalTime: 18,
        likes: i === 0 ? 500000 : 12000,
        rating: i === 0 ? 5 : 4.8,
        priceLevel: 1,
        tags:
          i === 0
            ? ["dish:plat", "media:opaque", "temp:warm", "event:raclette", "cuisine:italienne"]
            : [
                "dish:plat",
                "temp:warm",
                "event:raclette",
                "cuisine:italienne",
                "cuisine:street_food",
                "method:one_pot",
                "mood:balanced",
              ],
        nutritionalFacts: [{ label: "Protéines", amount: 30, unit: "g" }],
        constituents: [
          {
            id: "ing-1",
            name: "Poireaux",
            quantityPerCover: 1,
            isOptional: false,
            imageUrl: "",
            unit: null,
          },
        ],
      })
    );

    const hero = selectHeroRecipe(recipes, { userId: "u1", now });
    expect(hero).not.toBeNull();
    expect(hero?.recipe.id).not.toBe("rec-0");

    // When ALL candidates are opaque, falls back cleanly instead of returning null
    const allOpaque = recipes.slice(0, 6).map((r) => ({ ...r, tags: ["dish:plat", "media:opaque"] }));
    expect(selectHeroRecipe(allOpaque, { userId: "u1", now })).not.toBeNull();

    const carousels = buildThemeCarousels(recipes, {
      seed: 202702,
      maxCarousels: 8,
      signals: {
        userId: "u1",
        weather: { available: true, tempC: 6, isRainy: false, mood: "cold", fetchedAt: now.getTime() },
        now,
      },
    });
    expect(carousels.length).toBeGreaterThanOrEqual(4);
    expect(carousels[0].variant).toBe("default");
    let lastColored: string | null = null;
    for (let i = 1; i < carousels.length; i += 1) {
      const prevColored = carousels[i - 1].variant !== "default";
      const curColored = carousels[i].variant !== "default";
      expect(prevColored && curColored).toBe(false);
      if (curColored) {
        expect(carousels[i].variant).not.toBe(lastColored);
        lastColored = carousels[i].variant;
      }
    }
  });

  it("matches world cuisine themes and builds seasonal, mood, and world category cards with transparent images only", () => {
    const now = new Date("2027-01-13T18:00:00Z"); // Janvier
    const recipes: Recipe[] = [
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `it-${i}`,
          title: `Spaghetti ${i}`,
          image: i === 0 ? `https://img.example/opaque-it.webp` : `https://img.example/it-${i}.webp`,
          likes: i === 0 ? 99999 : 500 + i,
          totalTime: 18,
          priceLevel: 1,
          tags: i === 0 ? ["dish:plat", "cuisine:italienne", "media:opaque"] : ["dish:plat", "cuisine:italienne", "mood:balanced", "method:one_pot"],
          constituents: [{ id: "p", name: "Poireau", quantityPerCover: 1, isOptional: false, imageUrl: "", unit: null }],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `as-${i}`,
          title: `Wok nouilles ${i}`,
          image: `https://img.example/as-${i}.webp`,
          tags: ["dish:plat", "cuisine:asiatique", "cuisine:street_food"],
          utensils: ["Airfryer"],
          constituents: [{ id: "e", name: "Endive", quantityPerCover: 1, isOptional: false, imageUrl: "", unit: null }],
        })
      ),
      // Only 3 Mexican recipes (< 5) -> must be omitted
      ...Array.from({ length: 3 }, (_, i) =>
        makeRecipe({
          id: `mx-${i}`,
          title: `Tacos ${i}`,
          image: `https://img.example/mx-${i}.webp`,
          tags: ["dish:plat", "cuisine:mexicaine"],
        })
      ),
    ];

    expect(matchesTheme(recipes[0], "cuisineItalian")).toBe(true);
    expect(matchesTheme(recipes[6], "cuisineAsian")).toBe(true);

    const seasonal = buildSeasonalProduceCards(recipes, { now, excludedIngredients: ["endive"] });
    expect(seasonal.map((c) => c.title)).toEqual(["Poireaux"]);
    expect(seasonal[0].images).not.toContain("https://img.example/opaque-it.webp");
    expect(seasonal[0].images).toHaveLength(2);

    const moods = buildMoodCategoryCards(recipes, { excludedUtensils: ["Airfryer"] });
    expect(moods.map((c) => c.id)).toContain("mood-quick");
    expect(moods.map((c) => c.id)).toContain("mood-balanced");
    expect(moods.map((c) => c.id)).not.toContain("mood-airfryer");

    const world = buildWorldCuisineCards(recipes);
    expect(world.map((c) => c.title)).toEqual(["Italienne", "Asiatique"]);
    expect(world[0].images).not.toContain("https://img.example/opaque-it.webp");
  });

  it("supports new niche carousels with dietary/equipment hiding and sweet category cards", () => {
    const now = new Date("2027-01-13T18:00:00Z");
    const recipes: Recipe[] = [
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `n-${i}`,
          title: `Gratin de poireaux au fromage et œuf ${i}`,
          totalTime: 20,
          difficulty: 1,
          utensils: ["Four"],
          tags: ["dish:plat", "mood:comfort"],
          constituents: [{ id: "c1", name: "Poireau", quantityPerCover: 1, isOptional: false, imageUrl: "", unit: null }],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `s-${i}`,
          title: `Soupe velouté de légumes ${i}`,
          totalTime: 25,
          tags: ["dish:entree"],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `t-${i}`,
          title: `Tarte quiche aux poireaux ${i}`,
          totalTime: 35,
          tags: ["dish:plat"],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `l-${i}`,
          title: `Salade bowl wrap midi ${i}`,
          totalTime: 15,
          tags: ["dish:plat"],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `b-${i}`,
          title: `Curry mijoté d'avance ${i}`,
          totalTime: 30,
          tags: ["dish:plat"],
        })
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        makeRecipe({
          id: `d-${i}`,
          title: `Fondant au chocolat ${i}`,
          image: `https://img.example/d-${i}.webp`,
          tags: ["dish:dessert"],
        })
      ),
    ];

    expect(classifyDishType(makeRecipe({ title: "Perroquet" }))).toBe("boisson");
    expect(matchesTheme(recipes[0], "cheeseLovers")).toBe(true);
    expect(matchesTheme(recipes[0], "oven")).toBe(true);
    expect(matchesTheme(recipes[0], "eggs")).toBe(true);
    expect(matchesTheme(recipes[0], "easy")).toBe(true);
    expect(matchesTheme(recipes[0], "comfort")).toBe(true);
    expect(matchesTheme(recipes[6], "soups")).toBe(true);
    expect(matchesTheme(recipes[12], "tartesQuiches")).toBe(true);
    expect(matchesTheme(recipes[18], "lunchbox")).toBe(true);
    expect(matchesTheme(recipes[24], "batchCooking")).toBe(true);

    const hiddenCarousels = buildThemeCarousels(recipes, {
      seed: 202702,
      signals: {
        activeHabits: ["vegan", "dairyFree"],
        excludedUtensils: ["Four"],
        now,
      },
    });
    const hiddenIds = hiddenCarousels.map((c) => c.id);
    expect(hiddenIds).not.toContain("cheeseLovers");
    expect(hiddenIds).not.toContain("eggs");
    expect(hiddenIds).not.toContain("oven");
    expect(hiddenIds).toContain("soups");
    expect(hiddenIds).toContain("tartesQuiches");
    expect(hiddenIds).toContain("lunchbox");
    expect(hiddenIds).toContain("batchCooking");
    expect(hiddenIds).toContain("easy");
    expect(hiddenIds).toContain("comfort");

    const sweet = buildSweetCategoryCards(recipes);
    expect(sweet.map((c) => c.title)).toContain("Chocolat");
    expect(sweet.map((c) => c.title)).toContain("Tous les desserts");

    const dishTypes = buildDishTypeCategoryCards(recipes);
    expect(dishTypes.map((c) => c.title)).toContain("Plats");
    expect(dishTypes.map((c) => c.title)).toContain("Desserts");

    const occasions = buildOccasionCategoryCards(recipes);
    expect(occasions.map((c) => c.title)).toContain("Lunchbox du midi");
    expect(occasions.map((c) => c.title)).toContain("Batch cooking");
    expect(occasions.map((c) => c.title)).toContain("Soir de semaine");

    const cravingsAll = buildCravingCategoryCards(recipes);
    expect(cravingsAll.map((c) => c.title)).toContain("Fromage fondu");
    expect(cravingsAll.map((c) => c.title)).toContain("Tout au four");
    expect(cravingsAll.map((c) => c.title)).toContain("Soupes & veloutés");

    const cravingsFiltered = buildCravingCategoryCards(recipes, {
      activeHabits: ["dairyFree"],
      excludedUtensils: ["Four"],
    });
    expect(cravingsFiltered.map((c) => c.title)).not.toContain("Fromage fondu");
    expect(cravingsFiltered.map((c) => c.title)).not.toContain("Tout au four");
  });

  it("blocks desserts from leaking into apero, world, and savory world cuisine themes even with stale tags", () => {
    const sweetSamoussa = makeRecipe({
      id: "sweet-sam",
      title: "Samoussas choco banane",
      tags: ["dish:dessert", "mood:apero", "cuisine:indienne", "cuisine:asiatique"],
    });
    const sweetRoll = makeRecipe({
      id: "sweet-roll",
      title: "Roulés feuilletés aux pépites de chocolat",
      tags: ["dish:dessert", "mood:apero", "cuisine:mexicaine", "cuisine:orientale"],
    });

    expect(matchesTheme(sweetSamoussa, "apero")).toBe(false);
    expect(matchesTheme(sweetSamoussa, "cuisineIndian")).toBe(false);
    expect(matchesTheme(sweetSamoussa, "cuisineAsian")).toBe(false);
    expect(matchesTheme(sweetSamoussa, "world")).toBe(false);
    expect(matchesTheme(sweetRoll, "apero")).toBe(false);
    expect(matchesTheme(sweetRoll, "cuisineMexican")).toBe(false);
    expect(matchesTheme(sweetRoll, "cuisineOriental")).toBe(false);
    expect(matchesTheme(sweetSamoussa, "dessert")).toBe(true);
    expect(matchesTheme(sweetRoll, "dessert")).toBe(true);
  });
});
