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

export const MAX_STEP_REPLAYS = 5;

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
    // Track step-loop state via refs so rAF / media callbacks stay synchronous and race-free
    const replaysRef = useRef(0);
    const isLoopSeekingRef = useRef(false);
    const pausedAtStepEndRef = useRef(false);
    const activeStepRef = useRef(activeStepIndex);
    activeStepRef.current = activeStepIndex;

    const defaultVideoUrl = recipe.video || recipe.remoteVideoUrl || "";
    const hasVideo = Boolean(defaultVideoUrl);
    const directions = useMemo(() => recipe.directions || [], [recipe.directions]);
    const [videoSrc, setVideoSrc] = useState(defaultVideoUrl);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [stageMetrics, setStageMetrics] = useState<{
      captionH: number;
      videoMaxH: number | null;
    } | null>(null);

    useEffect(() => {
      setVideoSrc(defaultVideoUrl);
      setCurrentTime(0);
      setDuration(0);
      pendingSeekRef.current = null;
      replaysRef.current = 0;
      isLoopSeekingRef.current = false;
      pausedAtStepEndRef.current = false;
    }, [recipe.id, defaultVideoUrl]);

    useEffect(() => {
      if (!playingVideo) {
        replaysRef.current = 0;
        isLoopSeekingRef.current = false;
        pausedAtStepEndRef.current = false;
      }
    }, [playingVideo]);

    const stepTimecodes = useMemo(
      () => directions.map((d) => (d.videoTimecodeStart != null ? Number(d.videoTimecodeStart) : null)),
      [directions]
    );

    const segments = useMemo(
      () => [
        { stepIdx: -1, start: 0 },
        ...directions.flatMap((d, idx) =>
          d.videoTimecodeStart != null
            ? [{ stepIdx: idx, start: Number(d.videoTimecodeStart) }]
            : []
        ),
      ],
      [directions]
    );

    const findStepAtTime = useCallback(
      (t: number) => {
        let idx = -1;
        for (const seg of segments) {
          if (seg.stepIdx >= 0 && t >= seg.start - 0.15) idx = seg.stepIdx;
        }
        return idx;
      },
      [segments]
    );

    const getStepBounds = useCallback(
      (stepIdx: number, videoDur: number): { start: number; end: number | null } => {
        const start = stepIdx < 0 ? 0 : (stepTimecodes[stepIdx] ?? 0);
        const nextIdx = stepIdx + 1;
        if (nextIdx >= 0 && nextIdx < stepTimecodes.length) {
          const nextTc = stepTimecodes[nextIdx];
          if (nextTc != null && nextTc > start) {
            return { start, end: nextTc };
          }
        }
        if (Number.isFinite(videoDur) && videoDur > start) {
          return { start, end: videoDur };
        }
        return { start, end: null };
      },
      [stepTimecodes]
    );

    const handleStepBoundaryReached = useCallback(
      (videoEl: HTMLVideoElement, start: number, end: number) => {
        if (isLoopSeekingRef.current || pausedAtStepEndRef.current) return;

        if (replaysRef.current < MAX_STEP_REPLAYS) {
          isLoopSeekingRef.current = true;
          replaysRef.current += 1;
          videoEl.currentTime = start;
          setCurrentTime(start);
          void videoEl.play().catch(() => {});
        } else {
          pausedAtStepEndRef.current = true;
          videoEl.pause();
          const holdTime = Math.max(start, end - 0.05);
          if (Math.abs((videoEl.currentTime || 0) - holdTime) > 0.05) {
            videoEl.currentTime = holdTime;
          }
          setCurrentTime(end);
        }
      },
      []
    );

    const checkVideoProgress = useCallback(
      (videoEl: HTMLVideoElement | null) => {
        if (!videoEl) return;
        const t = videoEl.currentTime || 0;
        const rawDur = videoEl.duration;
        const dur = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : duration;
        if (dur > 0 && dur !== duration) {
          setDuration(dur);
        }

        const { start, end } = getStepBounds(activeStepRef.current, dur);

        if (isLoopSeekingRef.current) {
          if (end == null || t < end - 0.2) {
            isLoopSeekingRef.current = false;
          } else {
            return;
          }
        }

        if (pausedAtStepEndRef.current) {
          return;
        }

        if (end != null && t >= end - 0.05) {
          handleStepBoundaryReached(videoEl, start, end);
          return;
        }

        if (t < start - 0.2) {
          isLoopSeekingRef.current = true;
          videoEl.currentTime = start;
          setCurrentTime(start);
          return;
        }

        setCurrentTime(t);
      },
      [duration, getStepBounds, handleStepBoundaryReached]
    );

    // High-precision rAF polling while playing so step cuts don't leak frames of the next step
    useEffect(() => {
      if (!playingVideo) return;
      let rafId = 0;
      const tick = () => {
        const v = videoRef.current;
        if (v && !v.paused && !v.seeking) {
          checkVideoProgress(v);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
      return () => window.cancelAnimationFrame(rafId);
    }, [playingVideo, checkVideoProgress]);

    const goToStep = useCallback(
      (idx: number) => {
        const clamped = Math.max(-1, Math.min((recipe.directions?.length || 0) - 1, idx));
        const target =
          clamped < 0 ? 0 : Number(recipe.directions[clamped]?.videoTimecodeStart ?? 0);

        replaysRef.current = 0;
        pausedAtStepEndRef.current = false;
        activeStepRef.current = clamped;
        onActiveStepChange(clamped);

        const videoEl = videoRef.current;
        if (!videoEl) {
          pendingSeekRef.current = target;
          return;
        }

        isLoopSeekingRef.current = true;
        videoEl.currentTime = target;
        setCurrentTime(target);
        void videoEl.play().catch(() => {});
      },
      [recipe.directions, onActiveStepChange]
    );

    useImperativeHandle(
      ref,
      () => ({
        seekToTime(seconds: number) {
          const targetStep = findStepAtTime(seconds);
          replaysRef.current = 0;
          pausedAtStepEndRef.current = false;
          activeStepRef.current = targetStep;
          onActiveStepChange(targetStep);

          if (!playingVideo) {
            pendingSeekRef.current = seconds;
            onStartVideo();
          } else {
            const videoEl = videoRef.current;
            if (videoEl) {
              isLoopSeekingRef.current = true;
              videoEl.currentTime = seconds;
              setCurrentTime(seconds);
              void videoEl.play().catch(() => {});
            }
          }
        },
      }),
      [playingVideo, onStartVideo, findStepAtTime, onActiveStepChange]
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
    const activeSegmentIndex = activeStepIndex + 1;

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
                      onClick={() => goToStep(activeStepIndex - 1)}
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
                          if (Number.isFinite(v.duration) && v.duration > 0) {
                            setDuration(v.duration);
                          }
                          if (pendingSeekRef.current != null) {
                            isLoopSeekingRef.current = true;
                            v.currentTime = pendingSeekRef.current;
                            setCurrentTime(pendingSeekRef.current);
                            pendingSeekRef.current = null;
                            void v.play().catch(() => {});
                          } else {
                            checkVideoProgress(v);
                          }
                        }}
                        onTimeUpdate={(e) => checkVideoProgress(e.currentTarget)}
                        onSeeked={() => {
                          isLoopSeekingRef.current = false;
                        }}
                        onPlay={(e) => {
                          const v = e.currentTarget;
                          if (pausedAtStepEndRef.current) {
                            const rawDur = v.duration;
                            const dur =
                              Number.isFinite(rawDur) && rawDur > 0 ? rawDur : duration;
                            const { start } = getStepBounds(activeStepRef.current, dur);
                            pausedAtStepEndRef.current = false;
                            replaysRef.current = 0;
                            isLoopSeekingRef.current = true;
                            v.currentTime = start;
                            setCurrentTime(start);
                          }
                        }}
                        onEnded={(e) => {
                          const v = e.currentTarget;
                          const rawDur = v.duration;
                          const dur =
                            Number.isFinite(rawDur) && rawDur > 0 ? rawDur : duration;
                          const { start, end } = getStepBounds(activeStepRef.current, dur);
                          handleStepBoundaryReached(v, start, end ?? (v.currentTime || dur || 0));
                        }}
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
                      onClick={() => goToStep(activeStepIndex + 1)}
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div
                  ref={segmentsRef}
                  className={styles.segments}
                  aria-label="Progression des étapes"
                >
                  {segments.map((seg, idx) => {
                    const start = seg.start;
                    const end = segments[idx + 1]?.start ?? (duration || start + 5);
                    const isDone = idx < activeSegmentIndex;
                    const isActive = idx === activeSegmentIndex;
                    const pct = isDone
                      ? 100
                      : isActive && end > start
                        ? pausedAtStepEndRef.current
                          ? 100
                          : Math.min(
                              100,
                              Math.max(0, ((currentTime - start) / (end - start)) * 100)
                            )
                        : 0;

                    return (
                      <div
                        key={seg.stepIdx}
                        className={`${styles.seg} ${isDone ? styles.segDone : ""} ${isActive ? styles.segActive : ""}`}
                      >
                        <div className={styles.segFill} style={{ width: `${pct}%` }} />
                      </div>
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
