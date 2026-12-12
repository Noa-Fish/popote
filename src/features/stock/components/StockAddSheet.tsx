import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { CatalogIngredient } from "../../../domain/models/ingredient";
import {
  STOCK_UNITS,
  type AddStockInput,
  type StockZone,
  type StorageZone,
} from "../../../domain/models/stock";
import { offsetIsoDate } from "../../../domain/services/stockService";
import { normalizeText } from "../../../domain/services/textNormalizer";
import styles from "./StockAddSheet.module.css";

interface StockAddSheetProps {
  open: boolean;
  onClose: () => void;
  ingredientCatalog: Map<string, CatalogIngredient>;
  zones: StorageZone[];
  defaultZone?: StockZone;
  onAdd: (input: AddStockInput) => Promise<void>;
}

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
  zones,
  defaultZone,
  onAdd,
}: StockAddSheetProps) {
  const fallbackZone = defaultZone || zones[0]?.id || "frigo";
  const [name, setName] = useState("");
  const [selectedIngredient, setSelectedIngredient] = useState<CatalogIngredient | null>(null);
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("pièce");
  const [zone, setZone] = useState<StockZone>(fallbackZone);
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setZone(defaultZone || zones[0]?.id || "frigo");
    }
  }, [open, defaultZone, zones]);

  const suggestions = useMemo(() => {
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
  }, [name, ingredientCatalog, selectedIngredient]);

  const resetForm = () => {
    setName("");
    setSelectedIngredient(null);
    setQty("1");
    setUnit("pièce");
    setZone(fallbackZone);
    setExpiresAt("");
    setError(null);
  };

  const handleSelectSuggestion = (ing: CatalogIngredient) => {
    setSelectedIngredient(ing);
    setName(ing.name);
    if (ing.defaultUnit && (STOCK_UNITS as readonly string[]).includes(ing.defaultUnit)) {
      setUnit(ing.defaultUnit);
    }
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Veuillez saisir le nom d'un ingrédient.");
      return;
    }

    const parsedQty = Number(qty.replace(",", "."));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError("La quantité doit être supérieure à 0.");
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
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'ajouter cet article.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Ajouter au stock"
      footer={
        <div className={styles.footerActions}>
          <button type="button" className={styles.cancelBtn} onClick={onClose}>
            Annuler
          </button>
          <button
            type="submit"
            form="stock-add-form"
            className={styles.submitBtn}
            disabled={submitting}
          >
            {submitting ? "Ajout..." : "Ajouter"}
          </button>
        </div>
      }
    >
      <form id="stock-add-form" className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
        <div className={styles.field}>
          <label htmlFor="stock-ing-name" className={styles.label}>
            Ingrédient
          </label>
          <input
            id="stock-ing-name"
            type="text"
            className={styles.input}
            placeholder="Ex. Tomates, Lait, Pâtes..."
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

        <div className={styles.row}>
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
            <label htmlFor="stock-ing-unit" className={styles.label}>
              Unité
            </label>
            <select
              id="stock-ing-unit"
              className={styles.input}
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            >
              {STOCK_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Zone de rangement</span>
          <div className={styles.pillRow}>
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                className={`${styles.choicePill} ${zone === z.id ? styles.choicePillActive : ""}`}
                onClick={() => setZone(z.id)}
              >
                {z.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="stock-ing-dlc" className={styles.label}>
            Date limite (DLC optionnelle)
          </label>
          <input
            id="stock-ing-dlc"
            type="date"
            className={styles.input}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
          <div className={styles.presetRow}>
            {DLC_PRESETS.map((preset) => {
              const target = offsetIsoDate(preset.days);
              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`${styles.presetBtn} ${expiresAt === target ? styles.presetBtnActive : ""}`}
                  onClick={() => setExpiresAt(target)}
                >
                  {preset.label}
                </button>
              );
            })}
            {expiresAt ? (
              <button
                type="button"
                className={styles.presetBtn}
                onClick={() => setExpiresAt("")}
              >
                Effacer
              </button>
            ) : null}
          </div>
        </div>

        {error ? <p className={styles.errorText}>{error}</p> : null}
      </form>
    </BottomSheet>
  );
}
