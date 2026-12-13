export const DEFAULT_INTRO_YOUTUBE_ID = 'qEKDTRoVwlw';
export const DEFAULT_INTRO_YOUTUBE_SI = '9xR3rZ6YJXJaDF3u';

export interface YoutubeEmbedOptions {
  si?: string;
  controls?: 0 | 1;
  enableJsApi?: boolean;
  autoplay?: boolean;
  origin?: string;
}

export function buildYoutubeEmbedUrl(videoId: string, options: YoutubeEmbedOptions = {}): string {
  const cleanId = (videoId || DEFAULT_INTRO_YOUTUBE_ID).trim() || DEFAULT_INTRO_YOUTUBE_ID;
  const params = new URLSearchParams();

  const si = options.si ?? (cleanId === DEFAULT_INTRO_YOUTUBE_ID ? DEFAULT_INTRO_YOUTUBE_SI : undefined);
  if (si) {
    params.set('si', si);
  }

  params.set('rel', '0');
  params.set('modestbranding', '1');
  params.set('playsinline', '1');
  params.set('iv_load_policy', '3');
  params.set('disablekb', '1');
  params.set('fs', '0');
  params.set('controls', String(options.controls ?? 0));

  if (options.enableJsApi !== false) {
    params.set('enablejsapi', '1');
  }
  if (options.autoplay) {
    params.set('autoplay', '1');
  }
  if (options.origin) {
    params.set('origin', options.origin);
  }

  return `https://www.youtube.com/embed/${encodeURIComponent(cleanId)}?${params.toString()}`;
}

export function getYoutubeThumbnailCandidates(videoId: string): string[] {
  const cleanId = encodeURIComponent((videoId || DEFAULT_INTRO_YOUTUBE_ID).trim() || DEFAULT_INTRO_YOUTUBE_ID);
  return [
    `https://i.ytimg.com/vi/${cleanId}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${cleanId}/sddefault.jpg`,
    `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
  ];
}

export function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
