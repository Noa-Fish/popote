import type { CSSProperties } from "react";
import styles from "./Skeleton.module.css";

interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  circle?: boolean;
  tone?: "default" | "onColor";
  className?: string;
}

export function Skeleton({
  width,
  height,
  circle = false,
  tone = "default",
  className = "",
}: SkeletonProps) {
  const style: CSSProperties = {};
  if (width !== undefined) style.width = typeof width === "number" ? `${width}px` : width;
  if (height !== undefined) style.height = typeof height === "number" ? `${height}px` : height;

  return (
    <span
      className={`${styles.skeleton} ${circle ? styles.circle : ""} ${
        tone === "onColor" ? styles.onColor : ""
      } ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

function RecipeCardSkeleton() {
  return (
    <div className={styles.cardSkel} aria-hidden="true">
      <Skeleton circle className={styles.cardPlate} />
      <Skeleton width="84%" height={14} />
      <Skeleton width="56%" height={12} />
      <div className={styles.cardMetaRow}>
        <Skeleton width={28} height={28} circle />
        <Skeleton width={38} height={16} />
      </div>
    </div>
  );
}

interface HomeFeedSkeletonProps {
  syncMessage?: string;
  showSearchBar?: boolean;
}

export function HomeFeedSkeleton({ syncMessage, showSearchBar = true }: HomeFeedSkeletonProps) {
  return (
    <section
      className={styles.homeWrap}
      aria-busy="true"
      aria-label={syncMessage ?? "Chargement des recettes"}
    >
      {syncMessage ? <p className={styles.syncBanner}>{syncMessage}</p> : null}
      {showSearchBar ? <Skeleton width="100%" height={48} className={styles.searchBarSkel} /> : null}
      <div className={styles.heroSkel} aria-hidden="true">
        <div className={styles.heroCopy}>
          <Skeleton width={96} height={12} />
          <Skeleton width="82%" height={24} />
          <Skeleton width="62%" height={14} />
          <Skeleton width={116} height={38} />
        </div>
        <Skeleton circle className={styles.heroPlate} />
      </div>
      {[0, 1].map((row) => (
        <div key={row} className={styles.carouselGroup} aria-hidden="true">
          <div className={styles.carouselHeader}>
            <Skeleton width={row === 0 ? 180 : 150} height={22} />
            <Skeleton width={68} height={16} />
          </div>
          <div className={styles.carouselTrack}>
            {Array.from({ length: 4 }, (_, idx) => (
              <RecipeCardSkeleton key={idx} />
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export function CarouselSentinelSkeleton() {
  return (
    <div
      className={styles.sentinelWrap}
      aria-busy="true"
      aria-label="Chargement des sélections suivantes"
    >
      <div className={styles.carouselGroup} aria-hidden="true">
        <div className={styles.carouselHeader}>
          <Skeleton width={160} height={20} />
          <Skeleton width={64} height={14} />
        </div>
        <div className={styles.carouselTrack}>
          {Array.from({ length: 4 }, (_, idx) => (
            <RecipeCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}

interface RecipeGridSkeletonProps {
  count?: number;
  syncMessage?: string;
}

export function RecipeGridSkeleton({ count = 10, syncMessage }: RecipeGridSkeletonProps) {
  return (
    <>
      {syncMessage ? <p className={styles.syncBanner}>{syncMessage}</p> : null}
      <section
        className={styles.grid}
        aria-busy="true"
        aria-label={syncMessage ?? "Chargement des recettes"}
      >
        {Array.from({ length: count }, (_, idx) => (
          <RecipeCardSkeleton key={idx} />
        ))}
      </section>
    </>
  );
}

export function RecipeDetailSkeleton() {
  return (
    <div className={styles.detailWrap} aria-busy="true" aria-label="Chargement de la recette">
      <div className={styles.detailTopBar} aria-hidden="true">
        <Skeleton width={44} height={44} circle />
        <Skeleton width={44} height={44} circle />
      </div>
      <div className={styles.detailHero} aria-hidden="true">
        <Skeleton width={220} height={220} circle />
        <Skeleton width="76%" height={28} />
        <Skeleton width="52%" height={14} />
        <div className={styles.detailMetaRow}>
          <Skeleton width={76} height={32} />
          <Skeleton width={76} height={32} />
          <Skeleton width={76} height={32} />
        </div>
      </div>
      <div className={styles.detailCard} aria-hidden="true">
        <Skeleton width={140} height={20} />
        {Array.from({ length: 5 }, (_, idx) => (
          <div key={idx} className={styles.detailIngRow}>
            <Skeleton width={40} height={40} circle />
            <Skeleton width={idx % 2 === 0 ? "62%" : "48%"} height={14} />
            <Skeleton width={48} height={14} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StockListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className={styles.stockWrap} aria-busy="true" aria-label="Chargement du stock">
      <Skeleton width={120} height={16} />
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={styles.stockRow} aria-hidden="true">
          <Skeleton width={44} height={44} />
          <div className={styles.stockCopy}>
            <Skeleton width={idx % 2 === 0 ? "58%" : "44%"} height={15} />
            <Skeleton width="100%" height={6} />
          </div>
          <Skeleton width={46} height={14} />
        </div>
      ))}
    </div>
  );
}

export function MembersSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className={styles.membersWrap} aria-busy="true" aria-label="Chargement des membres">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={styles.memberRow} aria-hidden="true">
          <Skeleton width={38} height={38} circle />
          <div className={styles.memberCopy}>
            <Skeleton width={idx % 2 === 0 ? "52%" : "40%"} height={14} />
            <Skeleton width="34%" height={11} />
          </div>
          <Skeleton width={68} height={22} />
        </div>
      ))}
    </div>
  );
}

export function PreferenceTilesSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={styles.tilesGrid} aria-busy="true" aria-label="Chargement des préférences">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className={styles.tileCard} aria-hidden="true">
          <Skeleton width={44} height={44} circle />
          <Skeleton width="72%" height={14} />
        </div>
      ))}
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className={styles.profileWrap} aria-busy="true" aria-label="Chargement du profil">
      <div className={styles.profileCard} aria-hidden="true">
        <div className={styles.profileHead}>
          <Skeleton width={68} height={68} circle />
          <div className={styles.memberCopy}>
            <Skeleton width="55%" height={18} />
            <Skeleton width="38%" height={12} />
          </div>
        </div>
        <Skeleton width="100%" height={44} />
      </div>
      {[0, 1].map((idx) => (
        <div key={idx} className={styles.profileCard} aria-hidden="true">
          <Skeleton width={140} height={18} />
          <Skeleton width="88%" height={14} />
          <Skeleton width="64%" height={14} />
        </div>
      ))}
    </div>
  );
}

export function AppBootSkeleton({ label }: { label: string }) {
  return (
    <main id="main-content" className="container" aria-busy="true" aria-label={label}>
      <span className="sr-only">{label}</span>
      <HomeFeedSkeleton />
    </main>
  );
}
