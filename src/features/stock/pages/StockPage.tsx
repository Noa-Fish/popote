import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeftIcon, PlusIcon } from "../../../components/ui/Icons";
import { StockListSkeleton } from "../../../components/ui/Skeleton";
import { UndoToast } from "../../../components/ui/UndoToast";
import { STOCK_ZONES, type StockItem, type StockZone } from "../../../domain/models/stock";
import {
  filterStockItems,
  isUrgentStockItem,
  sortStockByUrgency,
} from "../../../domain/services/stockService";
import { useHousehold } from "../../household/HouseholdContext";
import { StockAddSheet } from "../components/StockAddSheet";
import { StockItemRow } from "../components/StockItemRow";
import styles from "./StockPage.module.css";

type ZoneFilter = StockZone | "all";

const COMPACT_ZONE_LABELS: Record<StockZone, string> = {
  frigo: "Frigo",
  placard: "Placard",
  congelateur: "Congél.",
};

export function StockPage() {
  const {
    stockItems,
    ingredientCatalog,
    needsHousehold,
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

  const filteredItems = useMemo(
    () => filterStockItems(stockItems, { zone: zoneFilter, query }),
    [stockItems, zoneFilter, query]
  );

  const urgentItems = useMemo(() => {
    if (zoneFilter !== "all") return [];
    return sortStockByUrgency(filteredItems.filter((item) => isUrgentStockItem(item)));
  }, [filteredItems, zoneFilter]);

  const zoneGroups = useMemo(() => {
    if (zoneFilter !== "all") {
      return [];
    }
    const urgentIds = new Set(urgentItems.map((i) => i.uid));
    return STOCK_ZONES.map((z) => ({
      zone: z.value,
      label: z.label,
      items: sortStockByUrgency(
        filteredItems.filter((item) => item.zone === z.value && !urgentIds.has(item.uid))
      ),
    })).filter((g) => g.items.length > 0);
  }, [filteredItems, urgentItems, zoneFilter]);

  const activeZoneItems = useMemo(() => {
    if (zoneFilter === "all") return [];
    return sortStockByUrgency(filteredItems);
  }, [filteredItems, zoneFilter]);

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

  if (!isLoading && needsHousehold) {
    return (
      <main id="main-content" className={styles.page}>
        <Link to="/foyer" className={styles.backLink}>
          <ChevronLeftIcon className={styles.backIcon} />
          <span>Foyer</span>
        </Link>
        <section className={styles.header}>
          <h1 className={styles.title}>Mon stock</h1>
        </section>
        <div className={styles.emptyCard}>
          <h2>Rejoignez un foyer pour gérer votre stock</h2>
          <p>
            Le garde-manger est partagé entre les membres d&apos;un foyer. Créez-en un ou entrez
            un code d&apos;invitation.
          </p>
          <Link to="/foyer" className={styles.emptyCta}>
            Aller dans Foyer
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className={styles.page}>
      <Link to="/foyer" className={styles.backLink}>
        <ChevronLeftIcon className={styles.backIcon} />
        <span>Foyer</span>
      </Link>
      <section className={styles.header}>
        <h1 className={styles.title}>Mon stock</h1>
      </section>

      {stockItems.length > 0 ? (
        <section className={styles.controls} aria-label="Filtres du stock">
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Rechercher…"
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
              Tout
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
                {COMPACT_ZONE_LABELS[z.value]}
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
        <StockListSkeleton />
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
      ) : zoneFilter === "all" ? (
        <div className={styles.groups} aria-label="Articles en stock">
          {urgentItems.length > 0 ? (
            <section className={styles.group}>
              <div className={styles.groupHead}>
                <h2 className={`${styles.groupTitle} ${styles.groupTitleUrgent}`}>
                  À consommer vite
                </h2>
                <span className={styles.groupCount}>{urgentItems.length}</span>
              </div>
              <div className={`${styles.groupCard} ${styles.groupCardUrgent}`}>
                {urgentItems.map((item) => (
                  <StockItemRow
                    key={item.uid}
                    item={item}
                    showZone
                    readOnly={!isOnline}
                    onEdit={setEditingItem}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {zoneGroups.map((group) => (
            <section key={group.zone} className={styles.group}>
              <div className={styles.groupHead}>
                <h2 className={styles.groupTitle}>{group.label}</h2>
                <span className={styles.groupCount}>{group.items.length}</span>
              </div>
              <div className={styles.groupCard}>
                {group.items.map((item) => (
                  <StockItemRow
                    key={item.uid}
                    item={item}
                    readOnly={!isOnline}
                    onEdit={setEditingItem}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className={styles.group} aria-label="Articles en stock">
          <div className={styles.groupCard}>
            {activeZoneItems.map((item) => (
              <StockItemRow
                key={item.uid}
                item={item}
                readOnly={!isOnline}
                onEdit={setEditingItem}
              />
            ))}
          </div>
        </section>
      )}

      {!isLoading && stockItems.length > 0 ? (
        <button
          type="button"
          className={styles.fab}
          aria-label="Ajouter un ingrédient au stock"
          disabled={!isOnline}
          onClick={() => setAddSheetOpen(true)}
        >
          <PlusIcon className={styles.fabIcon} />
        </button>
      ) : null}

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
