import { useState } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { RELEASES, UPCOMING_ITEMS } from "../../../data/whatsNew";
import { usePwa } from "../PwaContext";
import styles from "./WhatsNewSheet.module.css";

type WhatsNewTab = "releases" | "upcoming";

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
      subtitle="Dernières améliorations et suite prévue"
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
          {RELEASES.map((release) => (
            <article key={release.id} className={styles.itemCard}>
              <div className={styles.itemHead}>
                <span className={styles.itemDate}>{release.date}</span>
                {release.badge ? <span className={styles.badge}>{release.badge}</span> : null}
              </div>
              <h3 className={styles.itemTitle}>{release.title}</h3>
              <ul className={styles.bulletList}>
                {release.items.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.list} role="tabpanel">
          {UPCOMING_ITEMS.map((item) => (
            <article key={item.id} className={styles.itemCard}>
              <h3 className={styles.itemTitle}>{item.title}</h3>
              <p className={styles.itemDesc}>{item.description}</p>
            </article>
          ))}
        </div>
      )}
    </BottomSheet>
  );
}
