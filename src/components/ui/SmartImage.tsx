import { useEffect, useState } from "react";
import styles from "./SmartImage.module.css";

interface SmartImageProps {
  src?: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}

export function SmartImage({
  src,
  fallbackSrc,
  alt,
  className,
  loading = "lazy",
}: SmartImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc || "");

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc || "");
  }, [src, fallbackSrc]);

  if (!currentSrc) {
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
      onError={() => {
        setCurrentSrc(fallbackSrc && currentSrc !== fallbackSrc ? fallbackSrc : "");
      }}
    />
  );
}
