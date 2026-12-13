import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, generateSessionToken, hashSessionToken } from './auth';
import { buildRobotsTxt, buildSitemapXml } from './seo';
import { INITIAL_BLOG_POSTS, INITIAL_CONTENT_PAGES, INITIAL_SERVICES } from '../src/shared/routesCatalog';
import { applyLegacyIntroUpgrade, shouldUpgradeLegacyIntroCopy } from './db/seedUpgrade';

test('scrypt password hashing verifies correct password and rejects wrong password', () => {
  const hash = hashPassword('ArtisanSecure2026!');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('ArtisanSecure2026!', hash), true);
  assert.equal(verifyPassword('WrongPassword', hash), false);
});

test('session token hash is deterministic per token', () => {
  const session = generateSessionToken();
  assert.equal(hashSessionToken(session.rawToken), session.tokenHash);
});

test('sitemap XML includes Blake pages and robots.txt disallows /admin', () => {
  const xml = buildSitemapXml(
    'https://blakequalityplumbing.com',
    INITIAL_CONTENT_PAGES,
    INITIAL_SERVICES,
    INITIAL_BLOG_POSTS,
  );
  assert.ok(xml.includes('<loc>https://blakequalityplumbing.com/about-us</loc>'));
  assert.ok(xml.includes('<loc>https://blakequalityplumbing.com/plumbing</loc>'));
  assert.ok(xml.includes('<loc>https://blakequalityplumbing.com/post/keep-pipes-from-freezing</loc>'));
  assert.equal(xml.toLowerCase().includes('souderton'), false);
  const urlCount = (xml.match(/<url>/g) || []).length;
  assert.equal(urlCount, INITIAL_CONTENT_PAGES.length + INITIAL_SERVICES.length + INITIAL_BLOG_POSTS.length);

  const robots = buildRobotsTxt('https://blakequalityplumbing.com');
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Sitemap: https://blakequalityplumbing.com/sitemap.xml'));
});

test('Repository seeds default admin Artisan146@gmail.com and records attendedBy on service request updates', async () => {
  const { Repository } = await import('./db/repository');
  const repo = new Repository();
  await repo.init();

  const defaultUser = await repo.findUserByEmail('office@blakequalityplumbing.local');
  assert.ok(defaultUser, 'Default admin user should exist');
  assert.equal(verifyPassword(process.env.ADMIN_DEFAULT_PASSWORD || '12345', defaultUser.passwordHash), true);

  const now = new Date().toISOString();
  const created = await repo.createEnquiry({
    id: `enq-test-${Date.now()}`,
    firstName: 'Test',
    lastName: 'Homeowner',
    email: 'homeowner@example.com',
    phone: '2155550199',
    street: '100 Main St',
    city: 'Souderton',
    address: '100 Main St, Souderton',
    serviceCategory: 'Plumbing',
    serviceRequested: 'Plumbing Service',
    preferredDate: '2026-12-15',
    message: 'Kitchen sink drain check',
    status: 'New',
    internalNotes: [],
    customerEmailStatus: 'not_configured',
    artisanEmailStatus: 'not_configured',
    createdAt: now,
    updatedAt: now,
  });

  const updated = await repo.updateEnquiryStatusAndNotes(
    created.id,
    'Contacted',
    [],
    { id: defaultUser.id, displayName: 'Sarah Jenkins' },
  );
  assert.equal(updated?.status, 'Contacted');
  assert.equal(updated?.attendedByName, 'Sarah Jenkins');
  assert.equal(updated?.attendedById, defaultUser.id);
  assert.ok(updated?.attendedAt);
});

test('seedUpgrade upgrades legacy oagysdiPaEc YouTube ID while preserving custom IDs', () => {
  assert.equal(shouldUpgradeLegacyIntroCopy({ introYoutubeId: 'oagysdiPaEc' }, 'Artisan146@gmail.com'), true);
  const upgraded = applyLegacyIntroUpgrade({ introYoutubeId: 'oagysdiPaEc', introHeading: 'Custom Heading' });
  assert.equal(upgraded.introYoutubeId, '');
  assert.equal(upgraded.introHeading, 'Custom Heading');

  assert.equal(shouldUpgradeLegacyIntroCopy({ introYoutubeId: 'customVideo123' }, 'Artisan146@gmail.com'), false);
  const preserved = applyLegacyIntroUpgrade({ introYoutubeId: 'customVideo123' });
  assert.equal(preserved.introYoutubeId, 'customVideo123');
});
