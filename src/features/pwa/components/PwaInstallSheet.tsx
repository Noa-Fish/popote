import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  ChevronDownIcon,
  MenuBarsIcon,
  PlusSquareIcon,
  ShareIcon,
  SmartphoneIcon,
} from "../../../components/ui/Icons";
import { usePwa } from "../PwaContext";
import styles from "./PwaInstallSheet.module.css";

export function PwaInstallSheet() {
  const {
    installSheetOpen,
    closeInstallSheet,
    platform,
    canNativePrompt,
    triggerNativeInstall,
  } = usePwa();

  const footer = canNativePrompt ? (
    <button
      type="button"
      className={styles.primaryBtn}
      onClick={() => void triggerNativeInstall()}
    >
      <SmartphoneIcon className={styles.btnIcon} />
      <span>Installer Popote</span>
    </button>
  ) : (
    <button type="button" className={styles.primaryBtn} onClick={closeInstallSheet}>
      J&apos;ai compris
    </button>
  );

  return (
    <BottomSheet
      open={installSheetOpen}
      onClose={closeInstallSheet}
      title="Installer Popote"
      subtitle="Accès direct en plein écran, même hors ligne"
      footer={footer}
    >
      {canNativePrompt ? (
        <div className={styles.nativeBox}>
          <span className={styles.nativeIconWrap}>
            <SmartphoneIcon className={styles.nativeIcon} />
          </span>
          <p className={styles.nativeTitle}>Installation en 1 clic</p>
          <p className={styles.nativeText}>
            Ajoutez Popote à votre écran d&apos;accueil pour l&apos;ouvrir en plein écran comme une
            application classique.
          </p>
        </div>
      ) : platform === "ios" ? (
        <>
          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                1
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Ouvrez le menu en bas de Safari</p>
                <p className={styles.stepDesc}>
                  Appuyez sur{" "}
                  <span className={styles.inlineGlyph} aria-label="menu">
                    <MenuBarsIcon className={styles.glyphIcon} />
                  </span>{" "}
                  dans la barre d&apos;adresse puis sur <strong>Partager</strong>{" "}
                  <span className={styles.inlineGlyph} aria-label="Partager">
                    <ShareIcon className={styles.glyphIcon} />
                  </span>{" "}
                  <span className={styles.stepMuted}>
                    (ou directement sur Partager sur un iPhone plus ancien).
                  </span>
                </p>
              </div>
            </li>

            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                2
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Appuyez sur « En voir plus »</p>
                <p className={styles.stepDesc}>
                  L&apos;icône{" "}
                  <span className={styles.inlineGlyph} aria-label="flèche vers le bas">
                    <ChevronDownIcon className={styles.glyphIcon} />
                  </span>{" "}
                  en bas à droite de la fenêtre de partage.
                </p>
              </div>
            </li>

            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                3
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Choisissez « Sur l&apos;écran d&apos;accueil »</p>
                <p className={styles.stepDesc}>
                  Repérez l&apos;icône{" "}
                  <span className={styles.inlineGlyph} aria-label="plus">
                    <PlusSquareIcon className={styles.glyphIcon} />
                  </span>{" "}
                  puis confirmez avec <strong>Ajouter</strong>.
                </p>
              </div>
            </li>
          </ol>

          <p className={styles.tip}>
            Si l&apos;option n&apos;apparaît pas, ouvrez d&apos;abord ce lien directement dans
            Safari.
          </p>
        </>
      ) : (
        <div className={styles.nativeBox}>
          <span className={styles.nativeIconWrap}>
            <SmartphoneIcon className={styles.nativeIcon} />
          </span>
          <p className={styles.nativeTitle}>Installer depuis votre navigateur</p>
          <p className={styles.nativeText}>
            Cliquez sur l&apos;icône d&apos;installation dans la barre d&apos;adresse (ou ouvrez le
            menu du navigateur puis choisissez « Installer l&apos;application »).
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
