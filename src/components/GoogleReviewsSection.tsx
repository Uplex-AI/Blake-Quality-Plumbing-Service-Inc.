import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Quote, Star } from 'lucide-react';
import type { SiteSettings } from '../shared/types';
import { GOOGLE_REVIEWS } from '../shared/googleReviews';
import { sanitizeHref } from '../shared/validators';
import {
  computeReviewCardVisual,
  getFrontReviewIndex,
  wrapSignedOffset,
} from '../lib/reviewCarouselMath';
import { ScrollReveal } from './MotionPrimitives';

interface GoogleReviewsSectionProps {
  settings: SiteSettings;
}

const AUTO_SCROLL_CARDS_PER_SEC = 0.14;

function getCardMetrics(viewportWidth: number): { cardWidth: number; pitch: number } {
  if (viewportWidth < 640) {
    const width = Math.max(212, Math.min(246, viewportWidth - 118));
    return { cardWidth: width, pitch: width + 18 };
  }
  if (viewportWidth < 1024) {
    return { cardWidth: 330, pitch: 354 };
  }
  return { cardWidth: 368, pitch: 396 };
}

function GoogleWordmarkIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleReviewsSection({ settings }: GoogleReviewsSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const metricsRef = useRef<{ cardWidth: number; pitch: number }>({ cardWidth: 368, pitch: 396 });

  const driftUnitsRef = useRef(0);
  const stepUnitsRef = useRef(0);
  const targetStepUnitsRef = useRef(0);
  const isInViewRef = useRef(false);
  const isPausedRef = useRef(false);
  const activeIndexRef = useRef(0);

  const [cardWidth, setCardWidth] = useState(368);
  const [activeIndex, setActiveIndex] = useState(0);

  const applyCardTransforms = useCallback(() => {
    const { pitch } = metricsRef.current;
    const count = GOOGLE_REVIEWS.length;
    const totalSpan = count * pitch;
    const combinedOffsetPx = (driftUnitsRef.current + stepUnitsRef.current) * pitch;

    const currentFront = getFrontReviewIndex(combinedOffsetPx, pitch, count);
    if (currentFront !== activeIndexRef.current) {
      activeIndexRef.current = currentFront;
      setActiveIndex(currentFront);
    }

    for (let i = 0; i < count; i += 1) {
      const el = cardRefs.current[i];
      if (!el) continue;

      const relX = wrapSignedOffset(i * pitch - combinedOffsetPx, totalSpan);
      const visual = computeReviewCardVisual(relX, pitch);

      el.style.transform = `translate3d(${visual.x}px, ${visual.y}px, 0) scale(${visual.scale})`;
      el.style.opacity = String(visual.opacity);
      el.style.zIndex = String(visual.zIndex);
      el.dataset.front = visual.isFront ? 'true' : 'false';
      el.style.pointerEvents = visual.opacity < 0.15 ? 'none' : 'auto';
    }
  }, []);

  useEffect(() => {
    const updateMetrics = () => {
      const next = getCardMetrics(window.innerWidth);
      metricsRef.current = next;
      setCardWidth(next.cardWidth);
      applyCardTransforms();
    };

    updateMetrics();
    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, [applyCardTransforms]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isInViewRef.current = entry.isIntersecting;
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!reducedMotion && isInViewRef.current && !isPausedRef.current) {
        driftUnitsRef.current += AUTO_SCROLL_CARDS_PER_SEC * dt;
      }

      const stepDiff = targetStepUnitsRef.current - stepUnitsRef.current;
      if (Math.abs(stepDiff) > 0.001) {
        stepUnitsRef.current += stepDiff * (1 - Math.exp(-11 * dt));
      } else {
        stepUnitsRef.current = targetStepUnitsRef.current;
      }

      applyCardTransforms();
      rafId = requestAnimationFrame(tick);
    };

    applyCardTransforms();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [applyCardTransforms]);

  const stepReviews = (direction: -1 | 1) => {
    targetStepUnitsRef.current += direction;
  };

  const handleCardClick = (index: number) => {
    const { pitch } = metricsRef.current;
    const totalSpan = GOOGLE_REVIEWS.length * pitch;
    const combinedTargetPx = (driftUnitsRef.current + targetStepUnitsRef.current) * pitch;
    const relX = wrapSignedOffset(index * pitch - combinedTargetPx, totalSpan);
    if (Math.abs(relX) > 12) {
      targetStepUnitsRef.current += relX / pitch;
    }
  };

  const reviewsUrl = sanitizeHref(settings.googleReviewsUrl);

  return (
    <section
      ref={sectionRef}
      aria-label="Notes customers have shared"
      className="py-16 sm:py-22 bg-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="rounded-3xl bg-[#F8F6F1] border border-slate-200/90 px-4 sm:px-8 lg:px-10 py-10 sm:py-12 overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 sm:mb-10">
            <div className="space-y-2.5 max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#1B3147]">
                In their words
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#24282E] tracking-tight leading-snug text-balance">
                Notes customers have shared
              </h2>
              <p className="text-sm text-[#43464d] leading-relaxed">
                These sentences are published on the company site. Names were not included, so none are added here.
              </p>
            </div>
          </div>

          <div
            className="relative sm:px-14"
            onMouseEnter={() => {
              isPausedRef.current = true;
            }}
            onMouseLeave={() => {
              isPausedRef.current = false;
            }}
            onFocusCapture={() => {
              isPausedRef.current = true;
            }}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                isPausedRef.current = false;
              }
            }}
          >
            <button
              type="button"
              onClick={() => stepReviews(-1)}
              aria-label="Previous review"
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-slate-200 text-[#24282E] shadow-md hover:bg-[#1B3147] hover:text-white hover:border-[#1B3147] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B3147] transition-all duration-200 cursor-pointer absolute left-0 top-1/2 -translate-y-1/2 z-40"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => stepReviews(1)}
              aria-label="Next review"
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-slate-200 text-[#24282E] shadow-md hover:bg-[#1B3147] hover:text-white hover:border-[#1B3147] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B3147] transition-all duration-200 cursor-pointer absolute right-0 top-1/2 -translate-y-1/2 z-40"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="relative h-[284px] sm:h-[360px] w-full overflow-hidden">
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-2 sm:w-14 bg-gradient-to-r from-[#F8F6F1] to-transparent z-[35]"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-2 sm:w-14 bg-gradient-to-l from-[#F8F6F1] to-transparent z-[35]"
                aria-hidden="true"
              />

              {GOOGLE_REVIEWS.map((review, index) => (
                <article
                  key={review.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  onClick={() => handleCardClick(index)}
                  data-front={index === 0 ? 'true' : 'false'}
                  style={{
                    width: `${cardWidth}px`,
                    left: '50%',
                    marginLeft: `${-cardWidth / 2}px`,
                    top: cardWidth < 300 ? '16px' : '24px',
                  }}
                  className="absolute rounded-2xl bg-white border border-slate-200/90 data-[front=true]:border-[#1B3147]/35 p-4 sm:p-7 h-[246px] sm:h-[304px] flex flex-col justify-between shadow-sm data-[front=true]:shadow-[0_18px_38px_-14px_rgba(22,39,186,0.18)] transition-[border-color,box-shadow] duration-300 cursor-pointer will-change-transform select-none"
                >
                  <div className="space-y-2.5 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#B45309]">
                        {review.serviceLabel}
                      </span>
                    </div>

                    <div className="relative">
                      <Quote className="w-4 h-4 sm:w-5 sm:h-5 text-[#1B3147]/20 mb-1 sm:mb-1.5" aria-hidden="true" />
                      <p className="text-[13px] sm:text-[15px] text-[#32343a] leading-snug sm:leading-relaxed line-clamp-4 sm:line-clamp-5">
                        “{review.quote}”
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 sm:pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <span
                        className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#1B3147]/10 text-[#1B3147] font-bold text-[11px] sm:text-xs shrink-0"
                        aria-hidden="true"
                      >
                        {review.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-xs sm:text-sm font-bold text-[#24282E] truncate">
                          {review.reviewerName}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#43464d] truncate">
                          {review.serviceLabel} · {review.relativeTime}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => stepReviews(-1)}
              aria-label="Previous review"
              className="sm:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-slate-200 text-[#24282E] shadow-xs hover:bg-[#1B3147] hover:text-white hover:border-[#1B3147] transition-all duration-200 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <span className="text-xs font-semibold text-[#43464d] tabular-nums" aria-live="polite">
              {activeIndex + 1} / {GOOGLE_REVIEWS.length}
            </span>

            <button
              type="button"
              onClick={() => stepReviews(1)}
              aria-label="Next review"
              className="sm:hidden inline-flex items-center justify-center w-11 h-11 rounded-full bg-white border border-slate-200 text-[#24282E] shadow-xs hover:bg-[#1B3147] hover:text-white hover:border-[#1B3147] transition-all duration-200 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
