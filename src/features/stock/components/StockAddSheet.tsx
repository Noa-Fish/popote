import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { CalendarGrid, formatFrenchDate } from "../../../components/ui/DatePickerPopover";
import { CalendarIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import {
  STOCK_UNITS,
  STOCK_ZONES,
  type AddStockInput,
  type StockItem,
  type StockZone,
  type UpdateStockInput,
} from "../../../domain/models/stock";
import { offsetIsoDate } from "../../../domain/services/stockService";
import { normalizeText } from "../../../domain/services/textNormalizer";
import styles from "./StockAddSheet.module.css";

interface StockAddSheetProps {
  open: boolean;
  onClose: () => void;
  ingredientCatalog: Map<string, CatalogIngredient>;
  defaultZone?: StockZone;
  editingItem?: StockItem | null;
  onAdd: (input: AddStockInput) => Promise<void>;
  onUpdate?: (uid: string, patch: UpdateStockInput) => Promise<void>;
  onRemove?: (uid: string) => Promise<void>;
}

type SheetView = "form" | "unit" | "date";

const QUICK_UNITS = ["pièce", "g", "kg", "L", "paquet"] as const;
const OTHER_UNITS = STOCK_UNITS.filter(
  (u) => !(QUICK_UNITS as readonly string[]).includes(u)
);

const DLC_PRESETS = [
  { label: "+3 j", days: 3 },
  { label: "+7 j", days: 7 },
  { label: "+14 j", days: 14 },
  { label: "+1 mois", days: 30 },
] as const;

export function StockAddSheet({
  open,
  onClose,
  ingredientCatalog,
  defaultZone = "frigo",
  editingItem = null,
  onAdd,
  onUpdate,
  onRemove,
}: StockAddSheetProps) {
  const isEditing = Boolean(editingItem);

  const [sheetView, setSheetView] = useState<SheetView>("form");
  const [name, setName] = useState("");
  const [selectedIngredient, setSelectedIngredient] = useState<CatalogIngredient | null>(null);
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("pièce");
  const [zone, setZone] = useState<StockZone>(defaultZone);
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSheetView("form");
    setError(null);
    if (editingItem) {
      setName(editingItem.name);
      setSelectedIngredient(null);
      setQty(String(editingItem.qty));
      setUnit(editingItem.unit);
      setZone(editingItem.zone);
      setExpiresAt(editingItem.expiresAt || "");
    } else {
      setName("");
      setSelectedIngredient(null);
      setQty("1");
      setUnit("pièce");
      setZone(defaultZone);
      setExpiresAt("");
    }
  }, [open, editingItem, defaultZone]);

  const suggestions = useMemo(() => {
    if (isEditing) return [];
    const q = normalizeText(name).trim();
    if (!q || (selectedIngredient && normalizeText(selectedIngredient.name) === q)) {
      return [];
    }
    const list: CatalogIngredient[] = [];
    for (const ing of ingredientCatalog.values()) {
      if (ing.searchKey.includes(q)) {
        list.push(ing);
      }
    }
    list.sort((a, b) => {
      const aStarts = a.searchKey.startsWith(q) ? 0 : 1;
      const bStarts = b.searchKey.startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return b.usageCount - a.usageCount;
    });
    return list.slice(0, 6);
  }, [isEditing, name, ingredientCatalog, selectedIngredient]);

  const isOtherUnitSelected = !(QUICK_UNITS as readonly string[]).includes(unit);
  const presetTargets = DLC_PRESETS.map((p) => offsetIsoDate(p.days));
  const isCustomDateSelected = Boolean(expiresAt) && !presetTargets.includes(expiresAt);

  const handleSelectSuggestion = (ing: CatalogIngredient) => {
    setSelectedIngredient(ing);
    setName(ing.name);
    if (ing.defaultUnit && (STOCK_UNITS as readonly string[]).includes(ing.defaultUnit)) {
      setUnit(ing.defaultUnit);
    }
    setError(null);
  };

  const handleClose = () => {
    setSheetView("form");
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsedQty = Number(qty.replace(",", "."));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError("La quantité doit être supérieure à 0.");
      return;
    }

    if (editingItem) {
      if (!onUpdate) return;
      try {
        setSubmitting(true);
        setError(null);
        await onUpdate(editingItem.uid, {
          qty: parsedQty,
          unit,
          zone,
          expiresAt,
        });
        handleClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible de modifier cet article.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Veuillez saisir le nom d'un ingrédient.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onAdd({
        ingredientId: selectedIngredient?.id || "",
        name: trimmed,
        qty: parsedQty,
        unit,
        zone,
        expiresAt,
        imageUrl: selectedIngredient?.imageUrl || selectedIngredient?.remoteImageUrl || "",
      });
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'ajouter cet article.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingItem || !onRemove) return;
    try {
      setSubmitting(true);
      setError(null);
      await onRemove(editingItem.uid);
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de supprimer cet article.");
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    sheetView === "unit"
      ? "Autres unités"
      : sheetView === "date"
        ? "Calendrier DLC"
        : isEditing
          ? "Modifier l'article"
          : "Ajouter au stock";

  const footer =
    sheetView !== "form" ? (
      <div className={styles.footerActions}>
        <button
          type="button"
          className={styles.backBtn}
          onClick={() => setSheetView("form")}
        >
          ← Retour
        </button>
      </div>
    ) : isEditing ? (
      <div className={styles.footerEdit}>
        <button
          type="button"
          className={styles.deleteBtn}
          disabled={submitting}
          onClick={() => void handleDelete()}
        >
          Supprimer
        </button>
        <div className={styles.footerActions}>
          <button type="button" className={styles.cancelBtn} onClick={handleClose}>
            Annuler
          </button>
          <button
            type="submit"
            form="stock-add-form"
            className={styles.submitBtn}
            disabled={submitting}
          >
            {submitting ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    ) : (
      <div className={styles.footerActions}>
        <button type="button" className={styles.cancelBtn} onClick={handleClose}>
          Annuler
        </button>
        <button
          type="submit"
          form="stock-add-form"
          className={styles.submitBtn}
          disabled={submitting}
        >
          {submitting ? "Ajout…" : "Ajouter"}
        </button>
      </div>
    );

  return (
    <BottomSheet
      open={open}
      onClose={sheetView !== "form" ? () => setSheetView("form") : handleClose}
      title={title}
      footer={footer}
    >
      {sheetView === "unit" ? (
        <div className={styles.subview}>
          <p className={styles.subviewHint}>Choisissez une unité pour revenir au formulaire.</p>
          <div className={styles.unitGrid}>
            {OTHER_UNITS.map((u) => (
              <button
                key={u}
                type="button"
                className={`${styles.unitTile} ${unit === u ? styles.unitTileActive : ""}`}
                onClick={() => {
                  setUnit(u);
                  setSheetView("form");
                }}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      ) : sheetView === "date" ? (
        <div className={styles.subview}>
          <CalendarGrid
            value={expiresAt}
            onSelect={(iso) => {
              setExpiresAt(iso);
              setSheetView("form");
            }}
          />
        </div>
      ) : (
        <form id="stock-add-form" className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
          {isEditing && editingItem ? (
            <div className={styles.itemHeader}>
              {editingItem.imageUrl ? (
                <SmartImage src={editingItem.imageUrl} alt="" className={styles.itemThumb} />
              ) : (
                <div className={styles.itemThumbFallback} aria-hidden="true">
                  {editingItem.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <span className={styles.itemName}>{editingItem.name}</span>
            </div>
          ) : (
            <div className={styles.field}>
              <label htmlFor="stock-ing-name" className={styles.label}>
                Ingrédient
              </label>
              <input
                id="stock-ing-name"
                type="text"
                className={styles.input}
                placeholder="Ex. Tomates, Lait, Pâtes…"
                value={name}
                autoComplete="off"
                onChange={(e) => {
                  setName(e.target.value);
                  if (selectedIngredient && e.target.value !== selectedIngredient.name) {
                    setSelectedIngredient(null);
                  }
                  setError(null);
                }}
              />
              {suggestions.length > 0 ? (
                <ul className={styles.suggestions} role="listbox" aria-label="Suggestions d'ingrédients">
                  {suggestions.map((ing) => (
                    <li key={ing.id}>
                      <button
                        type="button"
                        className={styles.suggestionBtn}
                        onClick={() => handleSelectSuggestion(ing)}
                      >
                        <SmartImage
                          src={ing.imageUrl}
                          fallbackSrc={ing.remoteImageUrl}
                          alt=""
                          className={styles.suggestionThumb}
                        />
                        <span className={styles.suggestionName}>{ing.name}</span>
                        <span className={styles.suggestionCat}>{ing.category}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          )}

          <div className={styles.field}>
            <label htmlFor="stock-ing-qty" className={styles.label}>
              Quantité
            </label>
            <input
              id="stock-ing-qty"
              type="number"
              inputMode="decimal"
              step="any"
              min="0.1"
              className={styles.input}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Unité</span>
            <div className={styles.pillRow}>
              {QUICK_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  className={`${styles.quickPill} ${unit === u ? styles.quickPillActive : ""}`}
                  onClick={() => setUnit(u)}
                >
                  {u}
                </button>
              ))}
              <button
                type="button"
                className={`${styles.quickPill} ${
                  isOtherUnitSelected ? styles.quickPillActive : styles.morePill
                }`}
                onClick={() => setSheetView("unit")}
              >
                {isOtherUnitSelected ? `${unit} ⌄` : "Autres ⌄"}
              </button>
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Zone de rangement</span>
            <div className={styles.pillRow}>
              {STOCK_ZONES.map((z) => (
                <button
                  key={z.value}
                  type="button"
                  aria-pressed={zone === z.value}
                  className={`${styles.choicePill} ${zone === z.value ? styles.choicePillActive : ""}`}
                  onClick={() => setZone(z.value)}
                >
                  {z.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.field}>
            <div className={styles.dlcHead}>
              <span className={styles.label}>Date limite (DLC optionnelle)</span>
              {expiresAt ? (
                <span className={styles.dlcValue}>
                  <span>{formatFrenchDate(expiresAt)}</span>
                  <button
                    type="button"
                    className={styles.dlcClearBtn}
                    aria-label="Effacer la date limite"
                    onClick={() => setExpiresAt("")}
                  >
                    ✕
                  </button>
                </span>
              ) : (
                <span className={styles.dlcEmpty}>Aucune</span>
              )}
            </div>
            <div className={styles.pillRow}>
              {DLC_PRESETS.map((preset) => {
                const target = offsetIsoDate(preset.days);
                const isActive = expiresAt === target;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={isActive}
                    className={`${styles.quickPill} ${isActive ? styles.quickPillActive : ""}`}
                    onClick={() => setExpiresAt(isActive ? "" : target)}
                  >
                    {preset.label}
                  </button>
                );
              })}
              <button
                type="button"
                className={`${styles.quickPill} ${
                  isCustomDateSelected ? styles.quickPillActive : styles.morePill
                }`}
                onClick={() => setSheetView("date")}
              >
                <CalendarIcon className={styles.calBtnIcon} />
                <span>Calendrier</span>
              </button>
            </div>
          </div>

          {error ? <p className={styles.errorText}>{error}</p> : null}
        </form>
      )}
    </BottomSheet>
  );
}
