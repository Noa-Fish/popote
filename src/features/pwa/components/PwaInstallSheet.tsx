import { BottomSheet } from "../../../components/ui/BottomSheet";
import {
  ChevronDownIcon,
  DownloadIcon,
  MenuBarsIcon,
  MonitorIcon,
  MoreVerticalIcon,
  PlusSquareIcon,
  ShareIcon,
  SmartphoneIcon,
  TabletIcon,
} from "../../../components/ui/Icons";
import { usePwa } from "../PwaContext";
import styles from "./PwaInstallSheet.module.css";

export function PwaInstallSheet() {
  const {
    installSheetOpen,
    closeInstallSheet,
    platform,
    deviceKind,
    canNativePrompt,
    triggerNativeInstall,
  } = usePwa();

  const DeviceIcon =
    deviceKind === "desktop"
      ? MonitorIcon
      : deviceKind === "tablet"
        ? TabletIcon
        : SmartphoneIcon;

  const footer = canNativePrompt ? (
    <button
      type="button"
      className={styles.primaryBtn}
      onClick={() => void triggerNativeInstall()}
    >
      <DeviceIcon className={styles.btnIcon} />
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
            <DeviceIcon className={styles.nativeIcon} />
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
        <>
          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                1
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Ouvrez l&apos;option d&apos;installation dans Chrome</p>
                <p className={styles.stepDesc}>
                  Cliquez sur l&apos;icône d&apos;installation{" "}
                  <span className={styles.inlineGlyph} aria-label="installer">
                    <DownloadIcon className={styles.glyphIcon} />
                  </span>{" "}
                  à droite de la barre d&apos;adresse, ou sur le menu{" "}
                  <span className={styles.inlineGlyph} aria-label="menu Chrome">
                    <MoreVerticalIcon className={styles.glyphIcon} />
                  </span>{" "}
                  en haut à droite.
                </p>
              </div>
            </li>

            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                2
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Choisissez « Installer Popote »</p>
                <p className={styles.stepDesc}>
                  Depuis le menu{" "}
                  <span className={styles.inlineGlyph} aria-label="menu Chrome">
                    <MoreVerticalIcon className={styles.glyphIcon} />
                  </span>{" "}
                  : <strong>Caster, enregistrer et partager</strong> →{" "}
                  <strong>Installer la page en tant qu&apos;application…</strong>
                </p>
              </div>
            </li>

            <li className={styles.step}>
              <span className={styles.stepNum} aria-hidden="true">
                3
              </span>
              <div className={styles.stepBody}>
                <p className={styles.stepTitle}>Confirmez avec « Installer »</p>
                <p className={styles.stepDesc}>
                  Popote s&apos;ouvre dans sa propre fenêtre et s&apos;ajoute à vos applications.
                </p>
              </div>
            </li>
          </ol>

          <p className={styles.tip}>
            Sur Edge ou Brave, l&apos;icône d&apos;installation se trouve également à droite de la
            barre d&apos;adresse.
          </p>
        </>
      )}
    </BottomSheet>
  );
}
