export type AmbientClip = {
  src: string;
  srcMobile: string;
  poster: string;
  startAt?: number;
};

const HERO = '/assets/blake-quality-plumbing/hero-video.mp4';
const POSTER = '/assets/blake-quality-plumbing/hero-poster.jpg';

export const HOME_MEDIA = {
  heroArrive: {
    src: HERO,
    srcMobile: HERO,
    poster: POSTER,
    startAt: 0,
  },
  heroWork: {
    src: HERO,
    srcMobile: HERO,
    poster: POSTER,
    startAt: 0,
  },
  companyWork: {
    src: HERO,
    srcMobile: HERO,
    poster: POSTER,
    startAt: 0,
  },
} as const satisfies Record<string, AmbientClip>;
