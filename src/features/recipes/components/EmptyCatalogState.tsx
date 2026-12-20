import styles from "./EmptyCatalogState.module.css";

export function EmptyCatalogState() {
  return (
    <section className={styles.emptyWrap} aria-label="Catalogue vide">
      <img
        src="/brand/popote-icon-512.png"
        alt="Popote"
        className={styles.icon}
        width={84}
        height={84}
      />
      <h1 className={styles.title}>Aucune recette disponible</h1>
      <p className={styles.desc}>
        Les recettes de votre foyer se synchronisent automatiquement dès que la connexion est
        active.
      </p>
      <p className={styles.note}>
        Une fois chargées, elles restent consultables hors ligne sur cet appareil.
      </p>
    </section>
  );
}
