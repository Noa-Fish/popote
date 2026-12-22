import { useEffect, useRef, useState, type CSSProperties } from "react";
import { HeartIcon } from "./Icons";
import styles from "./FavoriteHeart.module.css";

interface FavoriteHeartProps {
  filled: boolean;
  className?: string;
}

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300] as const;

export function FavoriteHeart({ filled, className }: FavoriteHeartProps) {
  const prevFilledRef = useRef(filled);
  const [burstId, setBurstId] = useState(0);

  useEffect(() => {
    if (!prevFilledRef.current && filled) {
      setBurstId((n) => n + 1);
    }
    prevFilledRef.current = filled;
  }, [filled]);

  const showBurst = filled && burstId > 0;

  return (
    <span className={`${styles.root} ${className ?? ""}`}>
      {showBurst ? (
        <span
          key={burstId}
          className={styles.burst}
          data-burst="true"
          aria-hidden="true"
        >
          <span className={styles.ring} />
          {SPARK_ANGLES.map((angle, idx) => (
            <span
              key={angle}
              className={`${styles.spark} ${idx % 2 === 1 ? styles.sparkGold : ""}`}
              style={{ "--angle": `${angle}deg` } as CSSProperties}
            />
          ))}
        </span>
      ) : null}

      <span
        key={showBurst ? `pop-${burstId}` : "idle"}
        className={`${styles.icon} ${showBurst ? styles.iconPop : ""}`}
      >
        <HeartIcon filled={filled} />
      </span>
    </span>
  );
}
