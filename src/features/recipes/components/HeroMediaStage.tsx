import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { SmartImage } from "../../../components/ui/SmartImage";
import type { Recipe, RecipeConstituent } from "../../../domain/models/recipe";
import { formatIngredientQty } from "../../../domain/services/quantityFormatter";
import styles from "./HeroMediaStage.module.css";

export interface HeroMediaStageHandle {
  seekToTime: (seconds: number) => void;
}

interface HeroMediaStageProps {
  recipe: Recipe;
  covers: number;
  playingVideo: boolean;
  activeStepIndex: number;
  onStartVideo: () => void;
  onCloseVideo: () => void;
  onActiveStepChange: (stepIndex: number) => void;
  onBack: () => void;
}

export const HeroMediaStage = forwardRef<HeroMediaStageHandle, HeroMediaStageProps>(
  function HeroMediaStage(
    {
      recipe,
      covers,
      playingVideo,
      activeStepIndex,
      onStartVideo,
      onCloseVideo,
      onActiveStepChange,
      onBack,
    },
    ref
  ) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const pendingSeekRef = useRef<number | null>(null);
    const [videoSrc, setVideoSrc] = useState(recipe.video || recipe.remoteVideoUrl || "");
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);

    useEffect(() => {
      setVideoSrc(recipe.video || recipe.remoteVideoUrl || "");
      setCurrentTime(0);
      setDuration(0);
      pendingSeekRef.current = null;
    }, [recipe.id, recipe.video, recipe.remoteVideoUrl]);

    const stepTimecodes = useMemo(
      () =>
        (recipe.directions || []).map((d) =>
          d.videoTimecodeStart != null ? Number(d.videoTimecodeStart) : null
        ),
      [recipe.directions]
    );

    const findStepAtTime = useCallback(
      (t: number) => {
        let idx = -1;
        for (let i = 0; i < stepTimecodes.length; i++) {
          const tc = stepTimecodes[i];
          if (tc != null && t >= tc - 0.15) idx = i;
        }
        return idx;
      },
      [stepTimecodes]
    );

    const syncFromVideo = useCallback(
      (videoEl: HTMLVideoElement | null) => {
        if (!videoEl) return;
        const t = videoEl.currentTime || 0;
        const dur = videoEl.duration || 0;
        setCurrentTime(t);
        setDuration(dur);
        onActiveStepChange(findStepAtTime(t));
      },
      [findStepAtTime, onActiveStepChange]
    );

    const applySeek = useCallback(
      (seconds: number) => {
        const videoEl = videoRef.current;
        if (!videoEl) {
          pendingSeekRef.current = seconds;
          return;
        }
        videoEl.currentTime = seconds;
        void videoEl.play().catch(() => {});
        syncFromVideo(videoEl);
      },
      [syncFromVideo]
    );

    useImperativeHandle(
      ref,
      () => ({
        seekToTime(seconds: number) {
          if (!playingVideo) {
            pendingSeekRef.current = seconds;
            onStartVideo();
          } else {
            applySeek(seconds);
          }
        },
      }),
      [playingVideo, onStartVideo, applySeek]
    );

    const seekToStep = useCallback(
      (idx: number) => {
        const target =
          idx < 0 ? 0 : (recipe.directions[idx]?.videoTimecodeStart ?? 0);
        applySeek(target);
      },
      [recipe.directions, applySeek]
    );

    const hasVideo = Boolean(recipe.video || recipe.remoteVideoUrl);
    const totalSegments = (recipe.directions?.length || 0) + 1;
    const segStarts = useMemo(
      () => [0, ...stepTimecodes.filter((x): x is number => x != null)],
      [stepTimecodes]
    );

    const stageCaptionItems = useMemo(() => {
      const byId = new Map((recipe.constituents || []).map((c) => [c.id, c]));
      if (activeStepIndex < 0) {
        return {
          label: "Assurez-vous de bien avoir tous vos ingrédients.",
          items: recipe.constituents || [],
        };
      }
      const step = recipe.directions[activeStepIndex];
      const items: Array<
        Pick<RecipeConstituent, "id" | "name" | "imageUrl" | "remoteImageUrl" | "quantityPerCover" | "unit" | "isOptional">
      > = (step?.involvedIngredients || []).map((ing) => {
        const full = byId.get(ing.id);
        return (
          full || {
            id: ing.id,
            name: ing.name,
            imageUrl: ing.imageUrl,
            remoteImageUrl: ing.remoteImageUrl,
            quantityPerCover: 0,
            isOptional: false,
            unit: null,
          }
        );
      });
      return {
        label: `Étape ${activeStepIndex + 1} — ${step?.label || ""}`,
        items,
      };
    }, [activeStepIndex, recipe.constituents, recipe.directions]);

    return (
      <div className={`${styles.hero} ${playingVideo ? styles.heroPlaying : ""}`}>
        <button type="button" className={styles.backFab} onClick={onBack}>
          ← Retour
        </button>

        <div className={`${styles.heroBanner} ${playingVideo ? styles.heroBannerPlaying : ""}`}>
          {playingVideo && hasVideo ? (
            <div className={styles.videoStage}>
              <button
                type="button"
                className={styles.stageClose}
                aria-label="Fermer la vidéo"
                onClick={onCloseVideo}
              >
                ✕
              </button>

              <div className={styles.videoRow}>
                <button
                  type="button"
                  className={`${styles.stepArrow} ${styles.stepArrowPrev}`}
                  aria-label="Étape précédente"
                  disabled={activeStepIndex < 0}
                  onClick={() => seekToStep(Math.max(-1, activeStepIndex - 1))}
                >
                  ‹
                </button>

                <div className={styles.videoBox}>
                  <video
                    ref={videoRef}
                    controls
                    autoPlay
                    playsInline
                    poster={recipe.image || recipe.remoteImageUrl}
                    src={videoSrc}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      if (pendingSeekRef.current != null) {
                        v.currentTime = pendingSeekRef.current;
                        pendingSeekRef.current = null;
                        void v.play().catch(() => {});
                      }
                      syncFromVideo(v);
                    }}
                    onTimeUpdate={(e) => syncFromVideo(e.currentTarget)}
                    onError={() => {
                      if (recipe.remoteVideoUrl && videoSrc !== recipe.remoteVideoUrl) {
                        setVideoSrc(recipe.remoteVideoUrl);
                      }
                    }}
                  />
                </div>

                <button
                  type="button"
                  className={`${styles.stepArrow} ${styles.stepArrowNext}`}
                  aria-label="Étape suivante"
                  disabled={activeStepIndex >= (recipe.directions?.length || 0) - 1}
                  onClick={() =>
                    seekToStep(Math.min((recipe.directions?.length || 1) - 1, activeStepIndex + 1))
                  }
                >
                  ›
                </button>
              </div>

              <div className={styles.segments}>
                {Array.from({ length: totalSegments }).map((_, idx) => {
                  const start = segStarts[idx] ?? 0;
                  const end = segStarts[idx + 1] ?? (duration || start + 5);
                  const isDone = currentTime >= end && idx < totalSegments - 1;
                  const isActive = !isDone && currentTime >= start;
                  const pct = isDone
                    ? 100
                    : isActive && end > start
                      ? Math.min(100, Math.max(0, ((currentTime - start) / (end - start)) * 100))
                      : 0;

                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`${styles.seg} ${isDone ? styles.segDone : ""} ${isActive ? styles.segActive : ""}`}
                      aria-label={`Aller à l'étape ${idx}`}
                      onClick={() => seekToStep(idx - 1)}
                    >
                      <div className={styles.segFill} style={{ width: `${pct}%` }} />
                    </button>
                  );
                })}
              </div>

              <div className={styles.stageCaption}>
                <p className={styles.stageStepLabel}>{stageCaptionItems.label}</p>
                <div className={styles.stageIngs}>
                  {stageCaptionItems.items.map((c, idx) => {
                    const qty = c.quantityPerCover
                      ? formatIngredientQty(c as RecipeConstituent, covers)
                      : "";
                    return (
                      <div key={`${c.id || c.name}-${idx}`} className={styles.stageIng}>
                        {c.imageUrl || c.remoteImageUrl ? (
                          <div className={styles.stageIngThumbWrap}>
                            <SmartImage
                              src={c.imageUrl}
                              fallbackSrc={c.remoteImageUrl}
                              alt=""
                              className={styles.stageIngImg}
                            />
                            {c.isOptional ? (
                              <span className={styles.stageOptPill}>Facultatif</span>
                            ) : null}
                          </div>
                        ) : null}
                        <div className={styles.stageIngMeta}>
                          {qty ? <strong>{qty}</strong> : null}
                          <span>{c.name}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.heroMedia}>
              <SmartImage
                src={recipe.image}
                fallbackSrc={recipe.remoteImageUrl}
                alt={recipe.title}
                className={styles.heroCircle}
                loading="eager"
              />
              {hasVideo ? (
                <button
                  type="button"
                  className={styles.playBtn}
                  aria-label="Lire la vidéo"
                  onClick={() => {
                    pendingSeekRef.current = null;
                    onStartVideo();
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    );
  }
);
