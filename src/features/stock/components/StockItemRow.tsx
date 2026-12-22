import { formatFrenchDate } from "../../../components/ui/DatePickerPopover";
import { ChevronRightIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import { STOCK_ZONES, type StockItem } from "../../../domain/models/stock";
import {
  formatStockQty,
  getExpiryInfo,
  getStockFillRatio,
  getStockFillTier,
  isMeasurableStockUnit,
} from "../../../domain/services/stockService";
import styles from "./StockItemRow.module.css";

interface StockItemRowProps {
  item: StockItem;
  readOnly?: boolean;
  showZone?: boolean;
  onEdit: (item: StockItem) => void;
}

export function StockItemRow({
  item,
  readOnly = false,
  showZone = false,
  onEdit,
}: StockItemRowProps) {
  const expiry = getExpiryInfo(item.expiresAt);
  const zoneLabel = STOCK_ZONES.find((z) => z.value === item.zone)?.label ?? item.zone;
  const formattedDate = formatFrenchDate(item.expiresAt);
  const formattedQty = formatStockQty(item.qty, item.unit);

  const metaParts = [formattedQty];
  if (showZone) metaParts.push(zoneLabel);
  if (formattedDate) metaParts.push(formattedDate);

  const fillRatio = isMeasurableStockUnit(item.unit)
    ? getStockFillRatio(item.qty, item.initialQty)
    : null;
  const showFillBar = fillRatio !== null && fillRatio < 1;
  const fillPercent = fillRatio !== null ? Math.round(fillRatio * 100) : 100;
  const fillTier = fillRatio !== null ? getStockFillTier(fillRatio) : "full";

  return (
    <button
      type="button"
      className={styles.rowBtn}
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
        <span className={styles.name}>{item.name}</span>
        <span className={styles.metaLine}>{metaParts.join(" · ")}</span>
        {showFillBar ? (
          <span
            className={styles.fillTrack}
            role="progressbar"
            aria-label="Niveau restant"
            aria-valuenow={fillPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span
              className={`${styles.fillBar} ${styles[`fillBar_${fillTier}`]}`}
              style={{ transform: `scaleX(${fillRatio})` }}
            />
          </span>
        ) : null}
      </div>

      <div className={styles.trailing}>
        {expiry.level !== "none" ? (
          <span className={`${styles.dlcBadge} ${styles[`dlc_${expiry.level}`]}`}>
            {expiry.label}
          </span>
        ) : null}
        {!readOnly ? <ChevronRightIcon className={styles.chevron} /> : null}
      </div>
    </button>
  );
}
