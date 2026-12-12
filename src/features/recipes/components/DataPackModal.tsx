import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { parsePopoteDataPack } from "../../../domain/models/dataPack";
import { useHousehold } from "../../household/HouseholdContext";
import styles from "./DataPackModal.module.css";

interface DataPackModalProps {
  open: boolean;
  onClose: () => void;
}

export function DataPackModal({ open, onClose }: DataPackModalProps) {
  const { activeHousehold, recipes, ingredients, importPack, exportPack, clearCatalog } =
    useHousehold();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const handleFile = async (file: File) => {
    try {
      setImporting(true);
      setFeedback(null);
      setConfirmClear(false);
      const text = await file.text();
      const parsedJson: unknown = JSON.parse(text);
      const pack = parsePopoteDataPack(parsedJson);
      const counts = await importPack(pack);
      setFeedback({
        type: "success",
        message: `${counts.recipes} recette${counts.recipes > 1 ? "s" : ""} et ${counts.ingredients} ingrédient${counts.ingredients > 1 ? "s" : ""} importés hors ligne.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Impossible d'importer ce fichier JSON.",
      });
    } finally {
      setImporting(false);
    }
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = "";
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleExport = () => {
    const pack = exportPack();
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `popote-catalogue-${activeHousehold.slug}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    await clearCatalog();
    setConfirmClear(false);
    setFeedback({
      type: "success",
      message: "Catalogue local vidé.",
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setConfirmClear(false);
        setFeedback(null);
        onClose();
      }}
      title="Catalogue du foyer"
      footer={
        <>
          <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
            Stockage local hors ligne (IndexedDB)
          </span>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
          >
            Fermer
          </button>
        </>
      }
    >
      <div className={styles.summaryBox}>
        <span className={styles.summaryTitle}>Foyer : {activeHousehold.name}</span>
        <span className={styles.summaryMeta}>
          {recipes.length} recette{recipes.length > 1 ? "s" : ""} · {ingredients.length} ingrédient
          {ingredients.length > 1 ? "s" : ""} enregistrés sur cet appareil
        </span>
      </div>

      <div
        className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ""}`}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
      >
        <svg
          className={styles.dropzoneIcon}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          aria-hidden="true"
        >
          <path d="M12 16V4m0 0-4 4m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" strokeLinecap="round" />
        </svg>
        <span className={styles.dropzoneTitle}>
          {importing ? "Importation en cours…" : "Importer un catalogue (.json)"}
        </span>
        <span className={styles.dropzoneHint}>
          Glissez-déposez un fichier PopoteDataPack ou cliquez pour parcourir
        </span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className={styles.fileInput}
          onChange={onFileChange}
        />
      </div>

      {feedback ? (
        <div
          className={
            feedback.type === "success" ? styles.feedbackSuccess : styles.feedbackError
          }
        >
          {feedback.message}
        </div>
      ) : null}

      {recipes.length > 0 ? (
        <div className={styles.actionsRow}>
          <button type="button" className={styles.secondaryBtn} onClick={handleExport}>
            Exporter (.json)
          </button>
          <button
            type="button"
            className={`${styles.dangerBtn} ${confirmClear ? styles.dangerBtnConfirm : ""}`}
            onClick={() => void handleClear()}
          >
            {confirmClear ? "Confirmer la suppression ?" : "Vider le catalogue"}
          </button>
        </div>
      ) : null}
    </BottomSheet>
  );
}
