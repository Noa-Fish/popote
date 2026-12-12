import { useMemo, useState } from "react";
import type { StockZone } from "../../../domain/models/stock";
import { filterStockItems } from "../../../domain/services/stockService";
import { useHousehold } from "../../household/HouseholdContext";
import { StockAddSheet } from "../components/StockAddSheet";
import { StockItemRow } from "../components/StockItemRow";
import { ZoneManagerSheet } from "../components/ZoneManagerSheet";
import styles from "./StockPage.module.css";

type ZoneFilter = StockZone | "all";

export function StockPage() {
  const {
    stockItems,
    zones,
    ingredientCatalog,
    isLoading,
    addStockItem,
    updateStockItem,
    removeStockItem,
    createZone,
    renameZone,
    reorderZones,
    deleteZone,
  } = useHousehold();

  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>("all");
  const [query, setQuery] = useState("");
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [zoneManagerOpen, setZoneManagerOpen] = useState(false);

  const effectiveZoneFilter: ZoneFilter =
    zoneFilter === "all" || zones.some((z) => z.id === zoneFilter) ? zoneFilter : "all";

  const stats = useMemo(() => {
    const byZone: Record<string, number> = {};
    for (const z of zones) byZone[z.id] = 0;
    for (const item of stockItems) {
      byZone[item.zone] = (byZone[item.zone] || 0) + 1;
    }
    return { total: stockItems.length, byZone };
  }, [stockItems, zones]);

  const filteredItems = useMemo(
    () => filterStockItems(stockItems, { zone: effectiveZoneFilter, query }),
    [stockItems, effectiveZoneFilter, query]
  );

  return (
    <main className={styles.page}>
      <section className={styles.header}>
        <div>
          <h1 className={styles.title}>Mon stock cuisine</h1>
          <p className={styles.subtitle}>
            {stats.total === 0
              ? "Gérez vos ingrédients et vos zones de rangement."
              : `${stats.total} article${stats.total > 1 ? "s" : ""} en stock`}
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.cleanBtn}
            onClick={() => setZoneManagerOpen(true)}
          >
            ⚙ Zones
          </button>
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
            aria-selected={effectiveZoneFilter === "all"}
            className={`${styles.zonePill} ${effectiveZoneFilter === "all" ? styles.zonePillActive : ""}`}
            onClick={() => setZoneFilter("all")}
          >
            Toutes ({stats.total})
          </button>
          {zones.map((z) => (
            <button
              key={z.id}
              type="button"
              role="tab"
              aria-selected={effectiveZoneFilter === z.id}
              className={`${styles.zonePill} ${effectiveZoneFilter === z.id ? styles.zonePillActive : ""}`}
              onClick={() => setZoneFilter(z.id)}
            >
              {z.label} ({stats.byZone[z.id] || 0})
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
            Ajoutez vos ingrédients et organisez-les dans vos zones de rangement.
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
              zones={zones}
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
        zones={zones}
        defaultZone={effectiveZoneFilter === "all" ? zones[0]?.id : effectiveZoneFilter}
        onAdd={async (input) => {
          await addStockItem(input);
        }}
      />

      <ZoneManagerSheet
        open={zoneManagerOpen}
        onClose={() => setZoneManagerOpen(false)}
        zones={zones}
        stockItems={stockItems}
        onCreate={async (label) => {
          await createZone(label);
        }}
        onRename={renameZone}
        onReorder={reorderZones}
        onDelete={deleteZone}
      />
    </main>
  );
}
