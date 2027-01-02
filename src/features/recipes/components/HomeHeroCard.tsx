import { Link } from "react-router-dom";
import { ChevronRightIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { HeroPick } from "../../../domain/services/recipeThemes";
import styles from "./HomeHeroCard.module.css";

interface HomeHeroCardProps {
  hero: HeroPick;
  onOpenRecipe?: (recipeId: string) => void;
}

export function HomeHeroCard({ hero, onOpenRecipe }: HomeHeroCardProps) {
  const { recipe, kicker, reason } = hero;
  const detailPath = `/recettes/${encodeURIComponent(recipe.slug)}`;

  return (
    <section className={styles.wrap} aria-label={kicker}>
      <Link
        to={detailPath}
        data-recipe-id={recipe.id}
        className={styles.card}
        onClick={() => onOpenRecipe?.(recipe.id)}
      >
        <div className={styles.content}>
          <span className={styles.kicker}>{kicker}</span>
          <h2 className={styles.title}>{recipe.title}</h2>
          <span className={styles.reason}>{reason}</span>
          <span className={styles.cta}>
            <span>Cuisiner</span>
            <ChevronRightIcon className={styles.ctaIcon} />
          </span>
        </div>

        <div className={styles.plateWrap}>
          <SmartImage
            src={recipe.image}
            fallbackSrc={recipe.remoteImageUrl}
            alt={recipe.title}
            className={styles.plate}
            loading="eager"
            fetchPriority="high"
            skeletonShape="circle"
            skeletonTone="onColor"
          />
        </div>
      </Link>
    </section>
  );
}
