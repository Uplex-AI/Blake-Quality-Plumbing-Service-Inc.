import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_SITE_SETTINGS } from '../../src/shared/routesCatalog';
import {
  applyLegacyIntroUpgrade,
  LEGACY_INTRO_HEADING,
  LEGACY_SECONDARY_CTA_LABEL,
  shouldResetLegacySeasonalPromo,
  shouldUpgradeLegacyIntroCopy,
} from './seedUpgrade';

test('shouldUpgradeLegacyIntroCopy returns true for unedited System Seed legacy heading or CTA label', () => {
  assert.equal(
    shouldUpgradeLegacyIntroCopy({ introHeading: LEGACY_INTRO_HEADING }, 'System Seed'),
    true,
  );
  assert.equal(
    shouldUpgradeLegacyIntroCopy({ heroSecondaryCtaLabel: LEGACY_SECONDARY_CTA_LABEL }, 'System Seed'),
    true,
  );
});

test('shouldUpgradeLegacyIntroCopy returns false when edited by an admin user', () => {
  assert.equal(
    shouldUpgradeLegacyIntroCopy({ introHeading: LEGACY_INTRO_HEADING }, 'Michael Lentz'),
    false,
  );
  assert.equal(
    shouldUpgradeLegacyIntroCopy({ heroSecondaryCtaLabel: LEGACY_SECONDARY_CTA_LABEL }, 'Michael Lentz'),
    false,
  );
});

test('shouldUpgradeLegacyIntroCopy returns false when already updated', () => {
  assert.equal(
    shouldUpgradeLegacyIntroCopy(
      {
        introHeading: INITIAL_SITE_SETTINGS.introHeading,
        heroSecondaryCtaLabel: INITIAL_SITE_SETTINGS.heroSecondaryCtaLabel,
      },
      'System Seed',
    ),
    false,
  );
});

test('applyLegacyIntroUpgrade updates intro copy and secondary CTA while preserving other settings', () => {
  const upgraded = applyLegacyIntroUpgrade({
    ...INITIAL_SITE_SETTINGS,
    phoneDisplay: '(215) 555-0199',
    heroSecondaryCtaLabel: LEGACY_SECONDARY_CTA_LABEL,
    introHeading: LEGACY_INTRO_HEADING,
    introBody: 'Old intro body copy',
  });

  assert.equal(upgraded.heroSecondaryCtaLabel, 'Book a Service');
  assert.equal(upgraded.introHeading, 'A family team in the field and in the office.');
  assert.match(upgraded.introBody, /combined 50 years of experience/);
  assert.equal(upgraded.phoneDisplay, '(215) 555-0199');
});

test('shouldResetLegacySeasonalPromo matches only stale legacy default seasonal promo', () => {
  assert.equal(
    shouldResetLegacySeasonalPromo({
      id: 'promo-seasonal-default',
      ctaLabel: 'Request Service',
      ctaHref: '/contact-us',
      isActive: true,
    }),
    true,
  );
  assert.equal(
    shouldResetLegacySeasonalPromo({
      id: 'promo-seasonal-default',
      ctaLabel: 'Book a Service',
      ctaHref: '/contact-us#enquiry-form',
      isActive: true,
    }),
    false,
  );
});

