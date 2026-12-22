import { formatFrenchDate } from "../../../components/ui/DatePickerPopover";
import { ChevronRightIcon } from "../../../components/ui/Icons";
import { SmartImage } from "../../../components/ui/SmartImage";
import { STOCK_ZONES, type StockItem } from "../../../domain/models/stock";
import { getExpiryInfo } from "../../../domain/services/stockService";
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
  const formattedQty = `${Number(item.qty.toFixed(2)).toLocaleString("fr-FR")} ${item.unit}`;

  const metaParts = [formattedQty];
  if (showZone) metaParts.push(zoneLabel);
  if (formattedDate) metaParts.push(formattedDate);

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
