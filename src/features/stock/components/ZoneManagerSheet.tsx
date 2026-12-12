import { useState, type FormEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import type { StockItem, StorageZone } from "../../../domain/models/stock";
import styles from "./ZoneManagerSheet.module.css";

interface ZoneManagerSheetProps {
  open: boolean;
  onClose: () => void;
  zones: StorageZone[];
  stockItems: StockItem[];
  onCreate: (label: string) => Promise<void>;
  onRename: (zoneId: string, label: string) => Promise<void>;
  onReorder: (orderedZoneIds: string[]) => Promise<void>;
  onDelete: (zoneId: string, reassignToZoneId?: string) => Promise<void>;
}

export function ZoneManagerSheet({
  open,
  onClose,
  zones,
  stockItems,
  onCreate,
  onRename,
  onReorder,
  onDelete,
}: ZoneManagerSheetProps) {
  const [newLabel, setNewLabel] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [deletingZoneId, setDeletingZoneId] = useState<string | null>(null);
  const [reassignTargetId, setReassignTargetId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const countForZone = (zoneId: string) =>
    stockItems.filter((item) => item.zone === zoneId).length;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newLabel.trim();
    if (!trimmed) {
      setError("Saisissez un nom de zone.");
      return;
    }
    try {
      setError(null);
      await onCreate(trimmed);
      setNewLabel("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'ajouter la zone.");
    }
  };

  const handleSaveRename = async (zoneId: string) => {
    const trimmed = editingLabel.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    try {
      setError(null);
      await onRename(zoneId, trimmed);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de renommer la zone.");
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= zones.length) return;
    const ids = zones.map((z) => z.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIndex, 0, moved);
    await onReorder(ids);
  };

  const startDelete = (zone: StorageZone) => {
    const count = countForZone(zone.id);
    if (count === 0) {
      void onDelete(zone.id).catch((err) => {
        setError(err instanceof Error ? err.message : "Suppression impossible.");
      });
      return;
    }
    const fallback = zones.find((z) => z.id !== zone.id)?.id || "";
    setDeletingZoneId(zone.id);
    setReassignTargetId(fallback);
    setError(null);
  };

  const confirmDelete = async (zoneId: string) => {
    try {
      setError(null);
      await onDelete(zoneId, reassignTargetId);
      setDeletingZoneId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="Gérer les zones">
      <div className={styles.wrap}>
        <form className={styles.addForm} onSubmit={(e) => void handleCreate(e)}>
          <input
            type="text"
            className={styles.input}
            placeholder="Nouvelle zone (ex. Cave, Cellier...)"
            aria-label="Nom de la nouvelle zone"
            value={newLabel}
            onChange={(e) => {
              setNewLabel(e.target.value);
              setError(null);
            }}
          />
          <button type="submit" className={styles.addBtn}>
            Ajouter
          </button>
        </form>

        {error ? <p className={styles.errorText}>{error}</p> : null}

        <ul className={styles.list}>
          {zones.map((zone, idx) => {
            const count = countForZone(zone.id);
            const isEditing = editingId === zone.id;
            const isDeleting = deletingZoneId === zone.id;

            return (
              <li key={zone.id} className={styles.row}>
                <div className={styles.rowTop}>
                  {isEditing ? (
                    <form
                      className={styles.renameForm}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveRename(zone.id);
                      }}
                    >
                      <input
                        type="text"
                        className={styles.renameInput}
                        value={editingLabel}
                        autoFocus
                        onChange={(e) => setEditingLabel(e.target.value)}
                      />
                      <button type="submit" className={styles.saveBtn}>
                        OK
                      </button>
                      <button
                        type="button"
                        className={styles.cancelBtn}
                        onClick={() => setEditingId(null)}
                      >
                        ✕
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={styles.zoneLabelBtn}
                        title="Cliquer pour renommer"
                        onClick={() => {
                          setEditingId(zone.id);
                          setEditingLabel(zone.label);
                        }}
                      >
                        <span className={styles.zoneLabel}>{zone.label}</span>
                        <span className={styles.zoneCount}>
                          {count} article{count > 1 ? "s" : ""}
                        </span>
                      </button>

                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label={`Monter ${zone.label}`}
                          disabled={idx === 0}
                          onClick={() => void handleMove(idx, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label={`Descendre ${zone.label}`}
                          disabled={idx === zones.length - 1}
                          onClick={() => void handleMove(idx, 1)}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label={`Renommer ${zone.label}`}
                          onClick={() => {
                            setEditingId(zone.id);
                            setEditingLabel(zone.label);
                          }}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.deleteBtn}`}
                          aria-label={`Supprimer ${zone.label}`}
                          disabled={zones.length <= 1}
                          onClick={() => startDelete(zone)}
                        >
                          ✕
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {isDeleting ? (
                  <div className={styles.reassignBox}>
                    <p className={styles.reassignText}>
                      Déplacer les {count} article{count > 1 ? "s" : ""} vers :
                    </p>
                    <div className={styles.reassignControls}>
                      <select
                        className={styles.reassignSelect}
                        value={reassignTargetId}
                        onChange={(e) => setReassignTargetId(e.target.value)}
                      >
                        {zones
                          .filter((z) => z.id !== zone.id)
                          .map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.label}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        className={styles.confirmDeleteBtn}
                        onClick={() => void confirmDelete(zone.id)}
                      >
                        Déplacer et supprimer
                      </button>
                      <button
                        type="button"
                        className={styles.cancelBtn}
                        onClick={() => setDeletingZoneId(null)}
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
