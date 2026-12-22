import type { ReactNode } from "react";
import styles from "./UndoToast.module.css";

interface UndoToastProps {
  message: ReactNode;
  onUndo: () => void;
  disabled?: boolean;
  actionLabel?: string;
}

export function UndoToast({
  message,
  onUndo,
  disabled = false,
  actionLabel = "Annuler",
}: UndoToastProps) {
  return (
    <div className={styles.undoBar} role="status" aria-live="polite">
      <span>{message}</span>
      <button
        type="button"
        className={styles.undoBtn}
        disabled={disabled}
        onClick={onUndo}
      >
        {actionLabel}
      </button>
    </div>
  );
}
