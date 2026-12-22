import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronsUpDownIcon } from "./Icons";
import styles from "./SelectDropdown.module.css";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectDropdownProps<T extends string> {
  id?: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  align?: "left" | "right";
  fullWidth?: boolean;
  variant?: "default" | "inline";
}

export function SelectDropdown<T extends string>({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  align = "right",
  fullWidth = false,
  variant = "default",
}: SelectDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value) ?? options[0];

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const trigger = triggerRef.current;
    // Portal into enclosing <dialog> so top-layer stacking works inside showModal().
    const dialog = trigger.closest("dialog");
    setPortalTarget(dialog ?? document.body);

    const rect = trigger.getBoundingClientRect();
    const minMenuWidth = fullWidth ? rect.width : variant === "inline" ? 136 : 196;
    const width = Math.max(minMenuWidth, rect.width);
    const estHeight = Math.min(240, options.length * 46 + 16);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(240, openUpward ? spaceAbove : spaceBelow));
    const rawLeft = align === "left" ? rect.left : rect.right - width;
    const vpLeft = Math.max(8, Math.min(rawLeft, window.innerWidth - width - 8));
    const vpTop = openUpward
      ? Math.max(8, rect.top - Math.min(estHeight, maxHeight) - 8)
      : rect.bottom + 8;

    // A transformed <dialog> creates a containing block for position: fixed children.
    const hasContainingTransform = Boolean(
      dialog &&
        typeof window.getComputedStyle === "function" &&
        window.getComputedStyle(dialog).transform !== "none"
    );
    const containerRect =
      hasContainingTransform && dialog ? dialog.getBoundingClientRect() : null;
    const top = vpTop - (containerRect?.top ?? 0);
    const left = vpLeft - (containerRect?.left ?? 0);

    setMenuStyle({
      top,
      left,
      minWidth: width,
      maxHeight,
      transformOrigin: `${openUpward ? "bottom" : "top"} ${align === "left" ? "left" : "right"}`,
    });
  }, [open, align, fullWidth, variant, options.length]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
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

    function handleScroll(event: Event) {
      const target = event.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleResize() {
      setOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function handleSelect(nextValue: T) {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const menu = open ? (
    <div
      ref={menuRef}
      id={listboxId}
      role="listbox"
      aria-label={ariaLabel}
      className={styles.menu}
      style={menuStyle ?? undefined}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={`${styles.option} ${isSelected ? styles.optionSelected : ""}`}
            onClick={() => handleSelect(option.value)}
          >
            <span>{option.label}</span>
            {isSelected ? <CheckIcon className={styles.checkIcon} /> : null}
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div
      className={`${styles.root} ${fullWidth ? styles.rootFullWidth : ""} ${
        variant === "inline" ? styles.rootInline : ""
      }`}
      ref={rootRef}
    >
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`${styles.trigger} ${fullWidth ? styles.triggerFullWidth : ""} ${
          variant === "inline" ? styles.triggerInline : ""
        } ${open ? styles.triggerOpen : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={styles.triggerLabel}>{selectedOption?.label}</span>
        <ChevronsUpDownIcon className={styles.chevron} />
      </button>

      {menu && (portalTarget ? createPortal(menu, portalTarget) : menu)}
    </div>
  );
}
