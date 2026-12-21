import { useEffect, useState } from "react";
import styles from "./SmartImage.module.css";

interface SmartImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
  width?: number;
  height?: number;
}

export function SmartImage({
  src,
  fallbackSrc,
  alt,
  className,
  loading = "lazy",
  fetchPriority,
  width,
  height,
}: SmartImageProps) {
  const initialSrc = src || fallbackSrc || "";
  const [currentSrc, setCurrentSrc] = useState(initialSrc);
  const [failed, setFailed] = useState(!initialSrc);

  useEffect(() => {
    const next = src || fallbackSrc || "";
    setCurrentSrc(next);
    setFailed(!next);
  }, [src, fallbackSrc]);

  if (failed || !currentSrc) {
    return (
      <div className={`${styles.placeholder} ${className ?? ""}`} aria-hidden={alt === ""}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4.5" strokeDasharray="2 2" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      loading={loading}
      fetchPriority={fetchPriority}
      width={width}
      height={height}
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}
