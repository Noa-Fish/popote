import { ChevronRightIcon } from "../../../components/ui/Icons";
import type { ThemeCarousel, ThemeId } from "../../../domain/services/recipeThemes";
import { RecipeCard } from "./RecipeCard";
import styles from "./ThemeCarouselRow.module.css";

interface ThemeCarouselRowProps {
  carousel: ThemeCarousel;
  isFavorite: (id: string) => boolean;
  favoriteDisabled?: boolean;
  lastViewedRecipeId?: string | null;
  onOpenRecipe?: (recipeId: string) => void;
  onToggleFavorite: (id: string) => void;
  onSeeAll: (themeId: ThemeId) => void;
  priority?: boolean;
}

const BAND_CLASSES: Partial<Record<string, string>> = {
  fridge: styles.bandFridge,
  star: styles.bandStar,
  powder: styles.bandPowder,
  radish: styles.bandRadish,
  sage: styles.bandSage,
};

export function ThemeCarouselRow({
  carousel,
  isFavorite,
  favoriteDisabled = false,
  lastViewedRecipeId = null,
  onOpenRecipe,
  onToggleFavorite,
  onSeeAll,
  priority = false,
}: ThemeCarouselRowProps) {
  const headingId = `carousel-heading-${carousel.id}`;
  const bandClass = BAND_CLASSES[carousel.variant] ?? "";
  const isBand = Boolean(bandClass);

  return (
    <section
      className={`${styles.section} ${bandClass}`}
      aria-labelledby={headingId}
    >
      <div className={`${styles.header} ${isBand ? styles.bandHeader : ""}`}>
        <div className={styles.headingBlock}>
          {carousel.kicker ? (
            <span
              className={`${styles.kicker} ${
                carousel.variant === "star" ? styles.kickerStar : ""
              }`}
            >
              {carousel.kicker}
            </span>
          ) : null}
          <h2 id={headingId} className={styles.title}>
            {carousel.title}
          </h2>
          {carousel.subtitle ? <span className={styles.subtitle}>{carousel.subtitle}</span> : null}
        </div>
        <button
          type="button"
          className={`${styles.seeAllBtn} ${
            carousel.variant === "star" ? styles.seeAllBtnStar : ""
          }`}
          aria-label={`Voir tout : ${carousel.title}`}
          onClick={() => onSeeAll(carousel.id)}
        >
          <span>Voir tout</span>
          <ChevronRightIcon className={styles.seeAllIcon} />
        </button>
      </div>

      <div className={`${styles.track} ${isBand ? styles.bandTrack : styles.bleedTrack}`}>
        {carousel.recipes.map((recipe, idx) => {
          const stockMatch = carousel.stockMatches?.[recipe.id];
          const badgeLabel = stockMatch
            ? stockMatch.urgentCount > 0
              ? "DLC urgente"
              : `${stockMatch.matchedCount}/${stockMatch.totalIngredients} en stock`
            : undefined;
          const badgeTone = stockMatch && stockMatch.urgentCount > 0 ? "urgent" : "stock";

          return (
            <div key={recipe.id} className={styles.item}>
              <RecipeCard
                recipe={recipe}
                badgeLabel={badgeLabel}
                badgeTone={badgeTone}
                priority={priority && idx < 4}
                isFavorite={isFavorite(recipe.id)}
                favoriteDisabled={favoriteDisabled}
                isLastViewed={recipe.id === lastViewedRecipeId}
                onOpenRecipe={onOpenRecipe}
                onToggleFavorite={onToggleFavorite}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
