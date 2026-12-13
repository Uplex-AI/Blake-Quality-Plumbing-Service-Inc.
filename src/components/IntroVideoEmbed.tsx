import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { buildYoutubeEmbedUrl, formatVideoTime, getYoutubeThumbnailCandidates } from '../lib/youtubeEmbed';

interface IntroVideoEmbedProps {
  videoId: string;
  title: string;
  toggleSignal?: number;
  onPlayingChange?: (playing: boolean) => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement | string,
    options: {
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal | null> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existingScript = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    const timer = window.setTimeout(() => resolve(window.YT ?? null), 4000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      prevCallback?.();
      resolve(window.YT ?? null);
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export function IntroVideoEmbed({ videoId, title, toggleSignal = 0, onPlayingChange }: IntroVideoEmbedProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pendingPlayRef = useRef(false);
  const iframeId = useId();
  const prevSignalRef = useRef(toggleSignal);

  const [hasStarted, setHasStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [thumbIdx, setThumbIdx] = useState(0);

  const thumbnailCandidates = useMemo(() => getYoutubeThumbnailCandidates(videoId), [videoId]);
  const thumbnailUrl = thumbnailCandidates[Math.min(thumbIdx, thumbnailCandidates.length - 1)];

  useEffect(() => {
    setThumbIdx(0);
    setHasStarted(false);
    setPlaying(false);
    setCurrentTime(0);
  }, [videoId]);

  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const embedSrc = buildYoutubeEmbedUrl(videoId, { controls: 0, enableJsApi: true, origin });

  const postCommand = (func: string, args: unknown[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      'https://www.youtube.com',
    );
  };

  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    let active = true;
    let instance: YTPlayerInstance | null = null;

    loadYouTubeIframeApi().then((YT) => {
      if (!active || !YT?.Player || !iframeRef.current) return;
      try {
        instance = new YT.Player(iframeRef.current, {
          events: {
            onReady: () => {
              if (!active || !instance) return;
              playerRef.current = instance;
              const total = instance.getDuration?.() ?? 0;
              if (Number.isFinite(total) && total > 0) {
                setDuration(total);
              }
              setMuted(Boolean(instance.isMuted?.()));
              if (pendingPlayRef.current) {
                pendingPlayRef.current = false;
                instance.playVideo();
              }
            },
            onStateChange: (event) => {
              if (!active) return;
              const isPlayingNow = event.data === 1;
              setPlaying(isPlayingNow);
              if (isPlayingNow) {
                setHasStarted(true);
              }
              if (event.data === 0) {
                setHasStarted(false);
                setCurrentTime(0);
              }
              const total = instance?.getDuration?.() ?? 0;
              if (Number.isFinite(total) && total > 0) {
                setDuration(total);
              }
            },
          },
        });
      } catch {
        // Fallback postMessage controls remain functional if YT.Player fails to attach.
      }
    });

    return () => {
      active = false;
      playerRef.current = null;
      try {
        instance?.destroy();
      } catch {
        // Ignore cleanup errors on unmount.
      }
    };
  }, [embedSrc]);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      const t = p.getCurrentTime?.() ?? 0;
      const d = p.getDuration?.() ?? 0;
      if (Number.isFinite(t)) setCurrentTime(t);
      if (Number.isFinite(d) && d > 0) setDuration(d);
    }, 350);
    return () => window.clearInterval(interval);
  }, [playing]);

  useEffect(() => {
    const onFsChange = () => {
      setFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  function togglePlay() {
    const next = !playing;
    if (next) {
      setHasStarted(true);
      if (playerRef.current) {
        playerRef.current.playVideo();
      } else {
        pendingPlayRef.current = true;
        postCommand('playVideo');
      }
    } else {
      pendingPlayRef.current = false;
      if (playerRef.current) {
        playerRef.current.pauseVideo();
      } else {
        postCommand('pauseVideo');
      }
    }
    setPlaying(next);
  }

  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;

  useEffect(() => {
    if (toggleSignal !== prevSignalRef.current) {
      prevSignalRef.current = toggleSignal;
      togglePlayRef.current();
    }
  }, [toggleSignal]);

  function toggleMute() {
    const nextMuted = !muted;
    if (playerRef.current) {
      if (nextMuted) playerRef.current.mute();
      else playerRef.current.unMute();
    } else {
      postCommand(nextMuted ? 'mute' : 'unMute');
    }
    setMuted(nextMuted);
  }

  function handleSeek(nextSeconds: number) {
    setHasStarted(true);
    setCurrentTime(nextSeconds);
    if (playerRef.current) {
      playerRef.current.seekTo(nextSeconds, true);
    } else {
      postCommand('seekTo', [nextSeconds, true]);
    }
  }

  async function toggleFullscreen() {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes.
    }
  }

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  if (!videoId) {
    return (
      <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-[#1B3147] shadow-sm">
        <video
          className="h-full w-full object-cover"
          src="/assets/blake-quality-plumbing/hero-video.mp4"
          poster="/assets/blake-quality-plumbing/hero-poster.jpg"
          muted
          autoPlay
          loop
          playsInline
          aria-label={title}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="group relative aspect-video rounded-2xl overflow-hidden bg-[#24282E] border border-slate-200 shadow-sm select-none"
    >
      {/* YouTube player stays non-interactive so YouTube hover chrome and settings overlays never appear */}
      <iframe
        id={iframeId}
        ref={iframeRef}
        src={embedSrc}
        title={title || 'YouTube video player'}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className={`pointer-events-none w-full h-full border-0 transition-opacity duration-300 ${
          hasStarted ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Crisp, bright YouTube thumbnail shown cleanly until playback begins */}
      {!hasStarted && (
        <img
          src={thumbnailUrl}
          alt={title || 'Video thumbnail'}
          loading="eager"
          onError={() => setThumbIdx((idx) => Math.min(idx + 1, thumbnailCandidates.length - 1))}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth <= 120 && thumbIdx < thumbnailCandidates.length - 1) {
              setThumbIdx((idx) => Math.min(idx + 1, thumbnailCandidates.length - 1));
            }
          }}
          className="absolute inset-0 z-10 w-full h-full object-cover"
        />
      )}

      {/* Transparent click surface for play/pause + center translucent play button when paused */}
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause intro video' : 'Play intro video'}
        className="absolute inset-0 z-20 flex items-center justify-center bg-transparent cursor-pointer focus:outline-none"
      >
        {!playing && (
          <span className="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-slate-950/35 hover:bg-[#B45309]/85 backdrop-blur-md border border-white/35 text-white shadow-lg transition-all duration-200 group-hover:scale-105">
            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5" aria-hidden="true" />
          </span>
        )}
      </button>

      {/* Semi-transparent custom control bar */}
      <div
        className={`pointer-events-none absolute inset-x-3 bottom-2.5 z-30 flex items-center gap-2 sm:gap-2.5 rounded-xl bg-slate-950/40 hover:bg-slate-950/55 backdrop-blur-md border border-white/25 px-2.5 sm:px-3 py-1.5 text-white shadow-lg transition-all duration-200 ${
          playing ? 'opacity-65 group-hover:opacity-100 focus-within:opacity-100' : 'opacity-90 hover:opacity-100'
        }`}
      >
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 hover:bg-[#B45309]/85 text-white transition-colors shrink-0 cursor-pointer"
        >
          {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <div className="pointer-events-auto flex-1 flex items-center gap-2 min-w-0">
          <div className="relative flex-1 h-4 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-[#B45309]/90 rounded-full transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <input
              type="range"
              aria-label="Seek video timeline"
              min={0}
              max={duration > 0 ? Math.floor(duration) : 100}
              value={duration > 0 ? Math.min(Math.floor(currentTime), Math.floor(duration)) : 0}
              onChange={(e) => handleSeek(Number(e.target.value))}
              disabled={duration <= 0}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-default"
            />
          </div>
          <span className="hidden sm:inline text-[11px] font-mono-tabular text-white/90 whitespace-nowrap shrink-0">
            {formatVideoTime(currentTime)} / {duration > 0 ? formatVideoTime(duration) : '1:19'}
          </span>
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen video'}
          className="pointer-events-auto inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
        >
          {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
