import { INITIAL_SITE_SETTINGS } from '../../src/shared/routesCatalog';
import type { SiteSettings } from '../../src/shared/types';

export const LEGACY_INTRO_HEADING = 'Meet Artisan Home Services';
export const LEGACY_SECONDARY_CTA_LABEL = 'Request Service';
export const LEGACY_INTRO_YOUTUBE_ID = 'oagysdiPaEc';

export function shouldUpgradeLegacyIntroCopy(
  value: Partial<SiteSettings> | null | undefined,
  updatedBy?: string | null,
): boolean {
  if (!value) return false;
  if (value.introYoutubeId === LEGACY_INTRO_YOUTUBE_ID) {
    return true;
  }
  if (updatedBy !== undefined && updatedBy !== null && updatedBy !== 'System Seed') {
    return false;
  }
  return value.introHeading === LEGACY_INTRO_HEADING || value.heroSecondaryCtaLabel === LEGACY_SECONDARY_CTA_LABEL;
}

export function applyLegacyIntroUpgrade(value: Partial<SiteSettings>): SiteSettings {
  return {
    ...INITIAL_SITE_SETTINGS,
    ...value,
    introYoutubeId:
      value.introYoutubeId === LEGACY_INTRO_YOUTUBE_ID
        ? INITIAL_SITE_SETTINGS.introYoutubeId
        : (value.introYoutubeId ?? INITIAL_SITE_SETTINGS.introYoutubeId),
    introHeading:
      value.introHeading === LEGACY_INTRO_HEADING
        ? INITIAL_SITE_SETTINGS.introHeading
        : (value.introHeading ?? INITIAL_SITE_SETTINGS.introHeading),
    introBody:
      value.introHeading === LEGACY_INTRO_HEADING
        ? INITIAL_SITE_SETTINGS.introBody
        : (value.introBody ?? INITIAL_SITE_SETTINGS.introBody),
    heroSecondaryCtaLabel:
      value.heroSecondaryCtaLabel === LEGACY_SECONDARY_CTA_LABEL
        ? INITIAL_SITE_SETTINGS.heroSecondaryCtaLabel
        : (value.heroSecondaryCtaLabel ?? INITIAL_SITE_SETTINGS.heroSecondaryCtaLabel),
  };
}

export function shouldResetLegacySeasonalPromo(promo: {
  id: string;
  ctaLabel: string;
  ctaHref: string;
  isActive: boolean;
}): boolean {
  return (
    promo.id === 'promo-seasonal-default' &&
    promo.isActive &&
    promo.ctaLabel === LEGACY_SECONDARY_CTA_LABEL &&
    promo.ctaHref === '/contact-us'
  );
}

