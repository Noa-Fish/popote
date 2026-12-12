import { useNavigate } from "react-router-dom";
import { ClockIcon, HeartIcon } from "../../../components/ui/Icons";
import { PriceBadge } from "../../../components/ui/PriceBadge";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { Recipe } from "../../../domain/models/recipe";
import { formatDuration, formatRating } from "../../../domain/services/quantityFormatter";
import styles from "./RecipeCard.module.css";

interface RecipeCardProps {
  recipe: Recipe;
  isFavorite: boolean;
  onToggleFavorite: (recipeId: string) => void;
}

export function RecipeCard({ recipe, isFavorite, onToggleFavorite }: RecipeCardProps) {
  const navigate = useNavigate();

  const openDetail = () => {
    navigate(`/recettes/${encodeURIComponent(recipe.slug)}`);
  };

  return (
    <article className={styles.card} onClick={openDetail}>
      <div className={styles.imageWrap}>
        <SmartImage
          src={recipe.image}
          fallbackSrc={recipe.remoteImageUrl}
          alt={recipe.title}
          className={styles.image}
          loading="lazy"
        />
      </div>

      <div className={styles.body}>
        <h2 className={styles.title}>{recipe.title}</h2>
        <div className={styles.meta}>
          <span className={styles.metaItem}>
            <span className={styles.starIcon}>★</span> {formatRating(recipe.rating)}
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
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(recipe.id);
            }}
          >
            <HeartIcon filled={isFavorite} />
          </button>

          <button
            type="button"
            className={styles.viewBtn}
            onClick={(e) => {
              e.stopPropagation();
              openDetail();
            }}
          >
            Voir la recette
          </button>
        </div>
      </div>
    </article>
  );
}
