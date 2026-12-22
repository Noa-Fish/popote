import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BottomSheet } from "../../../components/ui/BottomSheet";
import { CalendarGrid, formatFrenchDate } from "../../../components/ui/DatePickerPopover";
import { CalendarIcon, ChevronDownIcon, TrashIcon } from "../../../components/ui/Icons";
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
import {
  computeStockFillLevels,
  formatStockQty,
  getUnitMinStep,
  isMeasurableStockUnit,
  offsetIsoDate,
} from "../../../domain/services/stockService";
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

type SheetView = "form" | "date";

const DLC_PRESETS = [
  { label: "+3 j", days: 3 },
  { label: "+7 j", days: 7 },
  { label: "+14 j", days: 14 },
  { label: "+1 mois", days: 30 },
] as const;

function getStepDelta(unit: string): number {
  const norm = unit.toLowerCase();
  if (norm === "g" || norm === "ml") return 50;
  if (norm === "cl") return 10;
  if (norm === "kg" || norm === "l") return 0.5;
  return 1;
}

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
  const [nameError, setNameError] = useState<string | null>(null);
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shakeField, setShakeField] = useState<"name" | "qty" | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  const triggerShake = (field: "name" | "qty") => {
    setShakeField(null);
    window.requestAnimationFrame(() => {
      setShakeField(field);
    });
  };

  useEffect(() => {
    if (!open) return;
    setSheetView("form");
    setNameError(null);
    setQtyError(null);
    setSubmitError(null);
    setShakeField(null);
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

  const availableUnits: string[] = (STOCK_UNITS as readonly string[]).includes(unit)
    ? [...STOCK_UNITS]
    : [...STOCK_UNITS, unit];

  const presetTargets = DLC_PRESETS.map((p) => offsetIsoDate(p.days));
  const isCustomDateSelected = Boolean(expiresAt) && !presetTargets.includes(expiresAt);

  // Live fill-level calculations (edit mode + measurable units only)
  const parsedLiveQty = Number(qty.replace(",", "."));
  const safeLiveQty = Number.isFinite(parsedLiveQty) && parsedLiveQty > 0 ? parsedLiveQty : 0;
  const unitChanged = Boolean(
    editingItem && editingItem.unit.trim().toLowerCase() !== unit.trim().toLowerCase()
  );
  const rawBase = editingItem
    ? unitChanged
      ? safeLiveQty > 0
        ? safeLiveQty
        : editingItem.qty
      : editingItem.initialQty != null && editingItem.initialQty > 0
        ? editingItem.initialQty
        : editingItem.qty
    : 0;
  const effectiveBase = Math.max(rawBase, safeLiveQty);
  const fillLevels =
    isEditing && isMeasurableStockUnit(unit) && effectiveBase > 0
      ? computeStockFillLevels(effectiveBase, unit)
      : [];
  const liveRatio = effectiveBase > 0 ? Math.min(1, safeLiveQty / effectiveBase) : 0;

  const handleSelectSuggestion = (ing: CatalogIngredient) => {
    setSelectedIngredient(ing);
    setName(ing.name);
    if (ing.defaultUnit && (STOCK_UNITS as readonly string[]).includes(ing.defaultUnit)) {
      setUnit(ing.defaultUnit);
    }
    setNameError(null);
    setSubmitError(null);
  };

  const handleClose = () => {
    setSheetView("form");
    setNameError(null);
    setQtyError(null);
    setSubmitError(null);
    setShakeField(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmed = name.trim();
    if (!editingItem && !trimmed) {
      setNameError("Indiquez un nom d'ingrédient.");
      triggerShake("name");
      nameInputRef.current?.focus();
      return;
    }

    const parsedQty = Number(qty.replace(",", "."));
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setQtyError("La quantité doit être supérieure à 0.");
      triggerShake("qty");
      qtyInputRef.current?.focus();
      return;
    }

    if (editingItem) {
      if (!onUpdate) return;
      try {
        setSubmitting(true);
        setQtyError(null);
        await onUpdate(editingItem.uid, {
          qty: parsedQty,
          unit,
          zone,
          expiresAt,
        });
        handleClose();
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : "Impossible de modifier cet article.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      setSubmitting(true);
      setNameError(null);
      setQtyError(null);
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
      setSubmitError(err instanceof Error ? err.message : "Impossible d'ajouter cet article.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingItem || !onRemove) return;
    try {
      setSubmitting(true);
      setSubmitError(null);
      await onRemove(editingItem.uid);
      handleClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Impossible de supprimer cet article.");
    } finally {
      setSubmitting(false);
    }
  };

  const zoneLabel = STOCK_ZONES.find((z) => z.value === zone)?.label ?? zone;
  const formattedExp = formatFrenchDate(expiresAt);

  const title =
    sheetView === "date"
      ? "Calendrier DLC"
      : isEditing && editingItem
        ? editingItem.name
        : "Ajouter au stock";

  const subtitle =
    sheetView === "form" && isEditing && editingItem
      ? [zoneLabel, formattedExp].filter(Boolean).join(" · ") || undefined
      : undefined;

  const footer =
    sheetView !== "form" ? (
      <div className={styles.footerBack}>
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
          className={styles.deleteIconBtn}
          aria-label="Supprimer l'article"
          disabled={submitting}
          onClick={() => void handleDelete()}
        >
          <TrashIcon className={styles.deleteIcon} />
        </button>
        <button
          type="submit"
          form="stock-add-form"
          className={styles.submitBtnFull}
          disabled={submitting}
        >
          {submitting ? "Enregistrement…" : "Enregistrer"}
        </button>
      </div>
    ) : (
      <div className={styles.footerEdit}>
        <button
          type="submit"
          form="stock-add-form"
          className={styles.submitBtnFull}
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
      subtitle={subtitle}
      footer={footer}
    >
      {sheetView === "date" ? (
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
        <form
          id="stock-add-form"
          className={styles.form}
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
        >
          {!isEditing ? (
            <div className={styles.field}>
              <label htmlFor="stock-ing-name" className={styles.label}>
                Ingrédient
              </label>
              <input
                ref={nameInputRef}
                id="stock-ing-name"
                type="text"
                className={`${styles.input} ${shakeField === "name" ? styles.inputShake : ""}`}
                placeholder="Ex. Tomates, Lait, Pâtes…"
                value={name}
                autoComplete="off"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? "stock-name-error" : undefined}
                onAnimationEnd={() => {
                  if (shakeField === "name") setShakeField(null);
                }}
                onChange={(e) => {
                  setName(e.target.value);
                  if (selectedIngredient && e.target.value !== selectedIngredient.name) {
                    setSelectedIngredient(null);
                  }
                  if (nameError) setNameError(null);
                  if (submitError) setSubmitError(null);
                }}
              />
              {nameError ? (
                <p id="stock-name-error" className={styles.errorText} role="alert">
                  {nameError}
                </p>
              ) : null}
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
          ) : null}

          {fillLevels.length > 0 ? (
            <div className={styles.field}>
              <div className={styles.fillHead}>
                <span className={styles.label}>Niveau restant</span>
                <span
                  className={`${styles.fillRatioText} ${
                    liveRatio <= 0.25 ? styles.fillRatioLow : ""
                  }`}
                >
                  {formatStockQty(safeLiveQty, unit)} / {formatStockQty(effectiveBase, unit)}
                </span>
              </div>
              <div className={styles.fillGrid} role="group" aria-label="Niveau restant">
                {fillLevels.map((lvl) => {
                  const isActive =
                    !lvl.disabled && Math.abs(safeLiveQty - lvl.targetQty) < 1e-6;
                  const barPct = Math.round(lvl.ratio * 100);
                  const isLow = lvl.ratio <= 0.25;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={lvl.disabled}
                      aria-label={lvl.ariaLabel}
                      aria-pressed={isActive}
                      className={`${styles.fillBtn} ${isActive ? styles.fillBtnActive : ""}`}
                      onClick={() => {
                        setQty(String(lvl.targetQty));
                        if (qtyError) setQtyError(null);
                        if (submitError) setSubmitError(null);
                      }}
                    >
                      <span className={styles.fillMiniTrack} aria-hidden="true">
                        <span
                          className={`${styles.fillMiniBar} ${
                            isLow ? styles.fillMiniBarLow : ""
                          } ${lvl.disabled ? styles.fillMiniBarDisabled : ""}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </span>
                      <span className={styles.fillPct}>{lvl.percentLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className={styles.field}>
            <label htmlFor="stock-ing-qty" className={styles.label}>
              Quantité
            </label>
            <div className={styles.qtyStepper}>
              <button
                type="button"
                className={styles.qtyStepBtn}
                aria-label="Diminuer la quantité"
                onClick={() => {
                  const step = getStepDelta(unit);
                  const current = Number(qty.replace(",", "."));
                  const minFloor = getUnitMinStep(unit);
                  const base = Number.isFinite(current) && current > 0 ? current : minFloor;
                  const next = Math.max(minFloor, Number((base - step).toFixed(2)));
                  setQty(String(next));
                  if (qtyError) setQtyError(null);
                  if (submitError) setSubmitError(null);
                }}
              >
                −
              </button>

              <div
                className={`${styles.qtyUnitGroup} ${qtyError ? styles.qtyUnitGroupError : ""} ${
                  shakeField === "qty" ? styles.inputShake : ""
                }`}
                onAnimationEnd={() => {
                  if (shakeField === "qty") setShakeField(null);
                }}
              >
                <input
                  ref={qtyInputRef}
                  id="stock-ing-qty"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.01"
                  className={styles.qtyInlineInput}
                  value={qty}
                  aria-invalid={Boolean(qtyError)}
                  aria-describedby={qtyError ? "stock-qty-error" : undefined}
                  onChange={(e) => {
                    setQty(e.target.value);
                    if (qtyError) setQtyError(null);
                    if (submitError) setSubmitError(null);
                  }}
                />
                <div className={styles.unitSelectWrap}>
                  <select
                    id="stock-ing-unit"
                    aria-label="Unité"
                    className={styles.unitSelect}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  >
                    {availableUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <ChevronDownIcon className={styles.unitChevron} />
                </div>
              </div>

              <button
                type="button"
                className={styles.qtyStepBtn}
                aria-label="Augmenter la quantité"
                onClick={() => {
                  const step = getStepDelta(unit);
                  const current = Number(qty.replace(",", "."));
                  const base = Number.isFinite(current) && current >= 0 ? current : 0;
                  const next = Number((base + step).toFixed(2));
                  setQty(String(next));
                  if (qtyError) setQtyError(null);
                  if (submitError) setSubmitError(null);
                }}
              >
                +
              </button>
            </div>
            {qtyError ? (
              <p id="stock-qty-error" className={styles.errorText} role="alert">
                {qtyError}
              </p>
            ) : null}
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
                  <span>{formattedExp}</span>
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

          {submitError ? (
            <p className={styles.errorText} role="alert">
              {submitError}
            </p>
          ) : null}
        </form>
      )}
    </BottomSheet>
  );
}
