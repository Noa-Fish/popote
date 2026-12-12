import { SmartImage } from "../../../components/ui/SmartImage";
import type {
  StockItem,
  StockZone,
  StorageZone,
  UpdateStockInput,
} from "../../../domain/models/stock";
import { getExpiryInfo } from "../../../domain/services/stockService";
import styles from "./StockItemRow.module.css";

interface StockItemRowProps {
  item: StockItem;
  zones: StorageZone[];
  onUpdate: (uid: string, patch: UpdateStockInput) => Promise<void>;
  onRemove: (uid: string) => Promise<void>;
}

function getStepDelta(unit: string): number {
  const norm = unit.toLowerCase();
  if (norm === "g" || norm === "ml") return 50;
  if (norm === "cl") return 10;
  if (norm === "kg" || norm === "l") return 0.5;
  return 1;
}

export function StockItemRow({ item, zones, onUpdate, onRemove }: StockItemRowProps) {
  const expiry = getExpiryInfo(item.expiresAt);
  const step = getStepDelta(item.unit);

  return (
    <article className={styles.card}>
      <div className={styles.main}>
        {item.imageUrl ? (
          <SmartImage src={item.imageUrl} alt="" className={styles.thumb} />
        ) : (
          <div className={styles.thumbFallback} aria-hidden="true">
            {item.name.slice(0, 1).toUpperCase()}
          </div>
        )}

        <div className={styles.info}>
          <div className={styles.titleRow}>
            <h3 className={styles.name}>{item.name}</h3>
            <span className={`${styles.dlcBadge} ${styles[`dlc_${expiry.level}`]}`}>
              {expiry.label}
            </span>
          </div>

          <div className={styles.metaRow}>
            <select
              aria-label={`Zone de rangement pour ${item.name}`}
              className={styles.zoneSelect}
              value={item.zone}
              onChange={(e) =>
                void onUpdate(item.uid, { zone: e.target.value as StockZone })
              }
            >
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label={`Date limite pour ${item.name}`}
              className={styles.dateInput}
              value={item.expiresAt}
              onChange={(e) => void onUpdate(item.uid, { expiresAt: e.target.value })}
            />
          </div>
        </div>
      </div>

      <div className={styles.actions}>
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.stepBtn}
            aria-label={`Diminuer ${item.name}`}
            onClick={() => void onUpdate(item.uid, { qty: Math.max(0, item.qty - step) })}
          >
            −
          </button>
          <span className={styles.qtyText}>
            {Number(item.qty.toFixed(2)).toLocaleString("fr-FR")} {item.unit}
          </span>
          <button
            type="button"
            className={styles.stepBtn}
            aria-label={`Augmenter ${item.name}`}
            onClick={() => void onUpdate(item.uid, { qty: item.qty + step })}
          >
            +
          </button>
        </div>

        <button
          type="button"
          className={styles.deleteBtn}
          aria-label={`Supprimer ${item.name}`}
          onClick={() => void onRemove(item.uid)}
        >
          ✕
        </button>
      </div>
    </article>
  );
}
