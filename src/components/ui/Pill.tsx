import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Pill.module.css";

interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  coralActive?: boolean;
  iconOnly?: boolean;
  hasAccent?: boolean;
  children: ReactNode;
}

export function Pill({
  active = false,
  coralActive = false,
  iconOnly = false,
  hasAccent = false,
  className,
  type = "button",
  children,
  ...rest
}: PillProps) {
  const classes = [
    styles.pill,
    active && !coralActive ? styles.active : "",
    coralActive ? styles.coralActive : "",
    iconOnly ? styles.iconOnly : "",
    hasAccent ? styles.hasAccent : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
