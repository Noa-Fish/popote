import type { HabitKey, Recipe } from "../models/recipe";
import type { StockItem } from "../models/stock";
import { isUrgentStockItem } from "./stockService";
import { normalizeText } from "./textNormalizer";
import type { WeatherSnapshot } from "./weatherService";

export type DishType = "aperitif" | "entree" | "plat" | "dessert" | "boisson" | "sauce";
export type SeasonKey = "winter" | "spring" | "summer" | "autumn";
export type ThemeCarouselVariant =
  | "fridge"
  | "star"
  | "powder"
  | "radish"
  | "sage"
  | "default";

export type CategoryCardTone = "kale" | "yolk" | "powder" | "radish" | "coral" | "sage";

export interface CategoryCardItem {
  id: string;
  title: string;
  badge?: string;
  subtitle?: string;
  tone: CategoryCardTone;
  images: string[];
  action:
    | { kind: "theme"; themeId: ThemeId }
    | { kind: "ingredient"; ingredientName: string }
    | { kind: "dishType"; dishType: DishType };
}

export type ThemeId =
  | "fridge"
  | "forHousehold"
  | "weather"
  | "event"
  | "seasonalProduce"
  | "starIngredient"
  | "season"
  | "popular"
  | "fakeaway"
  | "onePot"
  | "quick"
  | "fiveIngredients"
  | "balanced"
  | "vegetarian"
  | "protein"
  | "pasta"
  | "world"
  | "airfryer"
  | "noCook"
  | "brunch"
  | "apero"
  | "dessert"
  | "budget"
  | "comfort"
  | "cheeseLovers"
  | "tartesQuiches"
  | "lunchbox"
  | "oven"
  | "soups"
  | "batchCooking"
  | "easy"
  | "eggs"
  | "cuisineItalian"
  | "cuisineAsian"
  | "cuisineIndian"
  | "cuisineMexican"
  | "cuisineOriental"
  | "sweetChocolate"
  | "sweetCakes"
  | "sweetFruits"
  | "sweetCrepes";

export const DISH_TYPE_ORDER: readonly DishType[] = [
  "aperitif",
  "entree",
  "plat",
  "dessert",
  "boisson",
  "sauce",
];

export const DISH_TYPE_LABELS: Record<DishType, string> = {
  aperitif: "Apéritif",
  entree: "Entrée",
  plat: "Plat",
  dessert: "Dessert",
  boisson: "Boisson",
  sauce: "Sauce",
};

export const SEASON_LABELS: Record<SeasonKey, string> = {
  winter: "Hiver",
  spring: "Printemps",
  summer: "Été",
  autumn: "Automne",
};

export const THEME_LABELS: Record<ThemeId, string> = {
  fridge: "Avec votre frigo",
  forHousehold: "Pour vous",
  weather: "Selon la météo",
  event: "Moment du calendrier",
  seasonalProduce: "Fruits & légumes de saison",
  starIngredient: "Ingrédient de la semaine",
  season: "De saison",
  popular: "Populaires",
  fakeaway: "Comme au resto",
  onePot: "Peu de vaisselle",
  quick: "Rapide",
  fiveIngredients: "5 ingrédients max",
  balanced: "Équilibré",
  vegetarian: "Végé",
  protein: "Protéiné",
  pasta: "Pâtes & Risottos",
  world: "Saveurs d'ailleurs",
  airfryer: "Au Airfryer",
  noCook: "Sans cuisson",
  brunch: "Brunch & P'tit déj",
  apero: "Apéro & À partager",
  dessert: "Dessert",
  budget: "Petit prix",
  comfort: "Plats réconfortants",
  cheeseLovers: "Fans de fromage",
  tartesQuiches: "Tartes, quiches & galettes",
  lunchbox: "Lunchbox & à emporter",
  oven: "Tout au four",
  soups: "Soupes & veloutés",
  batchCooking: "À préparer d'avance",
  easy: "Zéro prise de tête",
  eggs: "Autour des œufs",
  cuisineItalian: "Cuisine italienne",
  cuisineAsian: "Cuisine asiatique",
  cuisineIndian: "Cuisine indienne",
  cuisineMexican: "Cuisine mexicaine",
  cuisineOriental: "Cuisine orientale",
  sweetChocolate: "Tout chocolat",
  sweetCakes: "Gâteaux & cookies",
  sweetFruits: "Desserts aux fruits",
  sweetCrepes: "Crêpes, gaufres & pancakes",
};

const THEME_ORDER: readonly ThemeId[] = [
  "fridge",
  "forHousehold",
  "weather",
  "event",
  "seasonalProduce",
  "starIngredient",
  "season",
  "popular",
  "comfort",
  "fakeaway",
  "onePot",
  "quick",
  "easy",
  "fiveIngredients",
  "cheeseLovers",
  "tartesQuiches",
  "oven",
  "soups",
  "lunchbox",
  "batchCooking",
  "balanced",
  "vegetarian",
  "protein",
  "pasta",
  "world",
  "eggs",
  "airfryer",
  "noCook",
  "brunch",
  "apero",
  "dessert",
  "budget",
];

const SAVORY_ONLY_THEMES = new Set<ThemeId>([
  "seasonalProduce",
  "fakeaway",
  "onePot",
  "quick",
  "easy",
  "fiveIngredients",
  "balanced",
  "vegetarian",
  "protein",
  "pasta",
  "world",
  "budget",
  "comfort",
  "cheeseLovers",
  "tartesQuiches",
  "lunchbox",
  "oven",
  "soups",
  "batchCooking",
  "eggs",
  "apero",
]);

const NON_SAVORY_DISH_TYPES = new Set<DishType>(["boisson", "dessert", "sauce"]);

export interface StockMatchDetail {
  matchedCount: number;
  totalIngredients: number;
  urgentCount: number;
}

export interface ThemeCarousel {
  id: ThemeId;
  title: string;
  kicker?: string;
  subtitle?: string;
  variant: ThemeCarouselVariant;
  recipes: Recipe[];
  totalCount: number;
  stockMatches?: Record<string, StockMatchDetail>;
}

export interface StockIndex {
  ingredientIds: Set<string>;
  urgentIngredientIds: Set<string>;
  names: { norm: string; urgent: boolean }[];
  hasStock: boolean;
}

export interface StockMatchScore {
  matchedCount: number;
  urgentCount: number;
}

export interface CalendarEventInfo {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  fallbackPattern: RegExp;
}

export interface MonthlyProduceInfo {
  monthLabel: string;
  subtitle: string;
  keywords: readonly string[];
}

export interface StarIngredientInfo {
  id: string;
  title: string;
  keyword: string;
  allowDessert?: boolean;
  blockedByHabits?: readonly HabitKey[];
}

export interface ThemeLabelContext {
  now?: Date;
  householdName?: string | null;
  weather?: WeatherSnapshot | null;
  activeHabits?: readonly HabitKey[];
  excludedIngredients?: readonly string[];
}

export interface CarouselPersonalizationSignals {
  userId?: string | null;
  householdName?: string | null;
  activeHabits?: readonly HabitKey[];
  excludedIngredients?: readonly string[];
  excludedUtensils?: readonly string[];
  favoriteIds?: ReadonlySet<string>;
  stockItems?: readonly StockItem[];
  recentRecipeIds?: readonly string[];
  recentThemeIds?: readonly string[];
  cookedRecipeIds?: readonly string[];
  viewedRecipeIds?: readonly string[];
  themeClickCounts?: Readonly<Record<string, number>>;
  weather?: WeatherSnapshot | null;
  now?: Date;
}

export interface ThemeMatchContext extends ThemeLabelContext {
  stockItems?: readonly StockItem[];
  stockIndex?: StockIndex;
  favoriteIds?: ReadonlySet<string>;
  cookedRecipeIds?: readonly string[];
  viewedRecipeIds?: readonly string[];
  recentRecipeIds?: readonly string[];
}

export interface HeroPick {
  recipe: Recipe;
  kicker: string;
  reason: string;
}

const SAUCE_PATTERN =
  /^(?:(?:ma|mon|la|le|un|une|petit|petite)\s+)?(?:sauce|pesto|vinaigrette|mayonnaise|aioli|ketchup|chutney|beurre compose|marinade|coulis sale|rouille|bearnaise|hollandaise|bechamel|chimichurri|salsa|harissa|tahini)\b/;

const DRINK_PATTERN =
  /\b(?:smoothie|cocktail|mocktail|limonade|citronnade|the glace|milkshake|latte|infusion|chocolat chaud|sangria|spritz|mojito|cafe glace|vin chaud|eau aromatisee|diabolo|perroquet|monaco|panache|ti-punch|pina colada|caipirinha|aperol|margarita|daiquiri|bellini)\b|^jus\b/;

const SAVORY_EXCLUSION_PATTERN =
  /\b(?:poulet|saumon|thon|boeuf|porc|lardons?|jambon|chorizo|chevre|parmesan|mozzarella|feta|comte|gruyere|roquefort|tomates?|courgettes?|poireaux?|oignons?|epinards?|champignons?|avocats?|brocolis?|asperges?|carottes?|pommes? de terre|butternut|patate douce|olives?|pesto|moutarde|quiche|crevettes?|dinde|veau|canard|truite|cabillaud|crabe|sale|salee|sales|salees)\b/;

const DESSERT_PATTERN =
  /\b(?:gateau|fondant|moelleux|tiramisu|mousse au chocolat|mousse aux fruits|mousse de|crumble|cookies?|brownies?|clafoutis|compote|cheesecake|panna cotta|brioche|pancakes?|gaufres?|madeleines?|meringues?|tarte\s+(?:aux|au|a la|tatin|fine aux)\s+(?:pommes?|poires?|citron|chocolat|fraises?|framboises?|abricots?|prunes?|myrtilles?|cerises?|noix|pecan|amandes?|meringuee?)|tartelette|creme brulee|riz au lait|iles? flottantes?|glace|sorbet|charlotte|financiers?|muffins?|cake|pain perdu)\b/;

const APERITIF_PATTERN =
  /\b(?:houmous|rillettes?|tapenade|guacamole|bruschetta|dips?|feuilletes?|cake sale|bouchees?|toasts?|samoussas?|nems?|gressins?|verrines? salees?|chips de|crostini|blinis?|gougeres?|roules? aperitif|tartinade)\b/;

const APERO_THEME_EXTRA_PATTERN = /\b(?:nachos|quesadillas?|focaccia|tartines?)\b/;

const ENTREE_PATTERN =
  /\b(?:veloute|gaspacho|gazpacho|carpaccio|tartare|burrata|soupe|potage|salade)\b/;

const WINTER_PATTERN =
  /\b(?:gratin|raclette|tartiflette|veloute|soupe|potage|blanquette|bourguignon|daube|fondue|butternut|potimarron|poireaux?|endives?|mont d.?or|reblochon|maroilles|lentilles?|cassoulet|choucroute|hachis parmentier|pot-au-feu|courges?)\b/;

const SPRING_PATTERN =
  /\b(?:asperges?|petits? pois|feves?|radis|fraises?|rhubarbe|artichauts?|printemps|navets?)\b/;

const SUMMER_PATTERN =
  /\b(?:gaspacho|gazpacho|taboule|poke|ceviche|burrata|melon|pasteque|barbecue|plancha|brochettes?|salade|carpaccio|nectarines?|peches?)\b/;

const AUTUMN_PATTERN =
  /\b(?:champignons?|courges?|potimarron|butternut|chataignes?|marrons?|figues?|cepes?|girolles?|potiron|poires?|pommes?|noisettes?)\b/;

const PASTA_PATTERN =
  /\b(?:pates|pasta|spaghetti|tagliatelles?|penne|gnocchis?|risotto|lasagnes?|raviolis?|rigatoni|orzo|carbonara|bolognaise|pesto|focaccia|pizza|arancini|polenta)\b/;

const WORLD_PATTERN =
  /\b(?:curry|wok|ramen|pad thai|teriyaki|nouilles|gyozas?|tikka|dahl|dal|bibimbap|bo bun|bobun|yakitori|katsu|satay|nasi|udon|soba|kimchi|miso|tacos|quesadillas?|fajitas|burrito|enchiladas?|chili|shawarma|falafels?|tajine|couscous|shakshuka|colombo|mafe|poke)\b/;

const FAKEAWAY_PATTERN =
  /\b(?:burger|cheeseburger|wrap|pizza|ramen|tacos|poke|kebab|hot dog|croque|club sandwich|fish & chips|fish and chips|bagel|quesadillas?|bao|panini|gyozas?|nuggets?|tenders?|smash|fried chicken)\b/;

const ONE_POT_FALLBACK_PATTERN =
  /\b(?:one pot|one-pot|poelee|wok|gratin|tajine|risotto|shakshuka|chili|dahl|curry)\b/;

const COOKING_VESSEL_PATTERN = /(?:poele|casserole|cocotte|wok|plat a gratin|faitout|sauteuse)/;

const WARM_FALLBACK_PATTERN =
  /\b(?:soupe|veloute|potage|gratin|raclette|tartiflette|fondue|blanquette|bourguignon|daube|pot-au-feu|cassoulet|choucroute|hachis parmentier|parmentier|mijote|curry|dahl|dal|ramen|chili|risotto|lasagnes?|tajine|couscous|polenta|mont d.?or|reblochon|dhal)\b/;

const FRESH_FALLBACK_PATTERN =
  /\b(?:salade|gaspacho|gazpacho|taboule|poke|ceviche|burrata|carpaccio|tartare|rouleaux? de printemps|bo bun|bobun|wrap|melon|pasteque|club sandwich|avocado toast)\b/;

const BRUNCH_PATTERN =
  /\b(?:pancakes?|gaufres?|avocado toast|granola|porridge|shakshuka|pain perdu|oeufs? brouilles?|oeufs? benedicte|oeufs? cocotte|omelette|bowl cake|smoothie bowl|crepes?|mug cake|brioche)\b/;

const AIRFRYER_PATTERN = /\b(?:airfryer|air fryer)\b/;

const CHEESE_PATTERN =
  /\b(?:gratin|fromage|raclette|mozzarella|parmesan|comte|cheddar|burrata|camembert|feta|gorgonzola|reblochon|chevre|morbier|emmental|gruyere|roquefort|ricotta|halloumi|maroilles)\b/;

const TARTES_QUICHES_PATTERN = /\b(?:tarte|quiche|cake sale|feuillete|galette)\b/;

const LUNCHBOX_PATTERN =
  /\b(?:bowl|salade|taboule|wrap|sandwich|club|panini|bagel|poke)\b/;

const OVEN_TITLE_PATTERN =
  /\b(?:four|roti|rotie|rotis|gratin|lasagnes?|parmentier|pizza|focaccia|tarte|quiche)\b/;

const SOUPS_PATTERN = /\b(?:soupe|veloute|potage|bouillon|ramen|gaspacho|gazpacho)\b/;

const BATCH_PATTERN =
  /\b(?:mijote|curry|dahl|dal|chili|lasagnes?|gratin|tajine|couscous|soupe|veloute)\b/;

const EGGS_PATTERN = /\b(?:oeufs?|omelette|shakshuka)\b/;

const SWEET_CHOCOLATE_PATTERN =
  /\b(?:chocolat|brownies?|fondant|mousse au chocolat|cookies?)\b/;

const SWEET_CAKES_PATTERN =
  /\b(?:gateau|moelleux|cake|muffins?|cookies?|brownies?|financiers?|madeleines?|cheesecake)\b/;

const SWEET_FRUITS_PATTERN =
  /\b(?:crumble|clafoutis|compote|salade de fruits|sorbet)\b|\btarte\s+(?:aux|au|a la|tatin|fine aux)\s+(?:pommes?|poires?|fraises?|framboises?|citron|abricots?|prunes?|myrtilles?|cerises?)\b/;

const SWEET_CREPES_PATTERN = /\b(?:crepes?|gaufres?|pancakes?|pain perdu|brioche)\b/;

const MONTHLY_PRODUCE: readonly MonthlyProduceInfo[] = [
  {
    monthLabel: "janvier",
    subtitle: "Poireaux, endives, courges & choux",
    keywords: ["poireau", "endive", "chou", "butternut", "potimarron", "panais", "celeri", "mache", "orange", "clementine"],
  },
  {
    monthLabel: "février",
    subtitle: "Poireaux, épinards, endives & agrumes",
    keywords: ["poireau", "epinard", "endive", "chou", "panais", "betterave", "orange", "citron", "clementine"],
  },
  {
    monthLabel: "mars",
    subtitle: "Épinards, poireaux, carottes & blettes",
    keywords: ["epinard", "poireau", "chou-fleur", "blette", "radis", "carotte", "endive", "orange"],
  },
  {
    monthLabel: "avril",
    subtitle: "Asperges, radis, petits pois & fraises",
    keywords: ["asperge", "radis", "petits pois", "artichaut", "epinard", "fraise", "navet"],
  },
  {
    monthLabel: "mai",
    subtitle: "Asperges, fèves, courgettes & fraises",
    keywords: ["asperge", "petits pois", "feve", "radis", "courgette", "artichaut", "fraise", "rhubarbe"],
  },
  {
    monthLabel: "juin",
    subtitle: "Courgettes, tomates, aubergines & pêches",
    keywords: ["courgette", "tomate", "aubergine", "poivron", "haricot vert", "melon", "fraise", "abricot"],
  },
  {
    monthLabel: "juillet",
    subtitle: "Tomates, aubergines, poivrons & melons",
    keywords: ["tomate", "courgette", "aubergine", "poivron", "concombre", "melon", "pasteque", "peche", "nectarine"],
  },
  {
    monthLabel: "août",
    subtitle: "Tomates, courgettes, figues & melons",
    keywords: ["tomate", "courgette", "aubergine", "poivron", "concombre", "melon", "figue", "peche", "haricot vert"],
  },
  {
    monthLabel: "septembre",
    subtitle: "Champignons, courges, poires & raisins",
    keywords: ["champignon", "courge", "potimarron", "figue", "poire", "raisin", "poivron", "aubergine", "epinard"],
  },
  {
    monthLabel: "octobre",
    subtitle: "Potimarron, champignons, butternut & pommes",
    keywords: ["potimarron", "butternut", "champignon", "courge", "poireau", "chataigne", "pomme", "poire"],
  },
  {
    monthLabel: "novembre",
    subtitle: "Courges, poireaux, brocolis & marrons",
    keywords: ["butternut", "potimarron", "courge", "poireau", "brocoli", "chou", "endive", "marron", "chataigne"],
  },
  {
    monthLabel: "décembre",
    subtitle: "Endives, choux, courges & poireaux",
    keywords: ["endive", "poireau", "chou", "butternut", "potimarron", "marron", "clementine", "panais"],
  },
];

const STAR_INGREDIENTS: readonly StarIngredientInfo[] = [
  { id: "poulet", title: "Autour du poulet", keyword: "poulet", blockedByHabits: ["vegetarian", "vegan", "pescatarian"] },
  { id: "saumon", title: "100 % saumon", keyword: "saumon", blockedByHabits: ["vegetarian", "vegan"] },
  { id: "chevre", title: "Fans de chèvre", keyword: "chevre", blockedByHabits: ["vegan", "dairyFree"] },
  { id: "champignon", title: "Autour des champignons", keyword: "champignon" },
  { id: "crevette", title: "Envie de crevettes", keyword: "crevette", blockedByHabits: ["vegetarian", "vegan"] },
  { id: "patate-douce", title: "Tout patate douce", keyword: "patate douce" },
  { id: "avocat", title: "L'instant avocat", keyword: "avocat" },
  { id: "pois-chiche", title: "Star : pois chiches", keyword: "pois chiche" },
  { id: "mozzarella", title: "Cœur de mozzarella", keyword: "mozzarella", blockedByHabits: ["vegan", "dairyFree"] },
  { id: "courgette", title: "Vive la courgette", keyword: "courgette" },
  { id: "epinard", title: "Plein d'épinards", keyword: "epinard" },
  { id: "chocolat", title: "Tout chocolat", keyword: "chocolat", allowDessert: true },
];

function hasTag(recipe: Recipe, tag: string): boolean {
  return Array.isArray(recipe.tags) && recipe.tags.includes(tag);
}

function hasAnyTag(recipe: Recipe, tags: readonly string[]): boolean {
  if (!Array.isArray(recipe.tags) || recipe.tags.length === 0) return false;
  return tags.some((tag) => recipe.tags!.includes(tag));
}

function hasStructuredTags(recipe: Recipe): boolean {
  return Array.isArray(recipe.tags) && recipe.tags.length > 0;
}

function getRecipeSearchText(recipe: Recipe, includeIngredients: boolean): string {
  if (!includeIngredients) {
    return normalizeText(recipe.title);
  }
  const ingredients = (recipe.constituents || []).map((c) => c.name).join(" ");
  return normalizeText(`${recipe.title} ${ingredients}`);
}

function getIngredientsText(recipe: Recipe): string {
  return normalizeText((recipe.constituents || []).map((c) => c.name).join(" "));
}

function countCookingVessels(utensils?: readonly string[]): number {
  let count = 0;
  for (const raw of utensils ?? []) {
    if (COOKING_VESSEL_PATTERN.test(normalizeText(raw))) {
      count += 1;
    }
  }
  return count;
}

export function getCurrentSeason(date: Date = new Date()): SeasonKey {
  const month = date.getMonth(); // 0-indexed
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  if (month >= 8 && month <= 10) return "autumn";
  return "winter";
}

export function getMonthlySeasonalProduce(date: Date = new Date()): MonthlyProduceInfo {
  const idx = Math.max(0, Math.min(11, date.getMonth()));
  return MONTHLY_PRODUCE[idx];
}

export function getActiveCalendarEvent(date: Date = new Date()): CalendarEventInfo | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if (month === 1 && day >= 1 && day <= 20) {
    return {
      id: "raclette",
      title: "Saison raclette & fondues",
      subtitle: "Fromages fondus et plats de montagne",
      tag: "event:raclette",
      fallbackPattern: /\b(?:raclette|fondue savoyarde|tartiflette|mont d.?or|reblochon|morbier)\b/,
    };
  }
  if ((month === 1 && day >= 25) || (month === 2 && day <= 8)) {
    return {
      id: "chandeleur",
      title: "Spécial Chandeleur",
      subtitle: "Crêpes, galettes, gaufres & pancakes",
      tag: "event:chandeleur",
      fallbackPattern: /\b(?:crepes?|galettes?|gaufres?|pancakes?)\b/,
    };
  }
  if (month === 2 && day >= 10 && day <= 15) {
    return {
      id: "valentin",
      title: "Idées dîner en duo",
      subtitle: "Recettes chics et desserts à partager",
      tag: "event:valentin",
      fallbackPattern: /\b(?:risotto|saint-jacques|magret|burrata|saumon|fondant au chocolat|tiramisu|mousse au chocolat|panna cotta|creme brulee)\b/,
    };
  }
  if ((month === 3 && day >= 25) || (month === 4 && day <= 20)) {
    return {
      id: "paques",
      title: "Table de Pâques",
      subtitle: "Agneau, asperges & douceurs chocolatées",
      tag: "event:paques",
      fallbackPattern: /\b(?:paques|agneau|gigot|asperges?|oeufs? cocotte|fondant au chocolat|mousse au chocolat)\b/,
    };
  }
  if (month >= 6 && month <= 8) {
    return {
      id: "barbecue",
      title: "Esprit barbecue & plancha",
      subtitle: "Brochettes, grillades & salades d'été",
      tag: "event:barbecue",
      fallbackPattern: /\b(?:barbecue|plancha|brochettes?|grillades?|merguez|chipolatas?|ribs|taboule|salade de pates)\b/,
    };
  }
  if (month === 9 && day >= 1 && day <= 15) {
    return {
      id: "rentree",
      title: "Rentrée express",
      subtitle: "Dîners simples pour reprendre le rythme",
      tag: "method:one_pot",
      fallbackPattern: ONE_POT_FALLBACK_PATTERN,
    };
  }
  if (month === 10 && day >= 15 && day <= 31) {
    return {
      id: "halloween",
      title: "Halloween & courges",
      subtitle: "Potimarron, butternut & idées d'automne",
      tag: "event:halloween",
      fallbackPattern: /\b(?:halloween|citrouille|potiron|potimarron|butternut|courges?)\b/,
    };
  }
  if (month === 12 && day >= 5 && day <= 26) {
    return {
      id: "noel",
      title: "Menu des fêtes",
      subtitle: "Saint-Jacques, magret, marrons & douceurs",
      tag: "event:noel",
      fallbackPattern: /\b(?:noel|foie gras|saumon fume|saint-jacques|magret|canard|truffe|buche|chapon|marrons?|chataignes?|blinis?|gratin dauphinois)\b/,
    };
  }
  return null;
}

export function getWeeklyStarIngredient(options?: {
  date?: Date;
  activeHabits?: readonly HabitKey[];
  excludedIngredients?: readonly string[];
}): StarIngredientInfo | null {
  const date = options?.date ?? new Date();
  const activeHabits = options?.activeHabits ?? [];
  const excludedNorms = (options?.excludedIngredients ?? [])
    .map((item) => normalizeText(item).trim())
    .filter(Boolean);

  const safePool = STAR_INGREDIENTS.filter((candidate) => {
    if (
      candidate.blockedByHabits &&
      candidate.blockedByHabits.some((h) => activeHabits.includes(h))
    ) {
      return false;
    }
    if (
      excludedNorms.some(
        (needle) =>
          needle.includes(candidate.keyword) || candidate.keyword.includes(needle)
      )
    ) {
      return false;
    }
    return true;
  });

  if (safePool.length === 0) return null;
  const seed = getIsoWeekSeed(date);
  return safePool[hashString(`star-ingredient:${seed}`) % safePool.length];
}

function getWeatherThemeTitle(weather?: WeatherSnapshot | null): string {
  if (!weather || !weather.available) return THEME_LABELS.weather;
  if (weather.mood === "cold") {
    if (weather.tempC !== null) {
      return weather.isRainy
        ? `${weather.tempC} °C et pluie · Bien au chaud`
        : `${weather.tempC} °C dehors · Bien au chaud`;
    }
    return "Bien au chaud";
  }
  if (weather.mood === "hot") {
    return weather.tempC !== null
      ? `${weather.tempC} °C dehors · Frais & sans four`
      : "Frais & sans four";
  }
  return THEME_LABELS.weather;
}

export function getThemeLabel(
  theme: ThemeId,
  dateOrContext: Date | ThemeLabelContext = new Date()
): string {
  const ctx: ThemeLabelContext =
    dateOrContext instanceof Date ? { now: dateOrContext } : dateOrContext;
  const now = ctx.now ?? new Date();

  switch (theme) {
    case "season":
      return `De saison · ${SEASON_LABELS[getCurrentSeason(now)]}`;
    case "forHousehold": {
      const name = ctx.householdName?.trim();
      return name ? `Pour ${name}` : "Pour vous";
    }
    case "weather":
      return getWeatherThemeTitle(ctx.weather);
    case "event":
      return getActiveCalendarEvent(now)?.title ?? THEME_LABELS.event;
    case "seasonalProduce":
      return `Fruits & légumes de ${getMonthlySeasonalProduce(now).monthLabel}`;
    case "starIngredient":
      return (
        getWeeklyStarIngredient({
          date: now,
          activeHabits: ctx.activeHabits,
          excludedIngredients: ctx.excludedIngredients,
        })?.title ?? THEME_LABELS.starIngredient
      );
    default:
      return THEME_LABELS[theme];
  }
}

export function getRecipeProteinGrams(recipe: Recipe): number | null {
  const facts = recipe.nutritionalFacts;
  if (!facts || facts.length === 0) return null;
  for (const fact of facts) {
    if (normalizeText(fact.label).includes("proteine")) {
      return Number.isFinite(fact.amount) ? fact.amount : null;
    }
  }
  return null;
}

export function getRecipeNutriScore(recipe: Recipe): string | null {
  for (const score of recipe.scores ?? []) {
    if (score.id === "nutriscore" && typeof score.score === "string") {
      return score.score.trim().toUpperCase();
    }
  }
  return null;
}

export function classifyDishType(recipe: Recipe): DishType {
  if (hasStructuredTags(recipe)) {
    for (const type of DISH_TYPE_ORDER) {
      if (hasTag(recipe, `dish:${type}`)) {
        return type;
      }
    }
  }

  const title = normalizeText(recipe.title).trim();

  if (SAUCE_PATTERN.test(title)) return "sauce";
  if (DRINK_PATTERN.test(title)) return "boisson";
  if (!SAVORY_EXCLUSION_PATTERN.test(title) && DESSERT_PATTERN.test(title)) {
    return "dessert";
  }
  if (APERITIF_PATTERN.test(title)) return "aperitif";
  if (ENTREE_PATTERN.test(title)) return "entree";
  return "plat";
}

export function buildStockIndex(
  stockItems?: readonly StockItem[],
  referenceDate: Date = new Date()
): StockIndex {
  const ingredientIds = new Set<string>();
  const urgentIngredientIds = new Set<string>();
  const nameMap = new Map<string, boolean>();

  for (const item of stockItems ?? []) {
    if (item.qty <= 0) continue;
    const urgent = isUrgentStockItem(item, referenceDate);
    if (item.ingredientId) {
      ingredientIds.add(item.ingredientId);
      if (urgent) urgentIngredientIds.add(item.ingredientId);
    }
    const norm = normalizeText(item.name).trim();
    if (norm.length >= 3) {
      nameMap.set(norm, (nameMap.get(norm) ?? false) || urgent);
    }
  }

  const names = [...nameMap.entries()].map(([norm, urgent]) => ({ norm, urgent }));
  return {
    ingredientIds,
    urgentIngredientIds,
    names,
    hasStock: ingredientIds.size > 0 || names.length > 0,
  };
}

export function scoreRecipeStockMatch(
  recipe: Recipe,
  stockIndex: StockIndex
): StockMatchScore {
  if (!stockIndex.hasStock) return { matchedCount: 0, urgentCount: 0 };

  let matchedCount = 0;
  let urgentCount = 0;
  const seen = new Set<string>();

  for (const constituent of recipe.constituents || []) {
    const key = constituent.id || normalizeText(constituent.name).trim();
    if (!key || seen.has(key)) continue;

    if (constituent.id && stockIndex.ingredientIds.has(constituent.id)) {
      seen.add(key);
      matchedCount += 1;
      if (stockIndex.urgentIngredientIds.has(constituent.id)) {
        urgentCount += 1;
      }
      continue;
    }

    const normConst = normalizeText(constituent.name).trim();
    if (!normConst) continue;
    const hit = stockIndex.names.find(
      (entry) => normConst.includes(entry.norm) || entry.norm.includes(normConst)
    );
    if (hit) {
      seen.add(key);
      matchedCount += 1;
      if (hit.urgent) urgentCount += 1;
    }
  }

  return { matchedCount, urgentCount };
}

function collectSeedRecipeIds(context?: ThemeMatchContext): {
  favoriteSet: Set<string>;
  seedIds: Set<string>;
} {
  const favoriteSet = new Set<string>(context?.favoriteIds ?? []);
  const seedIds = new Set<string>(favoriteSet);
  for (const id of context?.cookedRecipeIds ?? []) seedIds.add(id);
  for (const id of context?.viewedRecipeIds ?? []) seedIds.add(id);
  for (const id of context?.recentRecipeIds ?? []) seedIds.add(id);
  return { favoriteSet, seedIds };
}

function buildHouseholdTasteProfile(
  recipes: readonly Recipe[],
  context?: ThemeMatchContext
): { tagWeights: Map<string, number>; ingredientWeights: Map<string, number>; hasSignals: boolean } {
  const tagWeights = new Map<string, number>();
  const ingredientWeights = new Map<string, number>();
  const recipeById = new Map<string, Recipe>();
  for (const r of recipes) recipeById.set(r.id, r);

  const addWeight = (recipeId: string, weight: number) => {
    const r = recipeById.get(recipeId);
    if (!r) return;
    for (const tag of r.tags ?? []) {
      if (tag.startsWith("dish:")) continue;
      tagWeights.set(tag, (tagWeights.get(tag) ?? 0) + weight);
    }
    for (const c of r.constituents ?? []) {
      const norm = normalizeText(c.name).trim();
      if (norm.length >= 4) {
        ingredientWeights.set(norm, (ingredientWeights.get(norm) ?? 0) + weight);
      }
    }
  };

  let count = 0;
  for (const id of context?.cookedRecipeIds ?? []) {
    if (recipeById.has(id)) {
      addWeight(id, 4);
      count += 1;
    }
  }
  for (const id of context?.favoriteIds ?? []) {
    if (recipeById.has(id)) {
      addWeight(id, 3);
      count += 1;
    }
  }
  for (const id of context?.viewedRecipeIds ?? []) {
    if (recipeById.has(id)) {
      addWeight(id, 1);
      count += 1;
    }
  }
  if (count === 0) {
    for (const id of context?.recentRecipeIds ?? []) {
      if (recipeById.has(id)) {
        addWeight(id, 2);
        count += 1;
      }
    }
  }

  return { tagWeights, ingredientWeights, hasSignals: count > 0 };
}

function scoreForHouseholdRecipe(
  recipe: Recipe,
  profile: { tagWeights: Map<string, number>; ingredientWeights: Map<string, number> }
): number {
  let score = 0;
  for (const tag of recipe.tags ?? []) {
    if (tag.startsWith("dish:")) continue;
    score += profile.tagWeights.get(tag) ?? 0;
  }
  for (const c of recipe.constituents ?? []) {
    const norm = normalizeText(c.name).trim();
    if (norm.length >= 4) {
      score += profile.ingredientWeights.get(norm) ?? 0;
    }
  }
  return score;
}

export function matchesTheme(
  recipe: Recipe,
  theme: ThemeId,
  context?: ThemeMatchContext
): boolean {
  const dishType = classifyDishType(recipe);
  const now = context?.now ?? new Date();

  if (theme === "dessert") {
    return dishType === "dessert";
  }

  if (theme === "fridge") {
    const index =
      context?.stockIndex ?? buildStockIndex(context?.stockItems, now);
    return scoreRecipeStockMatch(recipe, index).matchedCount >= 1;
  }

  if (theme === "forHousehold") {
    const { favoriteSet, seedIds } = collectSeedRecipeIds(context);
    if (seedIds.size === 0 || favoriteSet.has(recipe.id)) return false;
    return dishType === "plat" || dishType === "entree";
  }

  if (theme === "weather") {
    const mood = context?.weather?.available ? context.weather.mood : null;
    if (mood !== "cold" && mood !== "hot") return false;
    if (dishType === "sauce" || dishType === "boisson" || dishType === "dessert") return false;
    if (mood === "cold") {
      return hasStructuredTags(recipe)
        ? hasAnyTag(recipe, ["temp:warm", "mood:comfort"])
        : WARM_FALLBACK_PATTERN.test(normalizeText(recipe.title));
    }
    return hasStructuredTags(recipe)
      ? hasAnyTag(recipe, ["temp:fresh", "method:no_cook"])
      : FRESH_FALLBACK_PATTERN.test(normalizeText(recipe.title)) ||
          (recipe.cookingTime === 0 && recipe.totalTime > 0);
  }

  if (theme === "event") {
    const activeEvent = getActiveCalendarEvent(now);
    if (!activeEvent) return false;
    if (hasStructuredTags(recipe)) {
      return hasTag(recipe, activeEvent.tag);
    }
    if (dishType === "sauce" || dishType === "boisson") return false;
    return activeEvent.fallbackPattern.test(getRecipeSearchText(recipe, activeEvent.id === "halloween" || activeEvent.id === "raclette"));
  }

  if (theme === "starIngredient") {
    const star = getWeeklyStarIngredient({
      date: now,
      activeHabits: context?.activeHabits,
      excludedIngredients: context?.excludedIngredients,
    });
    if (!star) return false;
    if (dishType === "sauce" || dishType === "boisson") return false;
    if (!star.allowDessert && dishType === "dessert") return false;
    const text = getRecipeSearchText(recipe, true);
    return text.includes(star.keyword);
  }

  if (SAVORY_ONLY_THEMES.has(theme) && NON_SAVORY_DISH_TYPES.has(dishType)) {
    return false;
  }

  const title = normalizeText(recipe.title);

  switch (theme) {
    case "seasonalProduce": {
      const produce = getMonthlySeasonalProduce(now);
      const ingText = getIngredientsText(recipe);
      if (!ingText) return false;
      return produce.keywords.some((kw) => ingText.includes(kw));
    }
    case "season": {
      if (dishType === "sauce") return false;
      const season = getCurrentSeason(now);
      if (season === "summer") {
        return SUMMER_PATTERN.test(title);
      }
      if (dishType === "boisson") return false;
      const text = getRecipeSearchText(recipe, true);
      if (season === "winter") return WINTER_PATTERN.test(text);
      if (season === "spring") return SPRING_PATTERN.test(text);
      return AUTUMN_PATTERN.test(text);
    }
    case "popular":
      if (dishType === "boisson" || dishType === "sauce") return false;
      return (recipe.likes || 0) >= 5000 && (recipe.rating || 0) >= 4.7;
    case "fakeaway":
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:street_food")
        : FAKEAWAY_PATTERN.test(title);
    case "onePot":
      if (dishType !== "plat" && dishType !== "entree") return false;
      if (recipe.cookingTime <= 0) return false;
      if (hasStructuredTags(recipe)) {
        return hasTag(recipe, "method:one_pot");
      }
      return (
        ONE_POT_FALLBACK_PATTERN.test(title) ||
        ((recipe.utensils?.length ?? 0) > 0 && countCookingVessels(recipe.utensils) === 1)
      );
    case "quick":
      return recipe.totalTime > 0 && recipe.totalTime <= 20;
    case "fiveIngredients": {
      const count = (recipe.constituents || []).length;
      return count >= 1 && count <= 5;
    }
    case "balanced": {
      if (hasStructuredTags(recipe)) {
        return hasTag(recipe, "mood:balanced");
      }
      const nutri = getRecipeNutriScore(recipe);
      return nutri === "A" || nutri === "B";
    }
    case "vegetarian":
      return recipe.eatingHabits?.vegetarian === true;
    case "protein":
      return (getRecipeProteinGrams(recipe) ?? 0) >= 25;
    case "pasta":
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:italienne") && dishType !== "dessert"
        : PASTA_PATTERN.test(title);
    case "world":
      return hasStructuredTags(recipe)
        ? hasAnyTag(recipe, [
            "cuisine:asiatique",
            "cuisine:indienne",
            "cuisine:mexicaine",
            "cuisine:orientale",
          ])
        : WORLD_PATTERN.test(title);
    case "airfryer": {
      if (hasStructuredTags(recipe)) {
        return hasTag(recipe, "method:airfryer");
      }
      if (AIRFRYER_PATTERN.test(title)) return true;
      return (recipe.utensils || []).some((u) => {
        const norm = normalizeText(u);
        return norm.includes("air") || norm.includes("friteuse");
      });
    }
    case "noCook":
      if (dishType === "boisson" || dishType === "sauce") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "method:no_cook")
        : recipe.cookingTime === 0 && recipe.totalTime > 0;
    case "brunch":
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "mood:brunch")
        : BRUNCH_PATTERN.test(title);
    case "apero":
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "mood:apero")
        : dishType === "aperitif" || APERO_THEME_EXTRA_PATTERN.test(title);
    case "budget":
      return recipe.priceLevel === 1;
    case "comfort":
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "mood:comfort")
        : WARM_FALLBACK_PATTERN.test(title);
    case "cheeseLovers":
      return CHEESE_PATTERN.test(title);
    case "tartesQuiches":
      return TARTES_QUICHES_PATTERN.test(title);
    case "lunchbox":
      return LUNCHBOX_PATTERN.test(title);
    case "oven": {
      if (OVEN_TITLE_PATTERN.test(title)) return true;
      return (recipe.utensils || []).some((u) => {
        const norm = normalizeText(u);
        return norm === "four" || (norm.includes("four") && !norm.includes("micro") && !norm.includes("air"));
      });
    }
    case "soups":
      return SOUPS_PATTERN.test(title);
    case "batchCooking":
      return BATCH_PATTERN.test(title);
    case "easy":
      return (
        recipe.difficulty === 1 &&
        recipe.totalTime > 0 &&
        recipe.totalTime <= 25 &&
        (recipe.constituents?.length ?? 0) >= 1
      );
    case "eggs":
      return EGGS_PATTERN.test(title);
    case "cuisineItalian":
      if (dishType === "boisson" || dishType === "sauce" || dishType === "dessert") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:italienne")
        : PASTA_PATTERN.test(title);
    case "cuisineAsian":
      if (dishType === "boisson" || dishType === "sauce" || dishType === "dessert") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:asiatique")
        : /\b(?:wok|ramen|pad thai|teriyaki|nouilles|gyozas?|bibimbap|bo bun|bobun|yakitori|udon|soba|kimchi|miso|riz cantonais|nems?|bao)\b/.test(title);
    case "cuisineIndian":
      if (dishType === "boisson" || dishType === "sauce" || dishType === "dessert") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:indienne")
        : /\b(?:curry|dahl|dal|tikka|massala|masala|naan|korma|samoussas?|biryani|butter chicken|tandoori)\b/.test(title);
    case "cuisineMexican":
      if (dishType === "boisson" || dishType === "sauce" || dishType === "dessert") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:mexicaine")
        : /\b(?:tacos|quesadillas?|fajitas|burrito|enchiladas?|chili|guacamole|nachos|tex mex)\b/.test(title);
    case "cuisineOriental":
      if (dishType === "boisson" || dishType === "sauce" || dishType === "dessert") return false;
      return hasStructuredTags(recipe)
        ? hasTag(recipe, "cuisine:orientale")
        : /\b(?:tajine|couscous|falafels?|shawarma|houmous|shakshuka|kefta|taboule|labneh|halloumi|zaatar|libanais|marocain|oriental)\b/.test(title);
    case "sweetChocolate":
      return dishType === "dessert" && SWEET_CHOCOLATE_PATTERN.test(title);
    case "sweetCakes":
      return dishType === "dessert" && SWEET_CAKES_PATTERN.test(title);
    case "sweetFruits":
      return dishType === "dessert" && SWEET_FRUITS_PATTERN.test(title);
    case "sweetCrepes":
      return (
        dishType !== "boisson" &&
        dishType !== "sauce" &&
        !SAVORY_EXCLUSION_PATTERN.test(title) &&
        SWEET_CREPES_PATTERN.test(title)
      );
  }
}

export function getIsoWeekSeed(date: Date = new Date()): number {
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return utc.getUTCFullYear() * 100 + weekNo;
}

function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isOvenExcluded(excludedUtensils?: readonly string[]): boolean {
  if (!excludedUtensils || excludedUtensils.length === 0) return false;
  return excludedUtensils.some((u) => {
    const norm = normalizeText(u).trim();
    return norm === "four" || (norm.includes("four") && !norm.includes("micro") && !norm.includes("air"));
  });
}

function isAirfryerExcluded(excludedUtensils?: readonly string[]): boolean {
  if (!excludedUtensils || excludedUtensils.length === 0) return false;
  return excludedUtensils.some((u) => {
    const norm = normalizeText(u);
    return norm.includes("air") || norm.includes("friteuse");
  });
}

function computeThemeAffinity(
  recipes: readonly Recipe[],
  signals: CarouselPersonalizationSignals | undefined,
  context: ThemeMatchContext,
  visibleThemes: readonly ThemeId[]
): Map<ThemeId, number> {
  const scores = new Map<ThemeId, number>();
  if (!signals) return scores;

  const recipeById = new Map<string, Recipe>();
  for (const r of recipes) recipeById.set(r.id, r);

  const addRecipeWeight = (recipeId: string, weight: number) => {
    const recipe = recipeById.get(recipeId);
    if (!recipe) return;
    for (const theme of visibleThemes) {
      if (theme === "fridge" || theme === "forHousehold") continue;
      if (matchesTheme(recipe, theme, context)) {
        scores.set(theme, (scores.get(theme) ?? 0) + weight);
      }
    }
  };

  for (const cookedId of signals.cookedRecipeIds ?? []) {
    addRecipeWeight(cookedId, 4);
  }
  for (const favId of signals.favoriteIds ?? []) {
    addRecipeWeight(favId, 3);
  }

  const hasGranularHistory =
    (signals.cookedRecipeIds?.length ?? 0) > 0 ||
    (signals.viewedRecipeIds?.length ?? 0) > 0;

  if (hasGranularHistory) {
    for (const viewedId of signals.viewedRecipeIds ?? []) {
      addRecipeWeight(viewedId, 1);
    }
  } else {
    for (const recentId of signals.recentRecipeIds ?? []) {
      addRecipeWeight(recentId, 2);
    }
  }

  for (const [theme, rawWeight] of scores.entries()) {
    scores.set(theme, Math.min(40, Math.round(rawWeight * 5)));
  }

  const clickCounts = signals.themeClickCounts;
  if (clickCounts && Object.keys(clickCounts).length > 0) {
    for (const theme of visibleThemes) {
      const count = clickCounts[theme] ?? 0;
      if (count > 0) {
        scores.set(theme, (scores.get(theme) ?? 0) + Math.min(28, count * 7));
      }
    }
  } else {
    const themeCounts = new Map<ThemeId, number>();
    for (const rawTheme of signals.recentThemeIds ?? []) {
      if ((visibleThemes as readonly string[]).includes(rawTheme)) {
        const id = rawTheme as ThemeId;
        themeCounts.set(id, (themeCounts.get(id) ?? 0) + 1);
      }
    }
    for (const [theme, count] of themeCounts.entries()) {
      scores.set(theme, (scores.get(theme) ?? 0) + Math.min(28, count * 8));
    }
  }

  return scores;
}

export function selectHeroRecipe(
  recipes: readonly Recipe[],
  signals?: CarouselPersonalizationSignals & { excludeRecipeIds?: ReadonlySet<string> }
): HeroPick | null {
  if (recipes.length < 5) return null;

  const now = signals?.now ?? new Date();
  const dayKey = getLocalDayKey(now);
  const userScope = signals?.userId?.trim() || "anon";
  const stockIndex = buildStockIndex(signals?.stockItems, now);
  const exclude = signals?.excludeRecipeIds;
  const dayOfWeek = now.getDay();
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 4;
  const weatherMood = signals?.weather?.available ? signals.weather.mood : null;

  let best: { recipe: Recipe; score: number; reason: string } | null = null;
  const hasTransparentCandidate = recipes.some(
    (recipe) =>
      !exclude?.has(recipe.id) &&
      (classifyDishType(recipe) === "plat" || classifyDishType(recipe) === "entree") &&
      !recipe.tags?.includes("media:opaque")
  );

  for (const recipe of recipes) {
    if (exclude?.has(recipe.id)) continue;
    if (hasTransparentCandidate && recipe.tags?.includes("media:opaque")) continue;
    const dishType = classifyDishType(recipe);
    if (dishType !== "plat" && dishType !== "entree") continue;

    const stockMatch = scoreRecipeStockMatch(recipe, stockIndex);
    let score = 0;
    let reason = "Sélection du jour";

    if (stockMatch.urgentCount > 0) {
      score += 40;
      reason = "Ingrédient à finir vite";
    } else if (stockMatch.matchedCount >= 2) {
      score += 24;
      reason = `${stockMatch.matchedCount} ingrédients dans votre frigo`;
    } else if (stockMatch.matchedCount === 1) {
      score += 14;
      reason = "1 ingrédient dans votre frigo";
    }

    if ((recipe.rating ?? 0) >= 4.7) {
      score += 18;
      if (stockMatch.matchedCount === 0) reason = `Notée ${recipe.rating?.toFixed(1).replace(".", ",")}/5`;
    } else if ((recipe.rating ?? 0) >= 4.5) {
      score += 10;
    }

    if (weatherMood === "cold" && hasAnyTag(recipe, ["temp:warm", "mood:comfort"])) {
      score += 15;
      if (stockMatch.matchedCount === 0) reason = "Parfait pour se réchauffer";
    } else if (weatherMood === "hot" && hasAnyTag(recipe, ["temp:fresh", "method:no_cook"])) {
      score += 15;
      if (stockMatch.matchedCount === 0) reason = "Frais et léger aujourd'hui";
    }

    if (isWeekday && recipe.totalTime > 0 && recipe.totalTime <= 25) {
      score += 12;
      if (stockMatch.matchedCount === 0 && weatherMood !== "cold" && weatherMood !== "hot") {
        reason = "Rapide pour ce soir";
      }
    }

    if ((recipe.likes ?? 0) >= 50000) score += 10;
    else if ((recipe.likes ?? 0) >= 10000) score += 5;

    score += hashString(`${dayKey}:${userScope}:hero:${recipe.id}`) % 15;

    if (!best || score > best.score) {
      best = { recipe, score, reason };
    }
  }

  if (!best) return null;
  const timePart = best.recipe.totalTime > 0 ? ` · ${best.recipe.totalTime} min` : "";
  return {
    recipe: best.recipe,
    kicker: `Idée du soir${timePart}`,
    reason: best.reason,
  };
}

export function buildThemeCarousels(
  recipes: Recipe[],
  options?: {
    seed?: number;
    limit?: number;
    minCount?: number;
    maxCarousels?: number;
    excludeIds?: ReadonlySet<string>;
    signals?: CarouselPersonalizationSignals;
  }
): ThemeCarousel[] {
  const now = options?.signals?.now ?? new Date();
  const seed = options?.seed ?? getIsoWeekSeed(now);
  const limit = options?.limit ?? 12;
  const minCount = options?.minCount ?? 5;
  const maxCarousels = options?.maxCarousels ?? 20;
  const signals = options?.signals;
  const userScope = signals?.userId?.trim() || "anon";

  const activeHabits = signals?.activeHabits ?? [];
  const hideVegetarian =
    activeHabits.includes("vegetarian") || activeHabits.includes("vegan");
  const hideDairy =
    activeHabits.includes("vegan") || activeHabits.includes("dairyFree");
  const hideEggs = activeHabits.includes("vegan");
  const hideAirfryer = isAirfryerExcluded(signals?.excludedUtensils);
  const hideOven = isOvenExcluded(signals?.excludedUtensils);
  const stockIndex = buildStockIndex(signals?.stockItems, now);
  const activeEvent = getActiveCalendarEvent(now);
  const monthlyProduce = getMonthlySeasonalProduce(now);
  const weeklyStar = getWeeklyStarIngredient({
    date: now,
    activeHabits,
    excludedIngredients: signals?.excludedIngredients,
  });
  const weatherMood = signals?.weather?.available ? signals.weather.mood : null;

  const matchContext: ThemeMatchContext = {
    now,
    householdName: signals?.householdName,
    weather: signals?.weather,
    activeHabits,
    excludedIngredients: signals?.excludedIngredients,
    stockIndex,
    favoriteIds: signals?.favoriteIds,
    cookedRecipeIds: signals?.cookedRecipeIds,
    viewedRecipeIds: signals?.viewedRecipeIds,
    recentRecipeIds: signals?.recentRecipeIds,
  };

  const labelContext: ThemeLabelContext = {
    now,
    householdName: signals?.householdName,
    weather: signals?.weather,
    activeHabits,
    excludedIngredients: signals?.excludedIngredients,
  };

  const tasteProfile = buildHouseholdTasteProfile(recipes, matchContext);

  const candidateThemes = THEME_ORDER.filter((id) => {
    if (id === "vegetarian" && hideVegetarian) return false;
    if (id === "cheeseLovers" && hideDairy) return false;
    if (id === "eggs" && hideEggs) return false;
    if (id === "airfryer" && hideAirfryer) return false;
    if (id === "oven" && hideOven) return false;
    if (id === "fridge" && !stockIndex.hasStock) return false;
    if (id === "weather" && weatherMood !== "cold" && weatherMood !== "hot") return false;
    if (id === "event" && !activeEvent) return false;
    if (id === "starIngredient" && !weeklyStar) return false;
    if (id === "forHousehold" && !tasteProfile.hasSignals) return false;
    return true;
  });

  const affinityScores = computeThemeAffinity(
    recipes,
    signals,
    matchContext,
    candidateThemes
  );
  const dayOfWeek = now.getDay();
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 4;
  const season = getCurrentSeason(now);

  interface RankedEntry {
    id: ThemeId;
    title: string;
    kicker?: string;
    subtitle?: string;
    variant: ThemeCarouselVariant;
    pool: Recipe[];
    totalCount: number;
    score: number;
    orderIdx: number;
    stockMatches?: Record<string, StockMatchDetail>;
  }

  let fridgeEntry: RankedEntry | null = null;
  const otherEntries: RankedEntry[] = [];

  for (let orderIdx = 0; orderIdx < candidateThemes.length; orderIdx += 1) {
    const id = candidateThemes[orderIdx];

    if (id === "fridge") {
      const scored = recipes
        .map((recipe) => ({
          recipe,
          match: scoreRecipeStockMatch(recipe, stockIndex),
          rank: hashString(`${seed}:${userScope}:fridge:${recipe.id}`),
        }))
        .filter((entry) => entry.match.matchedCount >= 1);

      if (scored.length === 0) continue;
      scored.sort(
        (a, b) =>
          b.match.urgentCount - a.match.urgentCount ||
          b.match.matchedCount - a.match.matchedCount ||
          a.rank - b.rank ||
          a.recipe.id.localeCompare(b.recipe.id)
      );

      const urgentIngredientsCount = stockIndex.urgentIngredientIds.size;
      const urgentNameCount = stockIndex.names.filter((n) => n.urgent).length;
      const urgentTotal = Math.max(urgentIngredientsCount, urgentNameCount);
      const stockMatches: Record<string, StockMatchDetail> = {};
      for (const entry of scored) {
        stockMatches[entry.recipe.id] = {
          matchedCount: entry.match.matchedCount,
          totalIngredients: Math.max(
            entry.match.matchedCount,
            (entry.recipe.constituents || []).length
          ),
          urgentCount: entry.match.urgentCount,
        };
      }

      fridgeEntry = {
        id: "fridge",
        title: getThemeLabel("fridge", labelContext),
        kicker:
          urgentTotal > 0
            ? urgentTotal === 1
              ? "1 ingrédient à finir vite"
              : `${urgentTotal} ingrédients à finir vite`
            : "Selon votre stock",
        variant: "fridge",
        pool: scored.map((entry) => entry.recipe),
        totalCount: scored.length,
        score: Number.MAX_SAFE_INTEGER,
        orderIdx,
        stockMatches,
      };
      continue;
    }

    if (id === "forHousehold") {
      const scored = recipes
        .filter((r) => matchesTheme(r, "forHousehold", matchContext))
        .map((recipe) => ({
          recipe,
          affinity: scoreForHouseholdRecipe(recipe, tasteProfile),
          rank: hashString(`${seed}:${userScope}:forHousehold:${recipe.id}`),
        }))
        .filter((entry) => entry.affinity > 0);

      if (scored.length < minCount) continue;
      scored.sort(
        (a, b) =>
          b.affinity - a.affinity ||
          (b.recipe.rating ?? 0) - (a.recipe.rating ?? 0) ||
          a.rank - b.rank
      );

      otherEntries.push({
        id,
        title: getThemeLabel(id, labelContext),
        subtitle: "Inspiré de vos favoris et recettes cuisinées",
        variant: "default",
        pool: scored.map((entry) => entry.recipe),
        totalCount: scored.length,
        score: 42 + (hashString(`${seed}:${userScope}:order:${id}`) % 6),
        orderIdx,
      });
      continue;
    }

    let matching = recipes.filter((r) => matchesTheme(r, id, matchContext));
    if (matching.length < minCount) continue;

    if (id === "popular") {
      const topPool = [...matching]
        .sort((a, b) => (b.likes || 0) - (a.likes || 0) || (b.rating || 0) - (a.rating || 0))
        .slice(0, 60);
      matching = topPool
        .map((recipe) => ({
          recipe,
          rank: hashString(`${seed}:${userScope}:popular:${recipe.id}`),
        }))
        .sort((a, b) => a.rank - b.rank || a.recipe.id.localeCompare(b.recipe.id))
        .map((entry) => entry.recipe);
    } else {
      matching = [...matching]
        .map((recipe) => ({
          recipe,
          rank: hashString(`${seed}:${userScope}:${id}:${recipe.id}`),
        }))
        .sort((a, b) => a.rank - b.rank || a.recipe.id.localeCompare(b.recipe.id))
        .map((entry) => entry.recipe);
    }

    let score = affinityScores.get(id) ?? 0;
    if (id === "weather") score += 48;
    if (id === "event") score += 44;
    if (id === "seasonalProduce") score += 38;
    if (id === "starIngredient") score += 34;
    if (id === "season") score += 30;
    if (id === "popular") score += 28;
    if (isWeekday && id === "quick") score += 16;
    if (isWeekday && id === "onePot") score += 14;
    if (isWeekday && id === "fiveIngredients") score += 12;
    if (dayOfWeek >= 1 && dayOfWeek <= 5 && id === "lunchbox") score += 12;
    if ((dayOfWeek === 0 || dayOfWeek === 1) && id === "batchCooking") score += 14;
    if ((dayOfWeek === 5 || dayOfWeek === 6) && id === "apero") score += 22;
    if ((dayOfWeek === 5 || dayOfWeek === 6) && id === "fakeaway") score += 20;
    if ((dayOfWeek === 0 || dayOfWeek === 6) && id === "brunch") score += 22;
    if ((dayOfWeek === 0 || dayOfWeek === 6) && id === "fakeaway") score += 14;
    if (season === "summer" && id === "noCook") score += 14;
    if ((season === "autumn" || season === "winter" || signals?.weather?.mood === "cold") && id === "comfort") {
      score += 18;
    }
    if ((season === "autumn" || season === "winter" || signals?.weather?.mood === "cold") && id === "soups") {
      score += 16;
    }
    score += hashString(`${seed}:${userScope}:order:${id}`) % 10;

    let kicker: string | undefined;
    let subtitle: string | undefined;
    let variant: ThemeCarouselVariant = "default";

    if (id === "event" && activeEvent) {
      subtitle = activeEvent.subtitle;
    } else if (id === "seasonalProduce") {
      subtitle = monthlyProduce.subtitle;
    } else if (id === "starIngredient") {
      kicker = "Change chaque semaine";
      variant = "star";
    } else if (id === "fakeaway") {
      subtitle = "Street food maison, zéro livraison";
    } else if (id === "balanced") {
      subtitle = "Nutri-Score A ou B";
    } else if (id === "cheeseLovers") {
      subtitle = "Gratins, burrata, comté & fondus";
    } else if (id === "tartesQuiches") {
      subtitle = "Croustillantes et généreuses";
    } else if (id === "lunchbox") {
      subtitle = "Bowls, salades & wraps du midi";
    } else if (id === "oven") {
      subtitle = "On enfourne et on laisse faire";
    } else if (id === "soups") {
      subtitle = "Chauds et veloutés";
    } else if (id === "batchCooking") {
      subtitle = "Encore meilleurs réchauffés";
    } else if (id === "easy") {
      subtitle = "Très facile, ≤ 25 min";
    } else if (id === "eggs") {
      subtitle = "Omelettes, shakshuka & œufs cocotte";
    }

    otherEntries.push({
      id,
      title: getThemeLabel(id, labelContext),
      kicker,
      subtitle,
      variant,
      pool: matching,
      totalCount: matching.length,
      score,
      orderIdx,
    });
  }

  otherEntries.sort((a, b) => b.score - a.score || a.orderIdx - b.orderIdx);

  const combined: RankedEntry[] = fridgeEntry
    ? [fridgeEntry, ...otherEntries]
    : [...otherEntries];

  const capped = combined.slice(0, Math.max(1, maxCarousels));

  // Position the yellow star-ingredient block for balanced rhythm (never hugging fridge or hero).
  const starIdx = capped.findIndex((entry) => entry.id === "starIngredient");
  if (starIdx !== -1 && capped.length >= 4) {
    const targetIdx = fridgeEntry ? 2 : 3;
    if (starIdx !== targetIdx && targetIdx < capped.length) {
      const [starEntry] = capped.splice(starIdx, 1);
      capped.splice(targetIdx, 0, starEntry);
    }
  }

  // Assign alternating Popote pastel bands across carousels (sand for fridge, yellow for star,
  // first post-hero stays cream, never two colored bands back-to-back or same color twice in a row).
  const PREFERRED_BAND: Partial<Record<ThemeId, Exclude<ThemeCarouselVariant, "default">>> = {
    fridge: "fridge",
    starIngredient: "star",
    weather: "powder",
    season: "powder",
    soups: "powder",
    event: "radish",
    fakeaway: "radish",
    comfort: "radish",
    forHousehold: "sage",
    seasonalProduce: "sage",
    balanced: "sage",
    lunchbox: "sage",
  };
  const BAND_CYCLE: readonly Exclude<ThemeCarouselVariant, "default">[] = [
    "powder",
    "radish",
    "sage",
  ];
  const postHeroIdx = fridgeEntry ? 1 : 0;
  let lastBandColor: string | null = fridgeEntry ? "fridge" : null;
  let cycleIdx = 0;

  for (let i = 0; i < capped.length; i += 1) {
    const entry = capped[i];
    if (entry.id === "fridge") {
      entry.variant = "fridge";
      continue;
    }
    if (i === postHeroIdx) {
      entry.variant = "default";
      continue;
    }
    if (entry.id === "starIngredient") {
      entry.variant = "star";
      lastBandColor = "star";
      continue;
    }
    const prevIsColored = i > 0 && capped[i - 1].variant !== "default";
    const nextIsStar = i + 1 < capped.length && capped[i + 1].id === "starIngredient";
    if (prevIsColored || nextIsStar) {
      entry.variant = "default";
      continue;
    }
    const preferred = PREFERRED_BAND[entry.id];
    let chosen: Exclude<ThemeCarouselVariant, "default">;
    if (preferred && preferred !== "fridge" && preferred !== lastBandColor) {
      chosen = preferred;
    } else {
      let candidate = BAND_CYCLE[cycleIdx % BAND_CYCLE.length];
      cycleIdx += 1;
      if (candidate === lastBandColor) {
        candidate = BAND_CYCLE[cycleIdx % BAND_CYCLE.length];
        cycleIdx += 1;
      }
      chosen = candidate;
    }
    entry.variant = chosen;
    lastBandColor = chosen;
  }

  // Cross-carousel recipe deduplication (keeps fridge exact; tops up others only if pool is small).
  const seenRecipeIds = new Set<string>(options?.excludeIds ?? []);
  const result: ThemeCarousel[] = [];

  for (const entry of capped) {
    let selected: Recipe[];
    if (entry.id === "fridge") {
      selected = entry.pool.slice(0, limit);
    } else {
      const fresh = entry.pool.filter((r) => !seenRecipeIds.has(r.id));
      if (fresh.length >= Math.min(limit, entry.pool.length)) {
        selected = fresh.slice(0, limit);
      } else {
        const freshIds = new Set(fresh.map((r) => r.id));
        const backfill = entry.pool.filter((r) => !freshIds.has(r.id));
        selected = [...fresh, ...backfill].slice(0, limit);
      }
    }

    for (const r of selected) {
      seenRecipeIds.add(r.id);
    }

    result.push({
      id: entry.id,
      title: entry.title,
      kicker: entry.kicker,
      subtitle: entry.subtitle,
      variant: entry.variant,
      recipes: selected,
      totalCount: entry.totalCount,
      stockMatches: entry.stockMatches,
    });
  }

  return result;
}

interface SeasonalCardDef {
  title: string;
  ingredientName: string;
  tone: CategoryCardTone;
}

const MONTHLY_PRODUCE_CARDS: readonly (readonly SeasonalCardDef[])[] = [
  // Janvier
  [
    { title: "Poireaux", ingredientName: "poireau", tone: "kale" },
    { title: "Endives", ingredientName: "endive", tone: "sage" },
    { title: "Butternut", ingredientName: "butternut", tone: "yolk" },
    { title: "Choux", ingredientName: "chou", tone: "powder" },
    { title: "Épinards", ingredientName: "epinard", tone: "kale" },
    { title: "Potimarron", ingredientName: "potimarron", tone: "coral" },
  ],
  // Février
  [
    { title: "Poireaux", ingredientName: "poireau", tone: "kale" },
    { title: "Épinards", ingredientName: "epinard", tone: "sage" },
    { title: "Endives", ingredientName: "endive", tone: "yolk" },
    { title: "Betterave", ingredientName: "betterave", tone: "radish" },
    { title: "Choux", ingredientName: "chou", tone: "powder" },
    { title: "Oranges", ingredientName: "orange", tone: "coral" },
  ],
  // Mars
  [
    { title: "Épinards", ingredientName: "epinard", tone: "kale" },
    { title: "Poireaux", ingredientName: "poireau", tone: "sage" },
    { title: "Carottes", ingredientName: "carotte", tone: "coral" },
    { title: "Chou-fleur", ingredientName: "chou-fleur", tone: "powder" },
    { title: "Endives", ingredientName: "endive", tone: "yolk" },
    { title: "Radis", ingredientName: "radis", tone: "radish" },
  ],
  // Avril
  [
    { title: "Asperges", ingredientName: "asperge", tone: "kale" },
    { title: "Petits pois", ingredientName: "petits pois", tone: "sage" },
    { title: "Radis", ingredientName: "radis", tone: "radish" },
    { title: "Épinards", ingredientName: "epinard", tone: "powder" },
    { title: "Fraises", ingredientName: "fraise", tone: "coral" },
    { title: "Artichauts", ingredientName: "artichaut", tone: "yolk" },
  ],
  // Mai
  [
    { title: "Asperges", ingredientName: "asperge", tone: "kale" },
    { title: "Courgettes", ingredientName: "courgette", tone: "sage" },
    { title: "Fraises", ingredientName: "fraise", tone: "coral" },
    { title: "Petits pois", ingredientName: "petits pois", tone: "yolk" },
    { title: "Radis", ingredientName: "radis", tone: "radish" },
    { title: "Fèves", ingredientName: "feve", tone: "powder" },
  ],
  // Juin
  [
    { title: "Courgettes", ingredientName: "courgette", tone: "kale" },
    { title: "Tomates", ingredientName: "tomate", tone: "coral" },
    { title: "Aubergines", ingredientName: "aubergine", tone: "radish" },
    { title: "Poivrons", ingredientName: "poivron", tone: "yolk" },
    { title: "Melon", ingredientName: "melon", tone: "powder" },
    { title: "Abricots", ingredientName: "abricot", tone: "sage" },
  ],
  // Juillet
  [
    { title: "Tomates", ingredientName: "tomate", tone: "coral" },
    { title: "Courgettes", ingredientName: "courgette", tone: "kale" },
    { title: "Aubergines", ingredientName: "aubergine", tone: "radish" },
    { title: "Poivrons", ingredientName: "poivron", tone: "yolk" },
    { title: "Concombre", ingredientName: "concombre", tone: "sage" },
    { title: "Melon", ingredientName: "melon", tone: "powder" },
  ],
  // Août
  [
    { title: "Tomates", ingredientName: "tomate", tone: "coral" },
    { title: "Courgettes", ingredientName: "courgette", tone: "kale" },
    { title: "Aubergines", ingredientName: "aubergine", tone: "radish" },
    { title: "Poivrons", ingredientName: "poivron", tone: "yolk" },
    { title: "Figues", ingredientName: "figue", tone: "powder" },
    { title: "Concombre", ingredientName: "concombre", tone: "sage" },
  ],
  // Septembre
  [
    { title: "Champignons", ingredientName: "champignon", tone: "yolk" },
    { title: "Potimarron", ingredientName: "potimarron", tone: "coral" },
    { title: "Poivrons", ingredientName: "poivron", tone: "radish" },
    { title: "Épinards", ingredientName: "epinard", tone: "kale" },
    { title: "Aubergines", ingredientName: "aubergine", tone: "powder" },
    { title: "Poires", ingredientName: "poire", tone: "sage" },
  ],
  // Octobre
  [
    { title: "Potimarron", ingredientName: "potimarron", tone: "coral" },
    { title: "Butternut", ingredientName: "butternut", tone: "yolk" },
    { title: "Champignons", ingredientName: "champignon", tone: "sage" },
    { title: "Poireaux", ingredientName: "poireau", tone: "kale" },
    { title: "Pommes", ingredientName: "pomme", tone: "radish" },
    { title: "Poires", ingredientName: "poire", tone: "powder" },
  ],
  // Novembre
  [
    { title: "Butternut", ingredientName: "butternut", tone: "yolk" },
    { title: "Potimarron", ingredientName: "potimarron", tone: "coral" },
    { title: "Poireaux", ingredientName: "poireau", tone: "kale" },
    { title: "Brocolis", ingredientName: "brocoli", tone: "sage" },
    { title: "Endives", ingredientName: "endive", tone: "powder" },
    { title: "Choux", ingredientName: "chou", tone: "radish" },
  ],
  // Décembre
  [
    { title: "Endives", ingredientName: "endive", tone: "kale" },
    { title: "Poireaux", ingredientName: "poireau", tone: "sage" },
    { title: "Butternut", ingredientName: "butternut", tone: "yolk" },
    { title: "Choux", ingredientName: "chou", tone: "powder" },
    { title: "Potimarron", ingredientName: "potimarron", tone: "coral" },
    { title: "Marrons", ingredientName: "marron", tone: "radish" },
  ],
];

function pickTransparentRecipeImages(recipes: readonly Recipe[], limit = 2): string[] {
  const sorted = [...recipes]
    .filter((r) => Boolean(r.image) && !r.tags?.includes("media:opaque"))
    .sort((a, b) => (b.likes || 0) - (a.likes || 0) || (b.rating || 0) - (a.rating || 0));

  const seen = new Set<string>();
  const images: string[] = [];
  for (const r of sorted) {
    if (seen.has(r.image)) continue;
    seen.add(r.image);
    images.push(r.image);
    if (images.length >= limit) break;
  }
  return images;
}

export function buildSeasonalProduceCards(
  recipes: readonly Recipe[],
  options?: { now?: Date; excludedIngredients?: readonly string[]; minCount?: number }
): CategoryCardItem[] {
  const now = options?.now ?? new Date();
  const minCount = options?.minCount ?? 5;
  const monthIdx = Math.max(0, Math.min(11, now.getMonth()));
  const defs = MONTHLY_PRODUCE_CARDS[monthIdx];
  const excludedNorms = (options?.excludedIngredients ?? [])
    .map((s) => normalizeText(s).trim())
    .filter(Boolean);

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const needle = normalizeText(def.ingredientName);
    if (excludedNorms.some((ex) => ex.includes(needle) || needle.includes(ex))) {
      continue;
    }
    const matching = recipes.filter((r) =>
      (r.constituents || []).some((c) => normalizeText(c.name).includes(needle))
    );
    if (matching.length < minCount) continue;

    cards.push({
      id: `season-${def.ingredientName}`,
      title: def.title,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "ingredient", ingredientName: def.ingredientName },
    });
  }
  return cards;
}

export function buildMoodCategoryCards(
  recipes: readonly Recipe[],
  options?: { excludedUtensils?: readonly string[]; minCount?: number }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const hideAirfryer = isAirfryerExcluded(options?.excludedUtensils);

  const defs: {
    id: string;
    themeId: ThemeId;
    title: string;
    badge: string;
    tone: CategoryCardTone;
  }[] = [
    { id: "mood-quick", themeId: "quick", title: "Prêt en un clin d'œil", badge: "≤ 20 min", tone: "yolk" },
    { id: "mood-budget", themeId: "budget", title: "Nos recettes petit prix", badge: "€", tone: "powder" },
    { id: "mood-onepot", themeId: "onePot", title: "Un seul plat, zéro galère", badge: "1 plat", tone: "kale" },
    { id: "mood-fakeaway", themeId: "fakeaway", title: "Street food maison", badge: "Maison", tone: "radish" },
    { id: "mood-balanced", themeId: "balanced", title: "Recettes équilibrées", badge: "Nutri-Score A–B", tone: "sage" },
  ];
  if (!hideAirfryer) {
    defs.push({
      id: "mood-airfryer",
      themeId: "airfryer",
      title: "Croustillant au Airfryer",
      badge: "Airfryer",
      tone: "coral",
    });
  }

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => matchesTheme(r, def.themeId));
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      badge: def.badge,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "theme", themeId: def.themeId },
    });
  }
  return cards;
}

export function buildWorldCuisineCards(
  recipes: readonly Recipe[],
  options?: { minCount?: number }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const defs: { id: string; themeId: ThemeId; title: string; tone: CategoryCardTone }[] = [
    { id: "world-it", themeId: "cuisineItalian", title: "Italienne", tone: "radish" },
    { id: "world-as", themeId: "cuisineAsian", title: "Asiatique", tone: "kale" },
    { id: "world-in", themeId: "cuisineIndian", title: "Indienne", tone: "yolk" },
    { id: "world-mx", themeId: "cuisineMexican", title: "Mexicaine", tone: "coral" },
    { id: "world-or", themeId: "cuisineOriental", title: "Orientale", tone: "powder" },
  ];

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => matchesTheme(r, def.themeId));
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "theme", themeId: def.themeId },
    });
  }
  return cards;
}

export function buildSweetCategoryCards(
  recipes: readonly Recipe[],
  options?: { minCount?: number }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const defs: { id: string; themeId: ThemeId; title: string; tone: CategoryCardTone }[] = [
    { id: "sweet-choco", themeId: "sweetChocolate", title: "Chocolat", tone: "coral" },
    { id: "sweet-cakes", themeId: "sweetCakes", title: "Gâteaux & cookies", tone: "yolk" },
    { id: "sweet-fruits", themeId: "sweetFruits", title: "Aux fruits", tone: "radish" },
    { id: "sweet-crepes", themeId: "sweetCrepes", title: "Crêpes & gaufres", tone: "powder" },
    { id: "sweet-all", themeId: "dessert", title: "Tous les desserts", tone: "kale" },
  ];

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => matchesTheme(r, def.themeId));
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "theme", themeId: def.themeId },
    });
  }
  return cards;
}

export function buildDishTypeCategoryCards(
  recipes: readonly Recipe[],
  options?: { minCount?: number }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const defs: { id: string; dishType: DishType; title: string; tone: CategoryCardTone }[] = [
    { id: "type-aperitif", dishType: "aperitif", title: "Apéritif", tone: "yolk" },
    { id: "type-entree", dishType: "entree", title: "Entrées", tone: "sage" },
    { id: "type-plat", dishType: "plat", title: "Plats", tone: "coral" },
    { id: "type-dessert", dishType: "dessert", title: "Desserts", tone: "radish" },
    { id: "type-sauce", dishType: "sauce", title: "Sauces & dips", tone: "powder" },
    { id: "type-boisson", dishType: "boisson", title: "Boissons", tone: "kale" },
  ];

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => classifyDishType(r) === def.dishType);
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "dishType", dishType: def.dishType },
    });
  }
  return cards;
}

export function buildOccasionCategoryCards(
  recipes: readonly Recipe[],
  options?: { minCount?: number }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const defs: {
    id: string;
    themeId: ThemeId;
    title: string;
    badge: string;
    tone: CategoryCardTone;
  }[] = [
    { id: "occ-brunch", themeId: "brunch", title: "Brunch & p'tit déj", badge: "Week-end", tone: "yolk" },
    { id: "occ-apero", themeId: "apero", title: "Apéro entre amis", badge: "À partager", tone: "radish" },
    { id: "occ-lunchbox", themeId: "lunchbox", title: "Lunchbox du midi", badge: "À emporter", tone: "sage" },
    { id: "occ-batch", themeId: "batchCooking", title: "Batch cooking", badge: "D'avance", tone: "powder" },
    { id: "occ-easy", themeId: "easy", title: "Soir de semaine", badge: "Facile", tone: "kale" },
  ];

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => matchesTheme(r, def.themeId));
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      badge: def.badge,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "theme", themeId: def.themeId },
    });
  }
  return cards;
}

export function buildCravingCategoryCards(
  recipes: readonly Recipe[],
  options?: {
    activeHabits?: readonly HabitKey[];
    excludedUtensils?: readonly string[];
    minCount?: number;
  }
): CategoryCardItem[] {
  const minCount = options?.minCount ?? 5;
  const activeHabits = options?.activeHabits ?? [];
  const hideDairy = activeHabits.includes("vegan") || activeHabits.includes("dairyFree");
  const hideOven = isOvenExcluded(options?.excludedUtensils);

  const defs: { id: string; themeId: ThemeId; title: string; tone: CategoryCardTone }[] = [
    { id: "crav-pasta", themeId: "pasta", title: "Pâtes & risottos", tone: "yolk" },
    { id: "crav-tartes", themeId: "tartesQuiches", title: "Tartes & quiches", tone: "powder" },
    { id: "crav-soups", themeId: "soups", title: "Soupes & veloutés", tone: "kale" },
  ];
  if (!hideDairy) {
    defs.push({ id: "crav-cheese", themeId: "cheeseLovers", title: "Fromage fondu", tone: "coral" });
  }
  if (!hideOven) {
    defs.push({ id: "crav-oven", themeId: "oven", title: "Tout au four", tone: "radish" });
  }
  defs.push({ id: "crav-nocook", themeId: "noCook", title: "Sans cuisson", tone: "sage" });

  const cards: CategoryCardItem[] = [];
  for (const def of defs) {
    const matching = recipes.filter((r) => matchesTheme(r, def.themeId));
    if (matching.length < minCount) continue;

    cards.push({
      id: def.id,
      title: def.title,
      subtitle: `${matching.length} recettes`,
      tone: def.tone,
      images: pickTransparentRecipeImages(matching, 2),
      action: { kind: "theme", themeId: def.themeId },
    });
  }
  return cards;
}
