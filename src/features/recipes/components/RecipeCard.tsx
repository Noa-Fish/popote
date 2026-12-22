import { Link } from "react-router-dom";
import { ClockIcon, HeartIcon } from "../../../components/ui/Icons";
import { PriceBadge } from "../../../components/ui/PriceBadge";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { Recipe } from "../../../domain/models/recipe";
import { formatDuration, formatRating } from "../../../domain/services/quantityFormatter";
import styles from "./RecipeCard.module.css";

interface RecipeCardProps {
  recipe: Recipe;
  isFavorite: boolean;
  favoriteDisabled?: boolean;
  isLastViewed?: boolean;
  priority?: boolean;
  onOpenRecipe?: (recipeId: string) => void;
  onToggleFavorite: (recipeId: string) => void;
}

export function RecipeCard({
  recipe,
  isFavorite,
  favoriteDisabled = false,
  isLastViewed = false,
  priority = false,
  onOpenRecipe,
  onToggleFavorite,
}: RecipeCardProps) {
  const detailPath = `/recettes/${encodeURIComponent(recipe.slug)}`;

  return (
    <article
      data-recipe-id={recipe.id}
      className={`${styles.card} ${isLastViewed ? styles.cardLastViewed : ""}`}
    >
      {isLastViewed ? (
        <span className={styles.lastViewedBadge}>Vue à l&apos;instant</span>
      ) : null}
      <div className={styles.imageWrap}>
        <SmartImage
          src={recipe.image}
          fallbackSrc={recipe.remoteImageUrl}
          alt={recipe.title}
          className={styles.image}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
        />
      </div>

      <div className={styles.body}>
        <h2 className={styles.title}>{recipe.title}</h2>
        <div className={styles.meta}>
          <span className={styles.metaItem}>
            <span className={styles.starIcon} aria-hidden="true">
              ★
            </span>{" "}
            {formatRating(recipe.rating)}
          </span>
          <span className={styles.metaItem}>
            <ClockIcon className={styles.clockIcon} /> {formatDuration(recipe.totalTime)}
          </span>
        </div>

        <PriceBadge level={recipe.priceLevel} className={styles.priceWrap} />

        <div className={styles.actions}>
          <button
            type="button"
            className={`${styles.favBtn} ${isFavorite ? styles.favBtnActive : ""}`}
            aria-label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            disabled={favoriteDisabled}
            onClick={() => onToggleFavorite(recipe.id)}
          >
            <HeartIcon filled={isFavorite} />
          </button>

          <Link
            to={detailPath}
            className={styles.viewBtn}
            onClick={() => onOpenRecipe?.(recipe.id)}
          >
            Voir la recette
          </Link>
        </div>
      </div>
    </article>
  );
}
