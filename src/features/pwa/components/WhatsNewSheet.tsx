import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { PlusIcon, TrashIcon } from "../../../components/ui/Icons";
import { RELEASES, UPCOMING_ITEMS } from "../../../data/whatsNew";
import type {
  AppFeedbackItem,
  FeedbackKind,
  FeedbackStatus,
  RoadmapEmoji,
  RoadmapReaction,
  WhatsNewTone,
} from "../../../domain/models/whatsNew";
import {
  FEEDBACK_MAX_LENGTH,
  feedbackReactionItemId,
  formatFeedbackDate,
  summarizeReactions,
  toggleReactionOptimistic,
  validateFeedbackMessage,
} from "../../../domain/services/roadmapService";
import {
  addRoadmapReaction,
  createAppFeedback,
  deleteAppFeedback,
  listAppFeedback,
  listRoadmapReactions,
  removeRoadmapReaction,
} from "../../../storage/adapters/supabase/roadmapCloudService";
import { usePwa } from "../PwaContext";
import styles from "./WhatsNewSheet.module.css";

type WhatsNewTab = "releases" | "upcoming";

interface WhatsNewSheetProps {
  client?: SupabaseClient | null;
  userId?: string | null;
  isOnline?: boolean;
}

const TONE_CLASS: Record<WhatsNewTone, string> = {
  coral: styles.toneCoral,
  espresso: styles.toneEspresso,
  success: styles.toneSuccess,
  warning: styles.toneWarning,
};

const FEEDBACK_STATUS_LABEL: Partial<Record<FeedbackStatus, string>> = {
  planned: "Prévu",
  done: "Fait",
};

function readCachedFirstName(userId: string): string {
  try {
    if (typeof localStorage === "undefined") return "";
    const raw = localStorage.getItem(`popote_user_profile_${userId}`);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as { firstName?: unknown };
    return typeof parsed.firstName === "string" ? parsed.firstName.trim() : "";
  } catch {
    return "";
  }
}

export function WhatsNewSheet({
  client = null,
  userId = null,
  isOnline = true,
}: WhatsNewSheetProps) {
  const { whatsNewOpen, closeWhatsNew } = usePwa();
  const [activeTab, setActiveTab] = useState<WhatsNewTab>("releases");

  const [reactions, setReactions] = useState<RoadmapReaction[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<AppFeedbackItem[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formInfo, setFormInfo] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canInteract = Boolean(client && userId && isOnline);

  useEffect(() => {
    if (!whatsNewOpen || !client || !userId || !isOnline) return;
    let cancelled = false;
    setLoadingCommunity(true);
    setCommunityError(null);

    void Promise.all([listRoadmapReactions(client), listAppFeedback(client)])
      .then(([loadedReactions, loadedFeedback]) => {
        if (cancelled) return;
        setReactions(loadedReactions);
        setFeedbackItems(loadedFeedback);
      })
      .catch((err) => {
        if (cancelled) return;
        setCommunityError(
          err instanceof Error ? err.message : "Impossible de charger les votes."
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingCommunity(false);
      });

    return () => {
      cancelled = true;
    };
  }, [whatsNewOpen, client, userId, isOnline]);

  const handleSwitchTab = (tab: WhatsNewTab) => {
    setActiveTab(tab);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  };

  const handleOpenProposeForm = () => {
    setActiveTab("upcoming");
    setFormOpen(true);
    setFormError(null);
    setFormInfo(null);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      });
    }
  };

  const handleClose = () => {
    setActiveTab("releases");
    setFormOpen(false);
    setFormError(null);
    setFormInfo(null);
    closeWhatsNew();
  };

  const handleToggleReaction = useCallback(
    async (itemId: string, emoji: RoadmapEmoji) => {
      if (!client || !userId || !isOnline) return;
      setCommunityError(null);

      let prevSnapshot: RoadmapReaction[] = [];
      let added = false;
      setReactions((prev) => {
        prevSnapshot = prev;
        const result = toggleReactionOptimistic(prev, itemId, emoji, userId);
        added = result.added;
        return result.next;
      });

      try {
        if (added) {
          await addRoadmapReaction(client, userId, itemId, emoji);
        } else {
          await removeRoadmapReaction(client, userId, itemId, emoji);
        }
      } catch (err) {
        setReactions(prevSnapshot);
        setCommunityError(
          err instanceof Error ? err.message : "Impossible d'enregistrer votre réaction."
        );
      }
    },
    [client, userId, isOnline]
  );

  const handleSubmitFeedback = async (event: FormEvent) => {
    event.preventDefault();
    if (!client || !userId || !isOnline) return;

    const validation = validateFeedbackMessage(message);
    if (!validation.ok) {
      setFormError(validation.error);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFormInfo(null);
    try {
      const authorName = readCachedFirstName(userId);
      const created = await createAppFeedback(
        client,
        userId,
        authorName,
        kind,
        validation.value
      );
      setFeedbackItems((prev) => [created, ...prev]);
      setMessage("");
      setFormOpen(false);
      setFormInfo("Merci, votre proposition est publiée.");
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Impossible d'envoyer votre proposition."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFeedback = useCallback(
    async (feedbackId: string) => {
      if (!client || !userId || !isOnline) return;
      setCommunityError(null);

      let prevFeedback: AppFeedbackItem[] = [];
      setFeedbackItems((prev) => {
        prevFeedback = prev;
        return prev.filter((item) => item.id !== feedbackId);
      });

      try {
        await deleteAppFeedback(client, feedbackId);
      } catch (err) {
        setFeedbackItems(prevFeedback);
        setCommunityError(
          err instanceof Error ? err.message : "Impossible de supprimer cette proposition."
        );
      }
    },
    [client, userId, isOnline]
  );

  const renderReactionBar = (itemId: string) => {
    const summary = summarizeReactions(reactions, itemId, userId);
    return (
      <div className={styles.reactionRow} role="group" aria-label="Réactions">
        {summary.map((entry) => (
          <button
            key={entry.key}
            type="button"
            className={`${styles.reactionPill} ${entry.reactedByMe ? styles.reactionActive : ""}`}
            aria-pressed={entry.reactedByMe}
            aria-label={`${entry.label}${entry.count > 0 ? ` (${entry.count})` : ""}`}
            disabled={!canInteract}
            onClick={() => void handleToggleReaction(itemId, entry.key)}
          >
            <span aria-hidden="true">{entry.symbol}</span>
            {entry.count > 0 ? <span className={styles.reactionCount}>{entry.count}</span> : null}
          </button>
        ))}
      </div>
    );
  };

  return (
    <BottomSheet
      open={whatsNewOpen}
      onClose={handleClose}
      title="Nouveautés & À venir"
      subtitle="Les grandes étapes et la suite du projet"
      footer={
        !formOpen ? (
          <button
            type="button"
            className={styles.footerProposeBtn}
            disabled={!canInteract}
            onClick={handleOpenProposeForm}
          >
            <PlusIcon className={styles.proposeIcon} />
            <span>Proposer une idée ou un bug</span>
          </button>
        ) : undefined
      }
    >
      <div className={styles.tabSwitch} role="tablist" aria-label="Nouveautés et suite prévue">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "releases"}
          className={`${styles.tabBtn} ${activeTab === "releases" ? styles.tabActive : ""}`}
          onClick={() => handleSwitchTab("releases")}
        >
          Nouveautés
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "upcoming"}
          className={`${styles.tabBtn} ${activeTab === "upcoming" ? styles.tabActive : ""}`}
          onClick={() => handleSwitchTab("upcoming")}
        >
          À venir
        </button>
      </div>

      {/* Fixed height so both tabs keep the exact same sheet footprint and scroll internally. */}
      <div ref={scrollRef} className={styles.tabScroll}>
        {communityError ? (
          <p className={styles.errorMsg} role="alert">
            {communityError}
          </p>
        ) : null}

        {activeTab === "releases" ? (
          <div className={styles.list} role="tabpanel">
            {RELEASES.map((release) => {
              const isNewest = Boolean(release.badge);
              return (
                <article
                  key={release.id}
                  className={`${styles.mediaCard} ${isNewest ? styles.mediaCardFeatured : ""}`}
                >
                  <span
                    className={`${styles.iconTile} ${TONE_CLASS[release.tone]}`}
                    aria-hidden="true"
                  >
                    {release.icon}
                  </span>
                  <div className={styles.cardBody}>
                    <div className={styles.metaRow}>
                      <span className={styles.metaDate}>{release.date}</span>
                      {release.badge ? (
                        <span className={styles.badgeNew}>{release.badge}</span>
                      ) : null}
                    </div>
                    <h3 className={styles.cardTitle}>{release.title}</h3>
                    <p className={styles.cardDesc}>{release.summary}</p>
                    {renderReactionBar(release.id)}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className={styles.upcomingWrap} role="tabpanel">
            {formInfo ? (
              <p className={styles.infoMsg} role="status" aria-live="polite">
                {formInfo}
              </p>
            ) : null}

            {formOpen ? (
              <form
                className={styles.feedbackForm}
                onSubmit={(e) => void handleSubmitFeedback(e)}
                noValidate
              >
                <div className={styles.kindSwitch} role="radiogroup" aria-label="Type de proposition">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={kind === "idea"}
                    className={`${styles.kindPill} ${kind === "idea" ? styles.kindActive : ""}`}
                    onClick={() => setKind("idea")}
                  >
                    💡 Idée
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={kind === "bug"}
                    className={`${styles.kindPill} ${kind === "bug" ? styles.kindActive : ""}`}
                    onClick={() => setKind("bug")}
                  >
                    🐛 Bug
                  </button>
                </div>

                <textarea
                  className={styles.textarea}
                  rows={3}
                  maxLength={FEEDBACK_MAX_LENGTH}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    kind === "idea"
                      ? "Ex. Pouvoir filtrer par temps de préparation…"
                      : "Ex. Décrivez brièvement le bug rencontré…"
                  }
                  aria-label="Votre proposition"
                  disabled={submitting}
                />

                {formError ? (
                  <p className={styles.errorMsg} role="alert">
                    {formError}
                  </p>
                ) : null}

                <div className={styles.formFooter}>
                  <span className={styles.charCount}>
                    {message.length}/{FEEDBACK_MAX_LENGTH}
                  </span>
                  <div className={styles.formActions}>
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      disabled={submitting}
                      onClick={() => {
                        setFormOpen(false);
                        setFormError(null);
                      }}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className={styles.submitBtn}
                      disabled={submitting || !canInteract}
                    >
                      {submitting ? "Envoi…" : "Envoyer"}
                    </button>
                  </div>
                </div>
              </form>
            ) : null}

            <div className={styles.list}>
              {UPCOMING_ITEMS.map((item) => (
                <article key={item.id} className={styles.mediaCard}>
                  <span
                    className={`${styles.iconTile} ${TONE_CLASS[item.tone]}`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <div className={styles.cardBody}>
                    <div className={styles.metaRow}>
                      <span className={`${styles.badgeStage} ${TONE_CLASS[item.tone]}`}>
                        {item.stage}
                      </span>
                    </div>
                    <h3 className={styles.cardTitle}>{item.title}</h3>
                    <p className={styles.cardDesc}>{item.description}</p>
                    {renderReactionBar(item.id)}
                  </div>
                </article>
              ))}
            </div>

            <section className={styles.communitySection} aria-labelledby="feedback-section-title">
              <div className={styles.sectionHead}>
                <h3 id="feedback-section-title" className={styles.sectionTitle}>
                  Vos idées &amp; bugs
                </h3>
              </div>

              {!isOnline && feedbackItems.length === 0 ? (
                <p className={styles.mutedNote}>
                  Reconnectez-vous pour voir les propositions et voter.
                </p>
              ) : loadingCommunity && feedbackItems.length === 0 ? (
                <p className={styles.mutedNote}>Chargement des propositions…</p>
              ) : feedbackItems.length === 0 && canInteract ? (
                <p className={styles.mutedNote}>
                  Aucune proposition pour le moment — soyez le premier !
                </p>
              ) : feedbackItems.length > 0 ? (
                <div className={styles.list}>
                  {feedbackItems.map((item) => {
                    const statusLabel = FEEDBACK_STATUS_LABEL[item.status];
                    const isMine = Boolean(userId && item.userId === userId);
                    const authorLabel = item.authorName || "Membre";
                    const dateLabel = formatFeedbackDate(item.createdAt);
                    return (
                      <article key={item.id} className={styles.mediaCard}>
                        <span
                          className={`${styles.iconTile} ${
                            item.kind === "idea" ? styles.toneWarning : styles.toneCoral
                          }`}
                          aria-hidden="true"
                        >
                          {item.kind === "idea" ? "💡" : "🐛"}
                        </span>
                        <div className={styles.cardBody}>
                          <div className={styles.metaRow}>
                            <div className={styles.metaGroup}>
                              <span
                                className={`${styles.badgeStage} ${
                                  item.kind === "idea" ? styles.toneWarning : styles.toneCoral
                                }`}
                              >
                                {item.kind === "idea" ? "Idée" : "Bug"}
                              </span>
                              {statusLabel ? (
                                <span className={`${styles.badgeStage} ${styles.toneSuccess}`}>
                                  {statusLabel}
                                </span>
                              ) : null}
                              <span className={styles.metaDate}>
                                {dateLabel ? `${authorLabel} · ${dateLabel}` : authorLabel}
                              </span>
                            </div>
                            {isMine ? (
                              <button
                                type="button"
                                className={styles.deleteBtn}
                                disabled={!canInteract}
                                aria-label="Supprimer ma proposition"
                                onClick={() => void handleDeleteFeedback(item.id)}
                              >
                                <TrashIcon className={styles.deleteIcon} />
                              </button>
                            ) : null}
                          </div>
                          <p className={styles.feedbackText}>{item.message}</p>
                          {renderReactionBar(feedbackReactionItemId(item.id))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : null}
            </section>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
