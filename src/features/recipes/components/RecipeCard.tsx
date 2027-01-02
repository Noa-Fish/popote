import { Link } from "react-router-dom";
import { FavoriteHeart } from "../../../components/ui/FavoriteHeart";
import { PriceBadge } from "../../../components/ui/PriceBadge";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { Recipe } from "../../../domain/models/recipe";
import { formatDuration, formatRating } from "../../../domain/services/quantityFormatter";
import { resolveCardRecipeImage } from "../../../domain/services/recipeMedia";
import styles from "./RecipeCard.module.css";

interface RecipeCardProps {
  recipe: Recipe;
  isFavorite: boolean;
  favoriteDisabled?: boolean;
  isLastViewed?: boolean;
  badgeLabel?: string;
  badgeTone?: "urgent" | "stock";
  priority?: boolean;
  onOpenRecipe?: (recipeId: string) => void;
  onToggleFavorite: (recipeId: string) => void;
}

export function RecipeCard({
  recipe,
  isFavorite,
  favoriteDisabled = false,
  isLastViewed = false,
  badgeLabel,
  badgeTone = "stock",
  priority = false,
  onOpenRecipe,
  onToggleFavorite,
}: RecipeCardProps) {
  const detailPath = `/recettes/${encodeURIComponent(recipe.slug)}`;
  const isOpaqueImage = Boolean(recipe.tags?.includes("media:opaque"));
  const cardImg = resolveCardRecipeImage(recipe.image, recipe.remoteImageUrl);

  return (
    <article
      data-recipe-id={recipe.id}
      className={`${styles.card} ${isLastViewed ? styles.cardLastViewed : ""}`}
    >
      <Link
        to={detailPath}
        className={styles.cardLink}
        onClick={() => onOpenRecipe?.(recipe.id)}
      >
        <div className={styles.plateWrap}>
          <SmartImage
            src={cardImg.src}
            fallbackSrc={cardImg.fallbackSrc}
            alt={recipe.title}
            className={`${styles.image} ${isOpaqueImage ? styles.imageOpaque : ""}`}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            skeletonShape="circle"
          />
        </div>

        {isLastViewed ? (
          <span className={`${styles.badge} ${styles.badgeLastViewed}`}>Vue à l&apos;instant</span>
        ) : badgeLabel ? (
          <span
            className={`${styles.badge} ${
              badgeTone === "urgent" ? styles.badgeUrgent : styles.badgeStock
            }`}
          >
            {badgeLabel}
          </span>
        ) : null}

        <h3 className={styles.title}>{recipe.title}</h3>

        <div className={styles.meta}>
          <span className={styles.metaItem}>
            <span className={styles.starIcon} aria-hidden="true">
              ★
            </span>{" "}
            {formatRating(recipe.rating)}
          </span>
          {recipe.totalTime > 0 ? (
            <span className={styles.metaItem}>· {formatDuration(recipe.totalTime)}</span>
          ) : null}
        </div>
      </Link>

      <div className={styles.footer}>
        <button
          type="button"
          className={`${styles.favBtn} ${isFavorite ? styles.favBtnActive : ""}`}
          aria-label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
          disabled={favoriteDisabled}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(recipe.id);
          }}
        >
          <FavoriteHeart filled={isFavorite} />
        </button>

        <PriceBadge level={recipe.priceLevel} className={styles.priceBadge} />
      </div>
    </article>
  );
}
