import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarIcon } from "./Icons";
import styles from "./DatePickerPopover.module.css";

export interface DatePreset {
  label: string;
  days: number;
}

interface DatePickerPopoverProps {
  id?: string;
  value: string;
  onChange: (nextIso: string) => void;
  ariaLabel: string;
  placeholder?: string;
  presets?: readonly DatePreset[];
  placement?: "bottom" | "top" | "inline";
  align?: "left" | "right";
}

const WEEKDAYS = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"] as const;

function parseLocalIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) return null;
  return d;
}

function toLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatFrenchDate(iso: string): string {
  const d = parseLocalIso(iso);
  if (!d) return "";
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMonthHeading(date: Date): string {
  const label = date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function addLocalDays(base: Date, days: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toLocalIso(d);
}

export interface CalendarGridProps {
  value: string;
  onSelect: (nextIso: string) => void;
  presets?: readonly DatePreset[];
  className?: string;
}

export function CalendarGrid({ value, onSelect, presets, className }: CalendarGridProps) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayIso = useMemo(() => toLocalIso(today), [today]);

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const parsed = parseLocalIso(value);
    const ref = parsed ?? today;
    return new Date(ref.getFullYear(), ref.getMonth(), 1);
  });

  useEffect(() => {
    const parsed = parseLocalIso(value);
    const ref = parsed ?? today;
    setViewMonth(new Date(ref.getFullYear(), ref.getMonth(), 1));
  }, [value, today]);

  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: ({ iso: string; day: number } | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: toLocalIso(new Date(year, month, d)),
        day: d,
      });
    }
    return cells;
  }, [viewMonth]);

  return (
    <div className={className}>
      <div className={styles.header}>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Mois précédent"
          onClick={() =>
            setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
          }
        >
          ‹
        </button>
        <strong className={styles.monthTitle}>{formatMonthHeading(viewMonth)}</strong>
        <button
          type="button"
          className={styles.navBtn}
          aria-label="Mois suivant"
          onClick={() =>
            setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
          }
        >
          ›
        </button>
      </div>

      <div className={styles.weekdays} aria-hidden="true">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className={styles.weekday}>
            {wd}
          </span>
        ))}
      </div>

      <div className={styles.grid}>
        {calendarCells.map((cell, idx) => {
          if (!cell) {
            return <span key={`empty-${idx}`} className={styles.emptyCell} />;
          }
          const isSelected = cell.iso === value;
          const isToday = cell.iso === todayIso;
          return (
            <button
              key={cell.iso}
              type="button"
              className={[
                styles.dayBtn,
                isToday ? styles.dayToday : "",
                isSelected ? styles.daySelected : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={formatFrenchDate(cell.iso)}
              aria-pressed={isSelected}
              onClick={() => onSelect(cell.iso)}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      {presets && presets.length > 0 ? (
        <div className={styles.presets}>
          {presets.map((preset) => {
            const target = addLocalDays(today, preset.days);
            return (
              <button
                key={preset.label}
                type="button"
                className={`${styles.presetBtn} ${value === target ? styles.presetBtnActive : ""}`}
                onClick={() => onSelect(target)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.footerBtn}
          onClick={() => onSelect(todayIso)}
        >
          Aujourd&apos;hui
        </button>
        <button
          type="button"
          className={`${styles.footerBtn} ${styles.clearBtn}`}
          onClick={() => onSelect("")}
        >
          Effacer
        </button>
      </div>
    </div>
  );
}

export function DatePickerPopover({
  id,
  value,
  onChange,
  ariaLabel,
  placeholder = "Choisir une date…",
  presets,
  placement = "bottom",
  align = "left",
}: DatePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const dialogId = useId();

  useEffect(() => {
    if (!open) return;
    if (placement === "inline") {
      popoverRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  }, [open, placement]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const formattedValue = formatFrenchDate(value);

  function selectDate(iso: string) {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const popoverClasses = [
    styles.popover,
    placement === "inline"
      ? styles.popoverInline
      : placement === "top"
        ? styles.popoverTop
        : styles.popoverBottom,
    placement !== "inline" ? (align === "right" ? styles.popoverRight : styles.popoverLeft) : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${!formattedValue ? styles.triggerPlaceholder : ""}`}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={dialogId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <CalendarIcon className={styles.calIcon} />
        <span className={styles.triggerText}>{formattedValue || placeholder}</span>
      </button>

      {open ? (
        <div
          ref={popoverRef}
          id={dialogId}
          role="dialog"
          aria-label={ariaLabel}
          className={popoverClasses}
        >
          <CalendarGrid value={value} onSelect={selectDate} presets={presets} />
        </div>
      ) : null}
    </div>
  );
}
