import { useMemo, useState } from "react";
import { STOCK_ZONES, type StockZone } from "../../../domain/models/stock";
import { filterStockItems, getExpiryInfo } from "../../../domain/services/stockService";
import { useHousehold } from "../../household/HouseholdContext";
import { StockAddSheet } from "../components/StockAddSheet";
import { StockItemRow } from "../components/StockItemRow";
import styles from "./StockPage.module.css";

type ZoneFilter = StockZone | "all";

export function StockPage() {
  const {
    stockItems,
    ingredientCatalog,
    isLoading,
    addStockItem,
    updateStockItem,
    removeStockItem,
    removeExpiredStock,
  } = useHousehold();

  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>("all");
  const [query, setQuery] = useState("");
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  const stats = useMemo(() => {
    let expired = 0;
    let soon = 0;
    const byZone: Record<StockZone, number> = {
      frigo: 0,
      placard: 0,
      congelateur: 0,
    };

    for (const item of stockItems) {
      byZone[item.zone] += 1;
      const lvl = getExpiryInfo(item.expiresAt).level;
      if (lvl === "expired") expired += 1;
      else if (lvl === "soon") soon += 1;
    }

    return { total: stockItems.length, expired, soon, byZone };
  }, [stockItems]);

  const filteredItems = useMemo(
    () => filterStockItems(stockItems, { zone: zoneFilter, query }),
    [stockItems, zoneFilter, query]
  );

  return (
    <main className={styles.page}>
      <section className={styles.header}>
        <div>
          <h1 className={styles.title}>Mon stock cuisine</h1>
          <p className={styles.subtitle}>
            {stats.total === 0
              ? "Suivez vos ingrédients et consommez en priorité ce qui périme bientôt."
              : `${stats.total} article${stats.total > 1 ? "s" : ""} en stock${
                  stats.expired + stats.soon > 0
                    ? ` · ${stats.expired + stats.soon} alerte${
                        stats.expired + stats.soon > 1 ? "s" : ""
                      } DLC`
                    : ""
                }`}
          </p>
        </div>

        <div className={styles.headerActions}>
          {stats.expired > 0 ? (
            <button
              type="button"
              className={styles.cleanBtn}
              onClick={() => void removeExpiredStock()}
            >
              Nettoyer {stats.expired} expiré{stats.expired > 1 ? "s" : ""}
            </button>
          ) : null}
          <button
            type="button"
            className={styles.addBtn}
            onClick={() => setAddSheetOpen(true)}
          >
            + Ajouter
          </button>
        </div>
      </section>

      <section className={styles.controls} aria-label="Filtres du stock">
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Rechercher dans mon stock..."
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

      {isLoading ? (
        <div className={styles.emptyCard}>Chargement du stock...</div>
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
              onUpdate={updateStockItem}
              onRemove={removeStockItem}
            />
          ))}
        </section>
      )}

      <StockAddSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        ingredientCatalog={ingredientCatalog}
        defaultZone={zoneFilter === "all" ? "frigo" : zoneFilter}
        onAdd={async (input) => {
          await addStockItem(input);
        }}
      />
    </main>
  );
}
