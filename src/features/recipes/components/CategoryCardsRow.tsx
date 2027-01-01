import { SmartImage } from "../../../components/ui/SmartImage";
import { resolveCardRecipeImage } from "../../../domain/services/recipeMedia";
import type { CategoryCardItem, CategoryCardTone } from "../../../domain/services/recipeThemes";
import styles from "./CategoryCardsRow.module.css";

interface CategoryCardsRowProps {
  id: string;
  title: string;
  subtitle?: string;
  items: readonly CategoryCardItem[];
  layout?: "pill" | "editorial";
  onSelect: (item: CategoryCardItem) => void;
}

const TONE_CLASS: Record<CategoryCardTone, string> = {
  kale: styles.toneKale,
  yolk: styles.toneYolk,
  powder: styles.tonePowder,
  radish: styles.toneRadish,
  coral: styles.toneCoral,
  sage: styles.toneSage,
};

export function CategoryCardsRow({
  id,
  title,
  subtitle,
  items,
  layout = "pill",
  onSelect,
}: CategoryCardsRowProps) {
  if (items.length < 2) return null;
  const headingId = `category-row-${id}`;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <div className={styles.header}>
        <h2 id={headingId} className={styles.title}>
          {title}
        </h2>
        {subtitle ? <span className={styles.subtitle}>{subtitle}</span> : null}
      </div>

      <div className={styles.track}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`${styles.card} ${
              layout === "editorial" ? styles.cardEditorial : styles.cardPill
            } ${TONE_CLASS[item.tone]}`}
            aria-label={
              item.subtitle ? `${item.title} (${item.subtitle})` : item.title
            }
            onClick={() => onSelect(item)}
          >
            {item.images[1] ? (() => {
              const backImg = resolveCardRecipeImage(item.images[1]);
              return (
                <SmartImage
                  src={backImg.src}
                  fallbackSrc={backImg.fallbackSrc}
                  alt=""
                  className={styles.plateBack}
                  loading="lazy"
                  skeletonShape="circle"
                  skeletonTone="onColor"
                />
              );
            })() : null}
            {item.images[0] ? (() => {
              const frontImg = resolveCardRecipeImage(item.images[0]);
              return (
                <SmartImage
                  src={frontImg.src}
                  fallbackSrc={frontImg.fallbackSrc}
                  alt=""
                  className={styles.plateFront}
                  loading="lazy"
                  skeletonShape="circle"
                  skeletonTone="onColor"
                />
              );
            })() : null}

            {layout === "editorial" ? (
              <div className={styles.editorialCopy}>
                <span className={styles.editorialTitle}>{item.title}</span>
                {item.badge ? <span className={styles.editorialBadge}>{item.badge}</span> : null}
              </div>
            ) : (
              <div className={styles.pillCopy}>
                <span className={styles.pillTitle}>{item.title}</span>
                {item.subtitle ? <span className={styles.pillSub}>{item.subtitle}</span> : null}
              </div>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
