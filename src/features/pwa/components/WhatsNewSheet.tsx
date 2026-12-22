import { useState } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { RELEASES, UPCOMING_ITEMS } from "../../../data/whatsNew";
import type { WhatsNewTone } from "../../../domain/models/whatsNew";
import { usePwa } from "../PwaContext";
import styles from "./WhatsNewSheet.module.css";

type WhatsNewTab = "releases" | "upcoming";

const TONE_CLASS: Record<WhatsNewTone, string> = {
  coral: styles.toneCoral,
  espresso: styles.toneEspresso,
  success: styles.toneSuccess,
  warning: styles.toneWarning,
};

export function WhatsNewSheet() {
  const { whatsNewOpen, whatsNewAutoOpened, closeWhatsNew } = usePwa();
  const [activeTab, setActiveTab] = useState<WhatsNewTab>("releases");

  const handleClose = () => {
    setActiveTab("releases");
    closeWhatsNew();
  };

  return (
    <BottomSheet
      open={whatsNewOpen}
      onClose={handleClose}
      title={whatsNewAutoOpened ? "Quoi de neuf sur Popote ?" : "Nouveautés & À venir"}
      subtitle="Les grandes étapes et la suite du projet"
      footer={
        whatsNewAutoOpened ? (
          <button type="button" className={styles.primaryBtn} onClick={handleClose}>
            Compris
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
          onClick={() => setActiveTab("releases")}
        >
          Nouveautés
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "upcoming"}
          className={`${styles.tabBtn} ${activeTab === "upcoming" ? styles.tabActive : ""}`}
          onClick={() => setActiveTab("upcoming")}
        >
          À venir
        </button>
      </div>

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
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={styles.list} role="tabpanel">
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
              </div>
            </article>
          ))}
        </div>
      )}
    </BottomSheet>
  );
}
