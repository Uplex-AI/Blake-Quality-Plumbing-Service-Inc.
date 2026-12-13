import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CAPTURED_ROUTES,
  INITIAL_BLOG_POSTS,
  INITIAL_CONTENT_PAGES,
  INITIAL_PROMOTION,
  INITIAL_SERVICES,
  INITIAL_SITE_SETTINGS,
} from './routesCatalog';
import {
  formatConciseHeroSubtitle,
  hasPermission,
  isBookingCtaHref,
  isValidEnquiryStatus,
  isValidSafeHref,
  mapServiceNameToCategory,
  normalizeSlug,
  sanitizeHref,
  sanitizePermissions,
  validateContactEmailInput,
  validateEnquiryInput,
  validateStep1CustomerInfo,
  validateStep2ServiceDetails,
} from './validators';

test('published Blake routes are unique and implemented', () => {
  assert.equal(ALL_CAPTURED_ROUTES.length, 11);
  const uniqueRoutes = new Set(ALL_CAPTURED_ROUTES);
  assert.equal(uniqueRoutes.size, 11);

  const implementedRoutes = new Set([
    ...INITIAL_CONTENT_PAGES.map((p) => p.slug),
    ...INITIAL_SERVICES.map((s) => s.slug),
    ...INITIAL_BLOG_POSTS.map((b) => b.slug),
  ]);

  for (const route of ALL_CAPTURED_ROUTES) {
    assert.ok(implementedRoutes.has(route), `Missing route implementation for ${route}`);
  }
});

test('validateStep1CustomerInfo requires name, phone, email, street, and city without state/zip', () => {
  const invalid = validateStep1CustomerInfo({
    firstName: '',
    lastName: 'Doe',
    email: 'not-an-email',
    phone: '123',
    street: '1',
    city: '',
  });

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.firstName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.street);
  assert.ok(invalid.errors.city);
  assert.equal(invalid.errors.state, undefined);
  assert.equal(invalid.errors.zip, undefined);

  const valid = validateStep1CustomerInfo({
    firstName: ' Jane ',
    lastName: ' Miller ',
    email: ' Jane@Example.com ',
    phone: '(215) 555-0199',
    street: ' 123 Main St ',
    city: ' Souderton ',
  });

  assert.equal(valid.valid, true);
  assert.equal(valid.data?.email, 'jane@example.com');
  assert.equal(valid.data?.address, '123 Main St, Souderton');
});

test('validateContactEmailInput validates simple email contact messages', () => {
  const invalid = validateContactEmailInput({
    name: 'A',
    email: 'bad',
    phone: '123',
    message: 'hi',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.message);

  const valid = validateContactEmailInput({
    name: 'Chris Taylor',
    email: 'Chris@Example.com',
    phone: '',
    subject: 'Question about furnace tune-up',
    message: 'Do you offer annual heating inspections in Perkasie?',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.email, 'chris@example.com');
  assert.equal(valid.data?.subject, 'Question about furnace tune-up');
});

test('validateStep2ServiceDetails validates category, description, and non-past preferred date', () => {
  const invalid = validateStep2ServiceDetails(
    {
      serviceCategory: 'Roofing',
      message: 'fix',
      preferredDate: '2026-11-26',
    },
    '2026-11-27',
  );

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.serviceCategory);
  assert.ok(invalid.errors.message);
  assert.ok(invalid.errors.preferredDate);

  const valid = validateStep2ServiceDetails(
    {
      serviceCategory: 'Heating',
      message: 'Furnace thermostat is not triggering heat in upstairs zone.',
      preferredDate: '2026-11-28',
    },
    '2026-11-27',
  );

  assert.equal(valid.valid, true);
  assert.equal(valid.data?.serviceCategory, 'Heating');
  assert.equal(valid.data?.preferredDate, '2026-11-28');
});

test('validateEnquiryInput validates complete two-step booking payload without zip/state', () => {
  const result = validateEnquiryInput(
    {
      firstName: 'Jane',
      lastName: 'Miller',
      email: 'jane@example.com',
      phone: '(215) 555-0199',
      street: '123 Main St',
      city: 'Souderton',
      serviceCategory: 'Cooling',
      preferredDate: '2026-12-02',
      message: 'AC condenser fan stops after running 5 minutes.',
    },
    { minDateYmd: '2026-11-27' },
  );

  assert.equal(result.valid, true);
  assert.equal(result.data?.serviceCategory, 'Cooling');
  assert.equal(result.data?.address, '123 Main St, Souderton');
});

test('mapServiceNameToCategory maps service names cleanly to four core categories', () => {
  assert.equal(mapServiceNameToCategory('Heating System Replacement'), 'Heating');
  assert.equal(mapServiceNameToCategory('Air Conditioning Repair'), 'Cooling');
  assert.equal(mapServiceNameToCategory('Commercial Electrical'), 'Electrical');
  assert.equal(mapServiceNameToCategory('Drain Cleaning'), 'Plumbing');
});

test('sanitizeHref blocks javascript: and data: schemes while permitting safe links', () => {
  assert.equal(isValidSafeHref('javascript:alert(1)'), false);
  assert.equal(isValidSafeHref('data:text/html,<script>'), false);
  assert.equal(isValidSafeHref('//evil.example.com'), false);
  assert.equal(sanitizeHref('javascript:alert(1)', '/contact-us'), '/contact-us');

  assert.equal(isValidSafeHref('/contact-us'), true);
  assert.equal(isValidSafeHref('tel:2154957443'), true);
  assert.equal(isValidSafeHref('mailto:Artisan146@gmail.com'), true);
  assert.equal(isValidSafeHref('https://www.artisanhomeservices.com/'), true);
});

test('normalizeSlug formats paths cleanly', () => {
  assert.equal(normalizeSlug('My New Service!', '/'), '/my-new-service');
  assert.equal(normalizeSlug('Water Heater Tips', '/post'), '/post/water-heater-tips');
});

test('RBAC permission enforcement separates admin and restricted staff', () => {
  const admin = { role: 'admin' as const, permissions: [], isActive: true };
  assert.equal(hasPermission(admin, 'inquiries'), true);
  assert.equal(hasPermission(admin, 'content'), true);

  const limitedStaff = {
    role: 'staff' as const,
    permissions: sanitizePermissions(['inquiries', 'bogus_perm']),
    isActive: true,
  };
  assert.deepEqual(limitedStaff.permissions, ['inquiries']);
  assert.equal(hasPermission(limitedStaff, 'inquiries'), true);
  assert.equal(hasPermission(limitedStaff, 'content'), false);

  const inactiveStaff = {
    role: 'admin' as const,
    permissions: [],
    isActive: false,
  };
  assert.equal(hasPermission(inactiveStaff, 'inquiries'), false);
});

test('isValidEnquiryStatus accepts only agreed workflow statuses', () => {
  assert.equal(isValidEnquiryStatus('New'), true);
  assert.equal(isValidEnquiryStatus('Contacted'), true);
  assert.equal(isValidEnquiryStatus('Scheduled'), true);
  assert.equal(isValidEnquiryStatus('Completed'), true);
  assert.equal(isValidEnquiryStatus('Archived'), false);
});

test('INITIAL_SITE_SETTINGS is Blake Quality Plumbing', () => {
  assert.equal(INITIAL_SITE_SETTINGS.legalName, 'Blake Quality Plumbing Service, Inc.');
  assert.equal(INITIAL_SITE_SETTINGS.heroSecondaryCtaLabel, 'Book a Service');
  assert.equal(INITIAL_PROMOTION.ctaLabel, 'Book a Service');
  assert.equal(INITIAL_PROMOTION.isActive, false);
  assert.equal(INITIAL_SITE_SETTINGS.phoneDisplay, '(919) 383-2483');
  assert.equal(INITIAL_SITE_SETTINGS.email, 'blakequalityplumbing@yahoo.com');
  assert.equal(JSON.stringify(INITIAL_SITE_SETTINGS).includes('Souderton'), false);
});

test('isBookingCtaHref detects booking link targets accurately', () => {
  assert.equal(isBookingCtaHref('/contact-us#enquiry-form'), true);
  assert.equal(isBookingCtaHref('/contact-us'), true);
  assert.equal(isBookingCtaHref('/plumbing'), false);
});

test('formatConciseHeroSubtitle keeps interior hero subtitles to 1-2 short sentences', () => {
  assert.equal(
    formatConciseHeroSubtitle('Dependable plumbing backed by Master-licensed craftsmanship.'),
    'Dependable plumbing backed by Master-licensed craftsmanship.',
  );
  assert.equal(
    formatConciseHeroSubtitle('Fast local service. Licensed since 2002. Serving Bucks, Montgomery, and Southern Lehigh Counties every day of the week.'),
    'Fast local service. Licensed since 2002.',
  );
  const longSingle = formatConciseHeroSubtitle(
    'Artisan Home Services delivers trusted plumbing, heating, cooling, and electrical care across Souderton, Perkasie, Lansdale, Quakertown, Doylestown, and nearby towns since 2002.',
  );
  assert.ok(longSingle.length <= 165);
});

