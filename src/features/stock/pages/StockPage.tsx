import { useEffect, useMemo, useRef, useState } from "react";
import { UndoToast } from "../../../components/ui/UndoToast";
import { STOCK_ZONES, type StockItem, type StockZone } from "../../../domain/models/stock";
import { filterStockItems } from "../../../domain/services/stockService";
import { useHousehold } from "../../household/HouseholdContext";
import { StockAddSheet } from "../components/StockAddSheet";
import { StockItemRow } from "../components/StockItemRow";
import styles from "./StockPage.module.css";

type ZoneFilter = StockZone | "all";

export function StockPage() {
  const {
    stockItems,
    ingredientCatalog,
    isOnline,
    isLoading,
    addStockItem,
    updateStockItem,
    removeStockItem,
    restoreStockItems,
  } = useHousehold();

  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>("all");
  const [query, setQuery] = useState("");
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [undoItem, setUndoItem] = useState<StockItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const stats = useMemo(() => {
    const byZone: Record<StockZone, number> = {
      frigo: 0,
      placard: 0,
      congelateur: 0,
    };

    for (const item of stockItems) {
      byZone[item.zone] += 1;
    }

    return { total: stockItems.length, byZone };
  }, [stockItems]);

  const filteredItems = useMemo(
    () => filterStockItems(stockItems, { zone: zoneFilter, query }),
    [stockItems, zoneFilter, query]
  );

  const handleUpdateSafe = async (uid: string, patch: Parameters<typeof updateStockItem>[1]) => {
    setActionError(null);
    try {
      await updateStockItem(uid, patch);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Impossible de mettre à jour cet article."
      );
    }
  };

  const handleRemoveWithUndo = async (uid: string) => {
    const target = stockItems.find((i) => i.uid === uid) ?? null;
    setActionError(null);
    try {
      await removeStockItem(uid);
      if (target) {
        setUndoItem(target);
        if (undoTimerRef.current !== null) {
          window.clearTimeout(undoTimerRef.current);
        }
        undoTimerRef.current = window.setTimeout(() => {
          setUndoItem(null);
        }, 6000);
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Impossible de supprimer cet article."
      );
    }
  };

  const handleUndo = async () => {
    if (!undoItem || !isOnline) return;
    const itemToRestore = undoItem;
    setUndoItem(null);
    setActionError(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    try {
      await restoreStockItems([itemToRestore]);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Impossible de restaurer cet article."
      );
    }
  };

  return (
    <main id="main-content" className={styles.page}>
      <section className={styles.header}>
        <div>
          <h1 className={styles.title}>Mon stock cuisine</h1>
          <p className={styles.subtitle}>
            {stats.total === 0
              ? "Gérez vos ingrédients par zone (frigo, placard, congélateur)."
              : `${stats.total} article${stats.total > 1 ? "s" : ""} en stock`}
          </p>
        </div>

        {!isLoading && stockItems.length > 0 ? (
          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.addBtn}
              disabled={!isOnline}
              onClick={() => setAddSheetOpen(true)}
            >
              + Ajouter
            </button>
          </div>
        ) : null}
      </section>

      {stockItems.length > 0 ? (
        <section className={styles.controls} aria-label="Filtres du stock">
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Rechercher dans mon stock…"
            aria-label="Rechercher dans mon stock"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className={styles.zonePills} role="tablist" aria-label="Zones de rangement">
            <button
              type="button"
              role="tab"
              aria-selected={zoneFilter === "all"}
              className={`${styles.zonePill} ${zoneFilter === "all" ? styles.zonePillActive : ""}`}
              onClick={() => setZoneFilter("all")}
            >
              Toutes ({stats.total})
            </button>
            {STOCK_ZONES.map((z) => (
              <button
                key={z.value}
                type="button"
                role="tab"
                aria-selected={zoneFilter === z.value}
                className={`${styles.zonePill} ${zoneFilter === z.value ? styles.zonePillActive : ""}`}
                onClick={() => setZoneFilter(z.value)}
              >
                {z.label} ({stats.byZone[z.value]})
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {actionError ? (
        <p className={styles.errorBanner} role="alert">
          {actionError}
        </p>
      ) : null}

      {undoItem ? (
        <UndoToast
          message={
            <>
              <strong>{undoItem.name}</strong> retiré du stock.
            </>
          }
          disabled={!isOnline}
          onUndo={() => void handleUndo()}
        />
      ) : null}

      {isLoading ? (
        <div className={styles.emptyCard}>Chargement du stock…</div>
      ) : stockItems.length === 0 ? (
        <div className={styles.emptyCard}>
          <h2>Votre garde-manger est vide</h2>
          <p>
            Ajoutez vos ingrédients du frigo, du placard ou du congélateur pour suivre leur DLC et
            les déduire après cuisson.
          </p>
          <button
            type="button"
            className={styles.addBtn}
            disabled={!isOnline}
            onClick={() => setAddSheetOpen(true)}
          >
            Ajouter un premier ingrédient
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className={styles.emptyCard}>
          <h2>Aucun article correspondant</h2>
          <p>Essayez une autre recherche ou changez de zone.</p>
          <button
            type="button"
            className={styles.cleanBtn}
            onClick={() => {
              setQuery("");
              setZoneFilter("all");
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <section className={styles.list} aria-label="Articles en stock">
          {filteredItems.map((item) => (
            <StockItemRow
              key={item.uid}
              item={item}
              readOnly={!isOnline}
              onUpdate={handleUpdateSafe}
              onEdit={setEditingItem}
            />
          ))}
        </section>
      )}

      <StockAddSheet
        open={addSheetOpen || editingItem !== null}
        onClose={() => {
          setAddSheetOpen(false);
          setEditingItem(null);
        }}
        ingredientCatalog={ingredientCatalog}
        defaultZone={zoneFilter === "all" ? "frigo" : zoneFilter}
        editingItem={editingItem}
        onAdd={async (input) => {
          await addStockItem(input);
        }}
        onUpdate={updateStockItem}
        onRemove={handleRemoveWithUndo}
      />
    </main>
  );
}
