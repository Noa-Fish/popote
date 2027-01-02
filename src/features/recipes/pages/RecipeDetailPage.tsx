import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { DifficultyBars } from "../../../components/ui/DifficultyBars";
import { FavoriteHeart } from "../../../components/ui/FavoriteHeart";
import {
  FlameIcon,
  KnifeIcon,
  PotIcon,
  PrintIcon,
  ShareIcon,
} from "../../../components/ui/Icons";
import { PriceBadge } from "../../../components/ui/PriceBadge";
import { ScoreBadge } from "../../../components/ui/ScoreBadge";
import { RecipeDetailSkeleton } from "../../../components/ui/Skeleton";
import { SmartImage } from "../../../components/ui/SmartImage";
import {
  formatDuration,
  formatIngredientQty,
  formatLikes,
  formatRating,
  formatUtensils,
} from "../../../domain/services/quantityFormatter";
import { findMatchingStockItem } from "../../../domain/services/stockService";
import type { StockItem } from "../../../domain/models/stock";
import { trackUserActivity } from "../../../storage/adapters/supabase/activityCloudService";
import { useStorage } from "../../../storage/StorageContext";
import { useAuth } from "../../auth/AuthContext";
import { useHousehold } from "../../household/HouseholdContext";
import { HeroMediaStage, type HeroMediaStageHandle } from "../components/HeroMediaStage";
import { useWakeLock } from "../hooks/useWakeLock";
import styles from "./RecipeDetailPage.module.css";

function StarsRow({ rating }: { rating: number | null }) {
  const filledCount = rating ? Math.round(rating) : 0;
  return (
    <div className={styles.stars}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= filledCount ? undefined : styles.starDim}>
          ★
        </span>
      ))}
    </div>
  );
}

export function RecipeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const storage = useStorage();
  const { client = null, user } = useAuth();
  const {
    activeHousehold,
    isOnline,
    recipes,
    favoriteIds,
    stockItems,
    isLoading,
    toggleFavorite,
    deductRecipeFromStock,
    restoreStockItems,
  } = useHousehold();
  const {
    supported: wakeLockSupported,
    enabled: wakeEnabled,
    error: wakeError,
    setWakeLockEnabled,
  } = useWakeLock();

  const decodedSlug = slug ? decodeURIComponent(slug) : "";
  const recipe = recipes.find((r) => r.slug === decodedSlug) || null;

  const [covers, setCovers] = useState(4);
  const [playingVideo, setPlayingVideo] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [note, setNote] = useState("");
  const [deductionMsg, setDeductionMsg] = useState<string | null>(null);
  const [deductionSnapshot, setDeductionSnapshot] = useState<StockItem[] | null>(null);
  const [deducting, setDeducting] = useState(false);
  const [actionToast, setActionToast] = useState<string>("");
  const [pantryInfoOpen, setPantryInfoOpen] = useState(false);
  const noteSaveTimerRef = useRef<number | null>(null);
  const deductionTimerRef = useRef<number | null>(null);
  const actionToastTimerRef = useRef<number | null>(null);
  const heroStageRef = useRef<HeroMediaStageHandle | null>(null);
  const lastTrackedRecipeIdRef = useRef<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [decodedSlug]);

  useEffect(() => {
    if (!recipe) return;
    setCovers(recipe.covers || 4);
    setPlayingVideo(false);
    setActiveStepIndex(-1);

    if (lastTrackedRecipeIdRef.current !== recipe.id) {
      lastTrackedRecipeIdRef.current = recipe.id;
      trackUserActivity(client, {
        userId: user?.id ?? null,
        householdId: activeHousehold.id,
        eventType: "recipe_viewed",
        targetId: recipe.id,
        isOnline,
      });
    }

    let cancelled = false;
    void storage.interactions
      .getNote(activeHousehold.id, recipe.id)
      .then((savedNote) => {
        if (!cancelled) setNote(savedNote);
      });

    return () => {
      cancelled = true;
    };
  }, [recipe, storage, activeHousehold.id, client, user?.id, isOnline]);

  useEffect(() => {
    return () => {
      if (noteSaveTimerRef.current !== null) {
        window.clearTimeout(noteSaveTimerRef.current);
      }
      if (deductionTimerRef.current !== null) {
        window.clearTimeout(deductionTimerRef.current);
      }
      if (actionToastTimerRef.current !== null) {
        window.clearTimeout(actionToastTimerRef.current);
      }
    };
  }, []);

  const handleNoteChange = (nextVal: string) => {
    if (!isOnline) return;
    setNote(nextVal);
    if (!recipe) return;
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
    }
    const targetRecipeId = recipe.id;
    const targetHouseholdId = activeHousehold.id;
    noteSaveTimerRef.current = window.setTimeout(() => {
      void storage.interactions.saveNote(targetHouseholdId, targetRecipeId, nextVal).catch(() => {});
    }, 300);
  };

  const flushNoteSave = () => {
    if (!isOnline || !recipe) return;
    if (noteSaveTimerRef.current !== null) {
      window.clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = null;
    }
    void storage.interactions.saveNote(activeHousehold.id, recipe.id, note).catch(() => {});
  };

  if (isLoading) {
    return (
      <main id="main-content" className={styles.detailView}>
        <RecipeDetailSkeleton />
      </main>
    );
  }

  if (!recipe) {
    return (
      <main id="main-content" className={styles.detailView}>
        <div className={styles.notFound}>
          <h1>Recette introuvable</h1>
          <p>Cette recette n&apos;est pas présente dans votre catalogue local.</p>
          <button
            type="button"
            className={styles.notFoundBtn}
            onClick={() => navigate("/")}
          >
            ← Retour aux recettes
          </button>
        </div>
      </main>
    );
  }

  const isFav = favoriteIds.has(recipe.id);
  const nutri = (recipe.scores || []).find((s) => s.id === "nutriscore");
  const green = (recipe.scores || []).find((s) => s.id === "greenscore");
  const utensilsText = formatUtensils(recipe.utensils);

  const bgColor = recipe.backgroundColor || "#14532d";
  const patternText = (() => {
    const clean = bgColor.replace("#", "").trim();
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return "#ffffff";
    const r = parseInt(full.slice(0, 2), 16) / 255;
    const g = parseInt(full.slice(2, 4), 16) / 255;
    const b = parseInt(full.slice(4, 6), 16) / 255;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.58 ? "#1f1a17" : "#ffffff";
  })();

  const layoutStyle = {
    "--pattern-color": bgColor,
    "--pattern-text": patternText,
    "--pattern-img": recipe.backgroundPatternUrl
      ? `url('${recipe.backgroundPatternUrl}')`
      : "none",
  } as CSSProperties;

  const goBack = () => {
    if (window.history.state && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate("/");
    }
  };

  return (
    <main id="main-content" className={styles.detailView}>
      <div className={styles.layout} style={layoutStyle}>
        <HeroMediaStage
          ref={heroStageRef}
          recipe={recipe}
          covers={covers}
          playingVideo={playingVideo}
          activeStepIndex={activeStepIndex}
          onStartVideo={() => {
            setPlayingVideo(true);
            setActiveStepIndex(-1);
          }}
          onCloseVideo={() => {
            setPlayingVideo(false);
            setActiveStepIndex(-1);
          }}
          onActiveStepChange={setActiveStepIndex}
          onBack={goBack}
        />

        <div
          className={`${styles.panel} ${playingVideo ? styles.panelAfterPlayingVideo : ""}`}
        >
          <div className={styles.actionBar}>
            <button type="button" className={styles.backBtn} onClick={goBack}>
              ← Retour
            </button>
          </div>

          {recipe.author?.name ? (
            <div className={styles.author}>
              {recipe.author.imageUrl ? (
                <SmartImage
                  src={recipe.author.imageUrl}
                  alt=""
                  className={styles.authorImg}
                />
              ) : null}
              <span>{recipe.author.name}</span>
            </div>
          ) : null}

          <h1 className={styles.title}>{recipe.title}</h1>

          <div className={styles.ratingRow}>
            <StarsRow rating={recipe.rating} />
            {recipe.votesCount ? (
              <span className={styles.votes}>{recipe.votesCount} notes</span>
            ) : null}
          </div>

          {recipe.description ? <p className={styles.desc}>{recipe.description}</p> : null}

          <div className={styles.scoreStrip}>
            <div className={styles.scoreCell}>
              <PriceBadge level={recipe.priceLevel} />
            </div>
            <div className={styles.scoreCell}>
              <DifficultyBars level={recipe.difficulty} />
            </div>
            <div className={styles.scoreCell}>
              {nutri ? (
                <ScoreBadge id={nutri.id} score={nutri.score} label={nutri.label} />
              ) : (
                "—"
              )}
            </div>
            <div className={styles.scoreCell}>
              {green ? (
                <ScoreBadge id={green.id} score={green.score} label={green.label} />
              ) : (
                "—"
              )}
            </div>
          </div>

          <div className={styles.recipeActionsRow}>
            <div className={styles.recipeActionIcons}>
              <button
                type="button"
                className={styles.iconActionBtn}
                aria-label="Partager la recette"
                title="Partager"
                onClick={() => {
                  const url = window.location.href;
                  if (navigator.share) {
                    void navigator.share({ title: recipe.title, url }).catch(() => {});
                  } else if (navigator.clipboard) {
                    void navigator.clipboard.writeText(url).then(() => {
                      setActionToast("Lien copié dans le presse-papiers !");
                      if (actionToastTimerRef.current !== null) {
                        window.clearTimeout(actionToastTimerRef.current);
                      }
                      actionToastTimerRef.current = window.setTimeout(
                        () => setActionToast(""),
                        2200
                      );
                    });
                  }
                }}
              >
                <ShareIcon />
              </button>

              <button
                type="button"
                className={`${styles.iconActionBtn} ${styles.printActionBtn}`}
                aria-label="Imprimer la recette"
                title="Imprimer"
                onClick={() => window.print()}
              >
                <PrintIcon />
              </button>

              <button
                type="button"
                className={`${styles.likesBtn} ${isFav ? styles.likesBtnActive : ""}`}
                aria-label={isFav ? "Retirer des favoris" : "Ajouter aux favoris"}
                disabled={!isOnline}
                onClick={() => void toggleFavorite(recipe.id).catch(() => {})}
              >
                <FavoriteHeart filled={isFav} />
                <span>{formatLikes(recipe.likes)}</span>
              </button>
            </div>
          </div>

          {actionToast ? (
            <div className={styles.actionToast} role="status" aria-live="polite">
              {actionToast}
            </div>
          ) : null}

          <div className={styles.statsBand}>
            <div className={styles.statItem}>
              <KnifeIcon />
              <strong>{formatDuration(recipe.preparationTime)}</strong>
              <span>Préparation</span>
            </div>
            <div className={styles.statItem}>
              <PotIcon />
              <strong>{formatDuration(recipe.cookingTime)}</strong>
              <span>Cuisson</span>
            </div>
            <div className={styles.statItem}>
              <FlameIcon />
              <strong>{recipe.calories != null ? `${recipe.calories} kcal` : "—"}</strong>
              <span>Par portion</span>
            </div>
          </div>

          <div className={styles.sectionHeader}>
            <h2>Ingrédients</h2>
            <div className={styles.servingsCtrl}>
              <button
                type="button"
                aria-label="Moins de portions"
                disabled={covers <= 1}
                onClick={() => setCovers((c) => Math.max(1, c - 1))}
              >
                −
              </button>
              <span>{covers} pers.</span>
              <button
                type="button"
                aria-label="Plus de portions"
                disabled={covers >= 20}
                onClick={() => setCovers((c) => Math.min(20, c + 1))}
              >
                +
              </button>
            </div>
          </div>

          <ul className={styles.ingredientsGrid}>
            {(recipe.constituents || []).map((c, idx) => {
              const inStock = Boolean(findMatchingStockItem(stockItems, c));
              return (
                <li key={`${c.id || c.name}-${idx}`} className={styles.ingredientTile}>
                  <div className={styles.ingredientThumbWrap}>
                    <SmartImage
                      src={c.imageUrl}
                      fallbackSrc={c.remoteImageUrl}
                      alt=""
                      className={styles.ingredientThumb}
                    />
                    {c.isOptional ? <span className={styles.optPill}>Facultatif</span> : null}
                    {inStock ? <span className={styles.inStockPill}>En stock</span> : null}
                  </div>
                  <div className={styles.ingredientQty}>{formatIngredientQty(c, covers)}</div>
                  <div className={styles.ingredientName}>{c.name}</div>
                </li>
              );
            })}
          </ul>

          {(recipe.additionalConstituents?.length ?? 0) > 0 ? (
            <div className={styles.pantryBox}>
              <div className={styles.pantryTitle}>Assurez-vous d&apos;avoir…</div>
              <p className={styles.pantryList}>
                {recipe.additionalConstituents!.map((ac, idx) => {
                  const qty = formatIngredientQty(ac, covers);
                  return (
                    <span key={`${ac.id || ac.name}-${idx}`}>
                      {idx > 0 ? ", " : ""}
                      <span className={styles.pantryName}>{ac.name}</span>
                      {qty ? <span className={styles.pantryQty}> ({qty})</span> : null}
                    </span>
                  );
                })}{" "}
                <button
                  type="button"
                  className={styles.pantryInfoBtn}
                  aria-label="Informations sur les ingrédients d'assaisonnement"
                  onClick={() => setPantryInfoOpen(true)}
                >
                  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                    <circle cx="10" cy="10" r="10" fill="#0b5d2a" />
                    <circle cx="10" cy="6" r="1.25" fill="#ffffff" />
                    <rect x="9" y="8.8" width="2" height="5.8" rx="1" fill="#ffffff" />
                  </svg>
                </button>
              </p>
            </div>
          ) : null}

          {utensilsText ? (
            <div className={styles.utensilsSection}>
              <div className={styles.sectionHeader}>
                <h2>Ustensiles</h2>
              </div>
              <p className={styles.utensilsText}>{utensilsText}</p>
            </div>
          ) : null}

          {recipe.tip?.description ? (
            <div className={styles.tipCard}>
              <div className={styles.tipHeader}>
                {recipe.tip.authorImageUrl ? (
                  <SmartImage
                    src={recipe.tip.authorImageUrl}
                    alt=""
                    className={styles.tipAvatar}
                  />
                ) : null}
                <div>
                  <div className={styles.tipTitle}>
                    {recipe.tip.title || "Astuce du créateur"}
                  </div>
                  {recipe.tip.authorName ? (
                    <div className={styles.tipAuthor}>
                      {recipe.tip.authorName}
                      {recipe.tip.authorRole ? ` · ${recipe.tip.authorRole}` : ""}
                    </div>
                  ) : null}
                </div>
              </div>
              <p className={styles.tipBody}>{recipe.tip.description}</p>
            </div>
          ) : null}

          <div className={styles.sectionHeader}>
            <h2>Recette</h2>
          </div>

          <ol className={styles.stepsList}>
            {(recipe.directions || []).map((step, idx) => {
              const thumbs = (step.involvedIngredients || [])
                .filter((ing) => Boolean(ing.imageUrl || ing.remoteImageUrl))
                .slice(0, 2);

              return (
                <li key={idx} className={styles.stepItem}>
                  <div className={styles.stepThumbs}>
                    {thumbs.map((ing, tIdx) => (
                      <SmartImage
                        key={`${ing.id || ing.name}-${tIdx}`}
                        src={ing.imageUrl}
                        fallbackSrc={ing.remoteImageUrl}
                        alt=""
                        className={styles.stepThumb}
                      />
                    ))}
                  </div>
                  <div>
                    <div className={styles.stepLabel}>Étape {idx + 1}</div>
                    <p className={styles.stepText}>{step.label}</p>
                  </div>
                </li>
              );
            })}
          </ol>

          <BottomSheet
            open={pantryInfoOpen}
            onClose={() => setPantryInfoOpen(false)}
            title="Assaisonnement"
            footer={
              <button
                type="button"
                className={styles.modalOkBtn}
                onClick={() => setPantryInfoOpen(false)}
              >
                Compris
              </button>
            }
          >
            <p className={styles.modalLead}>
              Vous avez déjà sûrement ces ingrédients dans vos placards (eau, sel, poivre…).
            </p>
            <p className={styles.modalBody}>
              Ces produits ne sont pas ajoutés à votre panier. Ajoutez-les manuellement s&apos;il
              vous en manque.
            </p>
          </BottomSheet>

          <div className={styles.stockActionRow}>
            <button
              type="button"
              className={styles.deductBtn}
              disabled={
                !isOnline ||
                deducting ||
                !(recipe.constituents || []).some((c) =>
                  Boolean(findMatchingStockItem(stockItems, c))
                )
              }
              onClick={() => {
                const snapshot = stockItems.map((item) => ({ ...item }));
                setDeducting(true);
                void deductRecipeFromStock(recipe.constituents || [], covers)
                  .then((res) => {
                    const count = res.deductedNames.length;
                    setDeductionMsg(
                      count > 0
                        ? `${count} ingrédient${count > 1 ? "s" : ""} déduit${
                            count > 1 ? "s" : ""
                          } du stock.`
                        : "Aucun ingrédient correspondant en stock."
                    );
                    if (count > 0) {
                      trackUserActivity(client, {
                        userId: user?.id ?? null,
                        householdId: activeHousehold.id,
                        eventType: "recipe_cooked",
                        targetId: recipe.id,
                        isOnline,
                      });
                      setDeductionSnapshot(snapshot);
                      if (deductionTimerRef.current !== null) {
                        window.clearTimeout(deductionTimerRef.current);
                      }
                      deductionTimerRef.current = window.setTimeout(() => {
                        setDeductionSnapshot(null);
                      }, 6000);
                    } else {
                      setDeductionSnapshot(null);
                    }
                  })
                  .finally(() => {
                    setDeducting(false);
                  });
              }}
            >
              {deducting
                ? "Déduction…"
                : `J'ai cuisiné · Déduire du stock (${covers} pers.)`}
            </button>
            {deductionMsg ? (
              <div className={styles.deductionRow} role="status" aria-live="polite">
                <span className={styles.deductionMsg}>{deductionMsg}</span>
                {deductionSnapshot ? (
                  <button
                    type="button"
                    className={styles.undoBtn}
                    disabled={!isOnline}
                    onClick={() => {
                      const snap = deductionSnapshot;
                      setDeductionSnapshot(null);
                      if (deductionTimerRef.current !== null) {
                        window.clearTimeout(deductionTimerRef.current);
                        deductionTimerRef.current = null;
                      }
                      void restoreStockItems(snap).then(() => {
                        setDeductionMsg("Stock restauré.");
                      });
                    }}
                  >
                    Annuler
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className={styles.notesCard}>
            <h3>Notes perso</h3>
            <p className={styles.notesSub}>Votre grain de sel dans la recette !</p>
            <hr className={styles.notesDivider} />
            <div className={styles.noteBox}>
              <textarea
                className={styles.noteInput}
                rows={2}
                placeholder={
                  isOnline
                    ? "Touchez pour ajouter une note privée"
                    : "Disponible en ligne uniquement"
                }
                value={note}
                disabled={!isOnline}
                onChange={(e) => handleNoteChange(e.target.value)}
                onBlur={flushNoteSave}
              />
              <span aria-hidden="true">✎</span>
            </div>
          </div>

          <label
            className={styles.wakeRow}
            title={
              wakeLockSupported
                ? "Empêcher l'écran de s'éteindre pendant la préparation"
                : "Wake Lock non supporté par ce navigateur"
            }
          >
            <span>Désactiver la veille</span>
            <span className={styles.switch}>
              <input
                type="checkbox"
                checked={wakeEnabled}
                disabled={!wakeLockSupported}
                onChange={(e) => void setWakeLockEnabled(e.target.checked)}
              />
              <span className={styles.slider} />
            </span>
          </label>
          {wakeError || !wakeLockSupported ? (
            <p className={styles.wakeHint} role="status">
              {wakeError ?? "Non disponible sur ce navigateur."}
            </p>
          ) : null}

          {(recipe.nutritionalFacts || []).length > 0 ? (
            <details className={`${styles.accordion} ${styles.accordionCream}`}>
              <summary>
                <div>
                  Valeurs nutritionnelles
                  <span className={styles.accordionSub}>
                    Valeurs estimées moyennes pour une portion
                  </span>
                </div>
                <span className={styles.accordionRight}>▾</span>
              </summary>
              <div className={styles.accordionBody}>
                <table className={styles.nutriTable}>
                  <tbody>
                    {recipe.nutritionalFacts.map((n, idx) => (
                      <tr key={`${n.label}-${idx}`}>
                        <td>{n.label}</td>
                        <td>
                          {n.amount} {n.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className={styles.disclaimer}>
                  Les valeurs sont basées sur une estimation moyenne pour une portion, à titre
                  informatif.
                </p>
              </div>
            </details>
          ) : null}

          {recipe.priceLevel > 0 || recipe.priceLabel || (recipe.scores || []).length > 0 ? (
            <details className={styles.accordion}>
              <summary>
                <div>
                  Infos prix &amp; scores
                  <span className={styles.accordionSub}>
                    Détails budget, Nutri-Score et Green-Score
                  </span>
                </div>
                <span className={styles.accordionRight}>▾</span>
              </summary>
              <div className={styles.accordionBody}>
                {recipe.priceLevel > 0 || recipe.priceLabel ? (
                  <>
                    <div className={styles.priceTierList}>
                      {[
                        { level: 1, symbol: "€", text: "Nos recettes à -2 € par portion" },
                        { level: 2, symbol: "€€", text: "Nos recettes entre 2 € et 4 € par portion" },
                        { level: 3, symbol: "€€€", text: "Nos recettes à +4 € par portion" },
                      ].map((tier) => (
                        <div
                          key={tier.level}
                          className={`${styles.priceTierRow} ${
                            recipe.priceLevel === tier.level ? styles.priceTierActive : ""
                          }`}
                        >
                          <span className={styles.priceTierSymbol}>{tier.symbol}</span>
                          <span>{tier.text}</span>
                        </div>
                      ))}
                    </div>
                    <p className={styles.priceDisclaimer}>
                      Le prix proposé est indicatif et dépend de votre enseigne, de la disponibilité
                      des produits et de la marque choisie.
                    </p>
                  </>
                ) : null}

                {(recipe.scores || []).length > 0 ? (
                  <div>
                    {recipe.scores.map((s) => (
                      <div key={s.id}>
                        <p>
                          <strong>{s.label}</strong>
                        </p>
                        {s.description ? <p>{s.description}</p> : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}

          <div className={styles.checkerSep} />

          <h2 className={styles.reviewsTitle}>Avis</h2>
          <div className={styles.reviewsSummary}>
            <div>
              <div className={styles.reviewsScore}>{formatRating(recipe.rating)} / 5</div>
              <StarsRow rating={recipe.rating} />
            </div>
            <div className={styles.votes}>
              {recipe.votesCount ? `${recipe.votesCount} notes` : ""}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
