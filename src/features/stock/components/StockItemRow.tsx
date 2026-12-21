import { formatFrenchDate } from "../../../components/ui/DatePickerPopover";
import { SmartImage } from "../../../components/ui/SmartImage";
import {
  STOCK_ZONES,
  type StockItem,
  type UpdateStockInput,
} from "../../../domain/models/stock";
import { getExpiryInfo } from "../../../domain/services/stockService";
import styles from "./StockItemRow.module.css";

interface StockItemRowProps {
  item: StockItem;
  readOnly?: boolean;
  onUpdate: (uid: string, patch: UpdateStockInput) => Promise<void>;
  onEdit: (item: StockItem) => void;
}

function getStepDelta(unit: string): number {
  const norm = unit.toLowerCase();
  if (norm === "g" || norm === "ml") return 50;
  if (norm === "cl") return 10;
  if (norm === "kg" || norm === "l") return 0.5;
  return 1;
}

export function StockItemRow({
  item,
  readOnly = false,
  onUpdate,
  onEdit,
}: StockItemRowProps) {
  const expiry = getExpiryInfo(item.expiresAt);
  const step = getStepDelta(item.unit);
  const zoneLabel = STOCK_ZONES.find((z) => z.value === item.zone)?.label ?? item.zone;
  const formattedDate = formatFrenchDate(item.expiresAt);

  return (
    <article className={styles.card}>
      <button
        type="button"
        className={styles.mainBtn}
        disabled={readOnly}
        onClick={() => onEdit(item)}
        aria-label={`Modifier ${item.name}`}
      >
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
            {expiry.level !== "none" ? (
              <span className={`${styles.dlcBadge} ${styles[`dlc_${expiry.level}`]}`}>
                {expiry.label}
              </span>
            ) : null}
          </div>

          <span className={styles.metaLine}>
            {zoneLabel} · {formattedDate || "Sans DLC"}
          </span>
        </div>
      </button>

      <div className={styles.stepper}>
        <button
          type="button"
          className={styles.stepBtn}
          aria-label={`Diminuer ${item.name}`}
          disabled={readOnly}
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
          disabled={readOnly}
          onClick={() => void onUpdate(item.uid, { qty: item.qty + step })}
        >
          +
        </button>
      </div>
    </article>
  );
}
