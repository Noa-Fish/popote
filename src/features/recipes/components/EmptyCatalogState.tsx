import styles from "./EmptyCatalogState.module.css";

interface EmptyCatalogStateProps {
  onOpenImport: () => void;
}

export function EmptyCatalogState({ onOpenImport }: EmptyCatalogStateProps) {
  return (
    <section className={styles.emptyWrap} aria-label="Catalogue vide">
      <img
        src="/brand/popote-icon-512.png"
        alt="Popote"
        className={styles.icon}
        width={84}
        height={84}
      />
      <h1 className={styles.title}>Votre livre de recettes Popote est vide</h1>
      <p className={styles.desc}>
        Aucune recette publique n&apos;est embarquée par défaut. Importez le pack de recettes
        de votre foyer (<code>.json</code>) pour le consulter instantanément hors ligne.
      </p>
      <button type="button" className={styles.ctaBtn} onClick={onOpenImport}>
        Importer un catalogue (.json)
      </button>
      <p className={styles.note}>
        Vos recettes restent enregistrées localement sur cet appareil (IndexedDB).
      </p>
    </section>
  );
}
