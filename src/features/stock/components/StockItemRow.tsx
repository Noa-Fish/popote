import { DatePickerPopover, type DatePreset } from "../../../components/ui/DatePickerPopover";
import { SmartImage } from "../../../components/ui/SmartImage";
import {
  STOCK_ZONES,
  type StockItem,
  type StockZone,
  type UpdateStockInput,
} from "../../../domain/models/stock";
import { getExpiryInfo } from "../../../domain/services/stockService";
import styles from "./StockItemRow.module.css";

const DLC_PRESETS: readonly DatePreset[] = [
  { label: "+3 j", days: 3 },
  { label: "+7 j", days: 7 },
  { label: "+14 j", days: 14 },
  { label: "+1 mois", days: 30 },
];

interface StockItemRowProps {
  item: StockItem;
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

export function StockItemRow({ item, onUpdate, onRemove }: StockItemRowProps) {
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
              {STOCK_ZONES.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </select>

            <div className={styles.dateWrap}>
              <DatePickerPopover
                value={item.expiresAt}
                onChange={(nextIso) => void onUpdate(item.uid, { expiresAt: nextIso })}
                ariaLabel={`Date limite pour ${item.name}`}
                placeholder="Sans DLC"
                presets={DLC_PRESETS}
                placement="bottom"
              />
            </div>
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
