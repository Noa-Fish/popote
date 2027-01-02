import { useEffect, useRef, useState } from "react";
import { isPopoteMediaUrl } from "../../domain/services/recipeMedia";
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
  skeletonShape?: "circle" | "rounded" | "none";
  skeletonTone?: "default" | "onColor";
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
  skeletonShape = "rounded",
  skeletonTone = "default",
}: SmartImageProps) {
  const initialSrc = src || fallbackSrc || "";
  const [currentSrc, setCurrentSrc] = useState(initialSrc);
  const [failed, setFailed] = useState(!initialSrc);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const next = src || fallbackSrc || "";
    setCurrentSrc(next);
    setFailed(!next);
  }, [src, fallbackSrc]);

  useEffect(() => {
    if (!currentSrc) {
      setLoaded(false);
      return;
    }
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [currentSrc]);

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

  const showShimmer = !loaded && skeletonShape !== "none";
  const imgClasses = [
    className,
    showShimmer ? styles.imgLoading : styles.imgLoaded,
    showShimmer && skeletonShape === "circle" ? styles.imgLoadingCircle : "",
    showShimmer && skeletonShape === "rounded" ? styles.imgLoadingRounded : "",
    showShimmer && skeletonTone === "onColor" ? styles.imgLoadingOnColor : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <img
      ref={imgRef}
      src={currentSrc}
      alt={alt}
      className={imgClasses}
      loading={loading}
      decoding="async"
      crossOrigin={isPopoteMediaUrl(currentSrc) ? "anonymous" : undefined}
      fetchPriority={fetchPriority}
      width={width}
      height={height}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setLoaded(false);
          setCurrentSrc(fallbackSrc);
        } else {
          setFailed(true);
        }
      }}
    />
  );
}
