import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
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

type StageSlideItem = Pick<
  RecipeConstituent,
  "id" | "name" | "imageUrl" | "remoteImageUrl" | "quantityPerCover" | "unit" | "isOptional"
>;

interface StageSlide {
  stepIndex: number;
  label: string;
  items: StageSlideItem[];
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
    const stageRef = useRef<HTMLDivElement | null>(null);
    const segmentsRef = useRef<HTMLDivElement | null>(null);
    const measureRef = useRef<HTMLDivElement | null>(null);
    const pendingSeekRef = useRef<number | null>(null);

    const [videoSrc, setVideoSrc] = useState(recipe.video || recipe.remoteVideoUrl || "");
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [stageMetrics, setStageMetrics] = useState<{
      captionH: number;
      videoMaxH: number | null;
    } | null>(null);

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

    // Precompute every slide (intro + all steps) so we can measure the maximum
    // caption height across the entire recipe and lock the video position/size.
    const allStageSlides = useMemo<StageSlide[]>(() => {
      const byId = new Map((recipe.constituents || []).map((c) => [c.id, c]));
      const slides: StageSlide[] = [
        {
          stepIndex: -1,
          label: "Assurez-vous de bien avoir tous vos ingrédients.",
          items: recipe.constituents || [],
        },
      ];

      (recipe.directions || []).forEach((step, idx) => {
        const items: StageSlideItem[] = (step?.involvedIngredients || []).map((ing) => {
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
        slides.push({
          stepIndex: idx,
          label: `Étape ${idx + 1} — ${step?.label || ""}`,
          items,
        });
      });

      return slides;
    }, [recipe.constituents, recipe.directions]);

    const activeSlide = useMemo(
      () => allStageSlides.find((s) => s.stepIndex === activeStepIndex) ?? allStageSlides[0],
      [allStageSlides, activeStepIndex]
    );

    useLayoutEffect(() => {
      if (!playingVideo || !hasVideo) {
        setStageMetrics(null);
        return;
      }

      const stageEl = stageRef.current;
      const measureEl = measureRef.current;
      if (!stageEl || !measureEl) return;

      const compute = () => {
        const maxSlideH = measureEl.offsetHeight;
        if (maxSlideH <= 0) return;

        const isDesktop = typeof window !== "undefined" && window.innerWidth >= 900;
        const stageH = stageEl.clientHeight;
        const segmentsH = segmentsRef.current?.offsetHeight ?? 26;

        if (isDesktop && stageH > 0) {
          const lockedCaptionH = Math.min(maxSlideH, Math.round(stageH * 0.46));
          const videoMaxH = Math.max(180, stageH - lockedCaptionH - segmentsH);
          setStageMetrics((prev) =>
            prev?.captionH === lockedCaptionH && prev?.videoMaxH === videoMaxH
              ? prev
              : { captionH: lockedCaptionH, videoMaxH }
          );
        } else {
          const vh = typeof window !== "undefined" ? window.innerHeight || 700 : 700;
          const lockedCaptionH = Math.min(maxSlideH, Math.round(vh * 0.34));
          setStageMetrics((prev) =>
            prev?.captionH === lockedCaptionH && prev?.videoMaxH === null
              ? prev
              : { captionH: lockedCaptionH, videoMaxH: null }
          );
        }
      };

      compute();

      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => compute());
        ro.observe(stageEl);
        ro.observe(measureEl);
        return () => ro.disconnect();
      }

      if (typeof window !== "undefined") {
        window.addEventListener("resize", compute);
        return () => window.removeEventListener("resize", compute);
      }
    }, [playingVideo, hasVideo, allStageSlides, covers]);

    const stageStyle = useMemo(() => {
      if (!stageMetrics) return undefined;
      return {
        "--locked-caption-h": `${stageMetrics.captionH}px`,
        ...(stageMetrics.videoMaxH != null
          ? { "--video-max-h": `${stageMetrics.videoMaxH}px` }
          : {}),
      } as CSSProperties;
    }, [stageMetrics]);

    const renderSlideItems = (items: StageSlideItem[], withImages: boolean) =>
      items.map((c, idx) => {
        const qty = c.quantityPerCover
          ? formatIngredientQty(c as RecipeConstituent, covers)
          : "";
        return (
          <div key={`${c.id || c.name}-${idx}`} className={styles.stageIng}>
            {c.imageUrl || c.remoteImageUrl ? (
              <div className={styles.stageIngThumbWrap}>
                {withImages ? (
                  <SmartImage
                    src={c.imageUrl}
                    fallbackSrc={c.remoteImageUrl}
                    alt=""
                    className={styles.stageIngImg}
                  />
                ) : (
                  <div className={styles.stageIngImg} />
                )}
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
      });

    return (
      <div className={`${styles.hero} ${playingVideo ? styles.heroPlaying : ""}`}>
        <button type="button" className={styles.backFab} onClick={onBack}>
          ← Retour
        </button>

        <div className={`${styles.heroBanner} ${playingVideo ? styles.heroBannerPlaying : ""}`}>
          {playingVideo && hasVideo ? (
            <div ref={stageRef} className={styles.videoStage} style={stageStyle}>
              <button
                type="button"
                className={styles.stageClose}
                aria-label="Fermer la vidéo"
                onClick={onCloseVideo}
              >
                ✕
              </button>

              <div className={styles.videoUpperZone}>
                <div className={styles.videoCenterArea}>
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
                        seekToStep(
                          Math.min((recipe.directions?.length || 1) - 1, activeStepIndex + 1)
                        )
                      }
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div ref={segmentsRef} className={styles.segments}>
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
              </div>

              <div className={styles.stageCaptionSection}>
                <div ref={measureRef} className={styles.stageMeasureWrap} aria-hidden="true">
                  {allStageSlides.map((slide) => (
                    <div
                      key={slide.stepIndex}
                      className={`${styles.stageMeasureSlide} ${styles.stageCaption}`}
                    >
                      <p className={styles.stageStepLabel}>{slide.label}</p>
                      <div className={styles.stageIngs}>
                        {renderSlideItems(slide.items, false)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className={styles.stageCaption}>
                  <p className={styles.stageStepLabel}>{activeSlide.label}</p>
                  <div className={styles.stageIngs}>
                    {renderSlideItems(activeSlide.items, true)}
                  </div>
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
