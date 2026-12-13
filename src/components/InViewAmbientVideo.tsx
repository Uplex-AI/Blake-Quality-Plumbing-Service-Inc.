import { useEffect, useRef, useState } from 'react';
import type { AmbientClip } from '../media/homeMedia';
import { ResilientImage } from './ResilientImage';

interface InViewAmbientVideoProps {
  clips: AmbientClip[];
  fallbackSrc: string;
  fallbackAlt: string;
  className?: string;
  objectClassName?: string;
  posterClassName?: string;
  overlapSec?: number;
  holdSrc?: string;
  holdMs?: number;
  playbackRate?: number;
  scrollMotion?: boolean;
  rootMargin?: string;
}

function preferReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function preferMobileAsset(): boolean {
  return window.matchMedia('(max-width: 768px)').matches;
}

function clipSource(clip: AmbientClip): string {
  return preferMobileAsset() ? clip.srcMobile : clip.src;
}

function seekTo(video: HTMLVideoElement, time: number) {
  try {
    const duration = Number.isFinite(video.duration) ? video.duration : time;
    video.currentTime = Math.min(Math.max(time, 0.04), Math.max(duration - 0.08, 0.04));
  } catch {
    // iOS can reject seeks before readyState is high enough.
  }
}

export function InViewAmbientVideo({
  clips,
  fallbackSrc,
  fallbackAlt,
  className = '',
  objectClassName = 'object-cover object-center',
  posterClassName = '',
  overlapSec = 0,
  holdSrc,
  holdMs = 0,
  playbackRate = 0.8,
  scrollMotion = false,
  rootMargin = '18% 0px',
}: InViewAmbientVideoProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const activeIndexRef = useRef(0);
  const inViewRef = useRef(false);
  const reducedRef = useRef(true);
  const liveRef = useRef(false);
  const switchingRef = useRef(false);
  const holdingRef = useRef(false);
  const holdTimerRef = useRef(0);
  const leaveTimerRef = useRef(0);
  const [live, setLive] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [leavingIndex, setLeavingIndex] = useState<number | null>(null);
  const [holding, setHolding] = useState(false);
  const posterSrc = clips[0]?.poster || fallbackSrc;
  const fadeMs = Math.round(Math.max(overlapSec, 1.4) * 1000);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || clips.length === 0) return;

    reducedRef.current = preferReducedMotion();
    const appliedRate = reducedRef.current ? 1 : playbackRate;
    const videos = videoRefs.current;
    let cancelled = false;

    const markLive = () => {
      if (cancelled || liveRef.current || reducedRef.current) return;
      liveRef.current = true;
      setLive(true);
    };

    const startTimeFor = (index: number) => clips[index]?.startAt ?? 0;

    const ensureSrc = (index: number) => {
      const node = videos[index];
      const clip = clips[index];
      if (!node || !clip || node.getAttribute('src')) return;
      node.src = clipSource(clip);
      node.load();
    };

    const playIndex = async (index: number, forceStart = false) => {
      if (cancelled || reducedRef.current || !inViewRef.current) return;
      const next = videos[index];
      if (!next) return;

      ensureSrc(index);
      if (clips[index + 1]) ensureSrc(index + 1);

      const resuming = !forceStart && index === activeIndexRef.current && next.currentTime > 0.12;
      if (!resuming) {
        const waitForData = () =>
          new Promise<void>((resolve) => {
            if (next.readyState >= 1) {
              resolve();
              return;
            }
            const onReady = () => {
              next.removeEventListener('loadedmetadata', onReady);
              resolve();
            };
            next.addEventListener('loadedmetadata', onReady);
            window.setTimeout(resolve, 400);
          });
        await waitForData();
        if (cancelled) return;
        seekTo(next, startTimeFor(index));
      }

      next.playbackRate = appliedRate;
      next.defaultPlaybackRate = appliedRate;
      try {
        await next.play();
      } catch {
        switchingRef.current = false;
        return;
      }
      next.playbackRate = appliedRate;

      const previousIndex = activeIndexRef.current;
      if (previousIndex !== index && liveRef.current && !holdingRef.current) {
        setLeavingIndex(previousIndex);
        window.clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = window.setTimeout(() => {
          if (cancelled) return;
          const previous = videos[previousIndex];
          if (previous && previousIndex !== index) {
            previous.pause();
            seekTo(previous, startTimeFor(previousIndex));
          }
          setLeavingIndex((current) => (current === previousIndex ? null : current));
          switchingRef.current = false;
        }, fadeMs);
      }
      activeIndexRef.current = index;
      holdingRef.current = false;
      setActiveIndex(index);
      setHolding(false);
      markLive();
    };

    const startHoldTimer = () => {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = window.setTimeout(() => {
        if (cancelled || !inViewRef.current) return;
        void playIndex(0, true);
      }, holdMs);
    };

    const beginHoldThenReplay = () => {
      if (cancelled || holdMs <= 0) {
        void playIndex(0, true);
        return;
      }
      videos.forEach((video) => video?.pause());
      holdingRef.current = true;
      setLeavingIndex(null);
      setHolding(true);
      startHoldTimer();
    };

    const isLastClip = (video: HTMLVideoElement) => {
      const index = videos.indexOf(video);
      return index === clips.length - 1;
    };

    const maybeHoldFade = (video: HTMLVideoElement) => {
      if (holdMs <= 0 || holdingRef.current || !isLastClip(video)) return;
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const remaining = video.duration - video.currentTime;
      if (remaining > 1.4) return;
      holdingRef.current = true;
      setLeavingIndex(null);
      setHolding(true);
    };

    const maybeOverlap = (video: HTMLVideoElement) => {
      if (overlapSec <= 0 || clips.length < 2 || switchingRef.current || holdingRef.current) return;
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const remaining = video.duration - video.currentTime;
      if (remaining > overlapSec) return;
      const current = videos.indexOf(video);
      const nextIndex = (current + 1) % clips.length;
      if (nextIndex === 0 && holdMs > 0) return;
      switchingRef.current = true;
      void playIndex(nextIndex, true);
    };

    const onTimeUpdate = (event: Event) => {
      const video = event.currentTarget as HTMLVideoElement;
      if (video.currentTime > 0.04) markLive();
      if (video !== videos[activeIndexRef.current]) return;
      maybeHoldFade(video);
      maybeOverlap(video);
    };

    const onPlaying = () => markLive();

    const onEnded = (event: Event) => {
      const video = event.currentTarget as HTMLVideoElement;
      const current = videos.indexOf(video);
      if (current < 0 || switchingRef.current) return;
      if (holdMs > 0 && isLastClip(video)) {
        if (holdingRef.current) {
          video.pause();
          startHoldTimer();
          return;
        }
        beginHoldThenReplay();
        return;
      }
      const nextIndex = (current + 1) % clips.length;
      void playIndex(nextIndex, true);
    };

    videos.forEach((video) => {
      if (!video) return;
      video.muted = true;
      video.defaultMuted = true;
      video.playbackRate = appliedRate;
      video.defaultPlaybackRate = appliedRate;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.addEventListener('timeupdate', onTimeUpdate);
      video.addEventListener('playing', onPlaying);
      video.addEventListener('ended', onEnded);
    });

    const first = videos[0];
    if (first && !reducedRef.current) {
      first.src = clipSource(clips[0]);
      first.preload = 'auto';
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        inViewRef.current = Boolean(entry?.isIntersecting);
        if (reducedRef.current) return;
        if (inViewRef.current) {
          if (holdingRef.current) return;
          void playIndex(activeIndexRef.current);
        } else {
          videos.forEach((video) => video?.pause());
        }
      },
      { threshold: 0.02, rootMargin },
    );
    observer.observe(root);

    const onVisibility = () => {
      if (document.hidden) {
        videos.forEach((video) => video?.pause());
        return;
      }
      if (inViewRef.current && !reducedRef.current && !holdingRef.current) {
        void playIndex(activeIndexRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(holdTimerRef.current);
      window.clearTimeout(leaveTimerRef.current);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      videos.forEach((video) => {
        if (!video) return;
        video.removeEventListener('timeupdate', onTimeUpdate);
        video.removeEventListener('playing', onPlaying);
        video.removeEventListener('ended', onEnded);
        video.pause();
      });
    };
  }, [clips, fadeMs, holdMs, overlapSec, playbackRate, rootMargin]);

  useEffect(() => {
    if (!scrollMotion || preferReducedMotion()) return;
    const root = rootRef.current;
    const plane = planeRef.current;
    if (!root || !plane) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const start = vh * 0.92;
      const end = vh * 0.18 - rect.height * 0.2;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      plane.style.setProperty('--cinematic-p', progress.toFixed(3));
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [scrollMotion]);

  return (
    <div
      ref={rootRef}
      className={`home-ambient ${live ? 'is-live' : ''} ${holding ? 'is-holding' : ''} ${
        scrollMotion ? 'has-scroll-motion' : ''
      } ${className}`.trim()}
    >
      <div ref={planeRef} className="home-ambient__plane">
        <ResilientImage
          src={posterSrc}
          alt={fallbackAlt}
          loading="eager"
          className={`home-ambient__poster ${objectClassName} ${posterClassName}`.trim()}
        />
        {holdSrc ? (
          <ResilientImage
            src={holdSrc}
            alt=""
            loading="eager"
            className={`home-ambient__poster home-ambient__hold-still ${objectClassName}`.trim()}
          />
        ) : null}
        {clips.map((clip, index) => (
          <video
            key={clip.src}
            ref={(node) => {
              videoRefs.current[index] = node;
            }}
            className={`home-ambient__video ${objectClassName} ${
              live && !holding && index === activeIndex ? 'is-active' : ''
            } ${live && !holding && index === leavingIndex ? 'is-leaving' : ''}`.trim()}
            muted
            playsInline
            autoPlay
            preload={index === 0 ? 'auto' : 'none'}
            loop={clips.length === 1}
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}
