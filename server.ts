import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { loadAppEnv } from './server/env';

loadAppEnv();

import { Repository } from './server/db/repository';
import {
  clearSessionCookie,
  extractTokenFromRequest,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  requireAuth,
  requireRoleAdmin,
  requireStaffPermission,
  setSessionCookie,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth';
import {
  fetchGa4AnalyticsOverview,
  getArtisanNotificationEmail,
  isGa4DataApiConfigured,
  isResendConfigured,
  sendContactMessageEmails,
  sendEnquiryEmails,
} from './server/integrations';
import { buildRobotsTxt, buildSitemapXml, REDIRECT_MANIFEST } from './server/seo';
import {
  resolveConfinedStoragePath,
  saveValidatedPhotoToDisk,
  type StoredPhotoPayload,
} from './server/storage/photoStorage';
import {
  ALL_STAFF_PERMISSIONS,
  MAX_BOOKING_PHOTOS,
  MAX_PHOTO_SIZE_BYTES,
  cleanText,
  isValidEnquiryStatus,
  normalizeSlug,
  sanitizeHref,
  sanitizePermissions,
  validateContactEmailInput,
  validateEnquiryInput,
} from './src/shared/validators';
import type {
  BlogPost,
  ContentPage,
  Enquiry,
  EnquiryNote,
  FaqItem,
  IntegrationStatus,
  PromotionItem,
  ServiceItem,
  SiteSettings,
} from './src/shared/types';

const PORT = Number(process.env.PORT || 3000);
const repo = new Repository();

function resolveAppUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL;
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function getIntegrationStatus(settings: SiteSettings): Promise<IntegrationStatus> {
  const db = await repo.checkDatabaseHealth();
  return {
    databaseConnected: db.connected,
    databaseMode: db.mode,
    databaseMessage: db.message,
    resendConfigured: isResendConfigured(),
    resendFromEmail: process.env.RESEND_FROM_EMAIL || null,
    artisanNotificationEmail: getArtisanNotificationEmail(settings.email),
    ga4MeasurementConfigured: Boolean(process.env.VITE_GA4_MEASUREMENT_ID || settings.ga4MeasurementId),
    ga4DataApiConfigured: isGa4DataApiConfigured(),
    paviorConfigured: Boolean(settings.paviorEnabled && (process.env.VITE_PAVIOR_TEAM_ID || settings.paviorTeamId)),
    whatsappConfigured: Boolean(process.env.VITE_WHATSAPP_NUMBER || settings.whatsappNumber),
    monitoringConfigured: false,
  };
}

async function startServer() {
  await repo.init();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // 301 Redirect manifest for legacy aliases
  app.use((req, res, next) => {
    const target = REDIRECT_MANIFEST[req.path];
    if (target) {
      res.redirect(301, target);
      return;
    }
    next();
  });

  // Dynamic SEO endpoints
  app.get('/sitemap.xml', async (req, res) => {
    const [pages, services, posts] = await Promise.all([
      repo.getContentPages(false),
      repo.getServices(false),
      repo.getBlogPosts(false),
    ]);
    const xml = buildSitemapXml(resolveAppUrl(req), pages, services, posts);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(buildRobotsTxt(resolveAppUrl(req)));
  });

  // Public bootstrap & health
  app.get('/api/health', async (_req, res) => {
    const settings = await repo.getSettings();
    const status = await getIntegrationStatus(settings);
    res.json({ ok: true, ...status });
  });

  app.get('/api/public/bootstrap', async (_req, res) => {
    const data = await repo.getPublicBootstrap();
    // Apply public env overrides if configured without leaking server secrets
    const settings: SiteSettings = {
      ...data.settings,
      ga4MeasurementId: process.env.VITE_GA4_MEASUREMENT_ID || data.settings.ga4MeasurementId,
      paviorTeamId: process.env.VITE_PAVIOR_TEAM_ID || data.settings.paviorTeamId,
      whatsappNumber: process.env.VITE_WHATSAPP_NUMBER || data.settings.whatsappNumber,
    };
    res.json({ ...data, settings });
  });

  const photoUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: MAX_BOOKING_PHOTOS,
      fileSize: MAX_PHOTO_SIZE_BYTES,
    },
  });

  // Public service booking submission (multipart/form-data or JSON)
  app.post('/api/enquiries', (req, res, next) => {
    const contentType = req.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data')) {
      photoUpload.array('photos', MAX_BOOKING_PHOTOS)(req, res, (err: unknown) => {
        if (err) {
          const message =
            err instanceof multer.MulterError
              ? err.code === 'LIMIT_FILE_SIZE'
                ? 'Each uploaded photo must be 5 MB or smaller.'
                : err.code === 'LIMIT_FILE_COUNT'
                  ? `You can upload up to ${MAX_BOOKING_PHOTOS} photographs per request.`
                  : err.message
              : 'Unable to process uploaded files.';
          res.status(400).json({ error: message, fieldErrors: { photos: message } });
          return;
        }
        next();
      });
      return;
    }
    next();
  }, async (req, res) => {
    const serverGraceMinDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const validation = validateEnquiryInput((req.body ?? {}) as Record<string, unknown>, {
      minDateYmd: serverGraceMinDate,
    });
    if (!validation.valid || !validation.data) {
      res.status(400).json({ error: 'Please check the highlighted fields.', fieldErrors: validation.errors });
      return;
    }

    const uploadedFiles = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const storedPhotos: StoredPhotoPayload[] = [];

    try {
      for (const file of uploadedFiles) {
        const stored = saveValidatedPhotoToDisk({
          buffer: file.buffer,
          originalName: file.originalname,
          mimeType: file.mimetype,
        });
        storedPhotos.push(stored);
      }
    } catch (err) {
      for (const stored of storedPhotos) {
        try {
          fs.unlinkSync(resolveConfinedStoragePath(stored.storageKey));
        } catch {
          // Ignore cleanup errors
        }
      }
      const message = err instanceof Error ? err.message : 'Invalid photo upload.';
      res.status(400).json({ error: message, fieldErrors: { photos: message } });
      return;
    }

    const now = new Date().toISOString();
    const enquiry: Enquiry = {
      id: `enq-${crypto.randomUUID()}`,
      ...validation.data,
      photos: storedPhotos.map((p) => ({
        id: p.id,
        originalName: p.originalName,
        mimeType: p.mimeType,
        sizeBytes: p.sizeBytes,
        createdAt: p.createdAt,
      })),
      status: 'New',
      internalNotes: [],
      customerEmailStatus: 'not_configured',
      artisanEmailStatus: 'not_configured',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await repo.createEnquiry(enquiry, storedPhotos);
    } catch (err) {
      for (const stored of storedPhotos) {
        try {
          fs.unlinkSync(resolveConfinedStoragePath(stored.storageKey));
        } catch {
          // Ignore cleanup errors
        }
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to save service request.' });
      return;
    }

    const settings = await repo.getSettings();
    const emailResult = await sendEnquiryEmails(enquiry, settings, resolveAppUrl(req));
    const updated = await repo.updateEnquiryDeliveryStatus(
      enquiry.id,
      emailResult.customerStatus,
      emailResult.artisanStatus,
      emailResult.error,
    );

    res.status(201).json({
      enquiryId: enquiry.id,
      enquiry: updated ?? enquiry,
      emailDelivery: emailResult,
      acknowledgement:
        `Thank you for booking with ${settings.brandName}. We have received your ${enquiry.serviceCategory || enquiry.serviceRequested} request (Status: New). Your preferred date (${enquiry.preferredDate}) is not a confirmed appointment yet—a member of our team will contact you shortly to confirm availability. For urgent assistance, please call ${settings.phoneDisplay}.`,
    });
  });

  // Public contact email form submission
  app.post('/api/contact', async (req, res) => {
    const validation = validateContactEmailInput((req.body ?? {}) as Record<string, unknown>);
    if (!validation.valid || !validation.data) {
      res.status(400).json({ error: 'Please check the highlighted fields.', fieldErrors: validation.errors });
      return;
    }

    const { name, email, phone, subject, message } = validation.data;
    const parts = name.split(/\s+/).filter(Boolean);
    const firstName = parts[0] || name;
    const lastName = parts.slice(1).join(' ') || '-';

    const now = new Date().toISOString();
    const enquiry: Enquiry = {
      id: `msg-${crypto.randomUUID()}`,
      firstName,
      lastName,
      email,
      phone: phone || 'Not provided',
      street: '',
      city: '',
      state: '',
      zip: '',
      address: 'Email Contact Form',
      serviceRequested: `Contact Email — ${subject}`,
      preferredDate: '',
      message,
      photos: [],
      status: 'New',
      internalNotes: [],
      customerEmailStatus: 'not_configured',
      artisanEmailStatus: 'not_configured',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await repo.createEnquiry(enquiry, []);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to send your message.' });
      return;
    }

    const settings = await repo.getSettings();
    const emailResult = await sendContactMessageEmails(validation.data, settings);
    await repo.updateEnquiryDeliveryStatus(
      enquiry.id,
      emailResult.customerStatus,
      emailResult.artisanStatus,
      emailResult.error,
    );

    res.status(201).json({
      contactId: enquiry.id,
      emailDelivery: emailResult,
      acknowledgement:
        `Thank you for reaching out to ${settings.brandName}. Your message has been received and our team will reply to ${email} shortly. For urgent repairs, call ${settings.phoneDisplay}.`,
    });
  });

  // Auth status & login
  app.get('/api/auth/status', async (req, res) => {
    const { token } = extractTokenFromRequest(req);
    const user = token ? await repo.resolveSession(hashSessionToken(token)) : null;
    res.json({
      needsBootstrap: false,
      hasEnvPasscode: false,
      user: user && user.isActive ? user : null,
    });
  });

  app.post('/api/auth/bootstrap', async (req, res) => {
    const adminCount = await repo.countAdminUsers();
    if (adminCount > 0) {
      res.status(409).json({ error: 'Initial administrator account has already been set up.' });
      return;
    }
    const email = cleanText(req.body?.email, 160).toLowerCase();
    const displayName = cleanText(req.body?.displayName, 80);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email.includes('@') || displayName.length < 2 || password.length < 8) {
      res.status(400).json({
        error: 'Provide a valid email, display name, and a password of at least 8 characters.',
      });
      return;
    }

    const user = await repo.createUser({
      email,
      displayName,
      passwordHash: hashPassword(password),
      role: 'admin',
      permissions: [...ALL_STAFF_PERMISSIONS],
    });

    const { rawToken, tokenHash, expiresAt } = generateSessionToken();
    await repo.createSession(user.id, tokenHash, expiresAt);
    setSessionCookie(res, rawToken);

    await repo.addAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'BOOTSTRAP_ADMIN',
      entityType: 'admin_user',
      entityId: user.id,
      summary: `Created primary administrator account for ${user.displayName} (${user.email})`,
    });

    res.status(201).json({ user, token: rawToken });
  });

  app.post('/api/auth/login', async (req, res) => {
    const email = cleanText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const found = await repo.findUserByEmail(email);
    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();

    if (!found) {
      if (envPasscode && password === envPasscode && (await repo.countAdminUsers()) === 0) {
        const created = await repo.createUser({
          email,
          displayName: 'Owner Administrator',
          passwordHash: hashPassword(password),
          role: 'admin',
          permissions: [...ALL_STAFF_PERMISSIONS],
        });
        const { rawToken, tokenHash, expiresAt } = generateSessionToken();
        await repo.createSession(created.id, tokenHash, expiresAt);
        setSessionCookie(res, rawToken);
        res.json({ user: created, token: rawToken });
        return;
      }
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!found.isActive) {
      res.status(403).json({ error: 'This account has been deactivated. Contact an administrator.' });
      return;
    }

    const matchesUserPassword = verifyPassword(password, found.passwordHash);
    const matchesEnvOverride = found.role === 'admin' && Boolean(envPasscode) && password === envPasscode;
    if (!matchesUserPassword && !matchesEnvOverride) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { rawToken, tokenHash, expiresAt } = generateSessionToken();
    await repo.createSession(found.id, tokenHash, expiresAt);
    setSessionCookie(res, rawToken);

    const { passwordHash: _ph, ...safeUser } = found;
    res.json({ user: safeUser, token: rawToken });
  });

  app.post('/api/auth/logout', async (req, res) => {
    const { token } = extractTokenFromRequest(req);
    if (token) {
      await repo.deleteSession(hashSessionToken(token));
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Auth middleware for /api/admin/*
  const authMiddleware = requireAuth((tokenHash) => repo.resolveSession(tokenHash));
  app.use('/api/admin', authMiddleware);

  // Admin Overview
  app.get('/api/admin/overview', async (req: AuthenticatedRequest, res) => {
    const [settings, enquiries, services, blogPosts, faqs, promotions] = await Promise.all([
      repo.getSettings(),
      repo.getEnquiries(),
      repo.getServices(true),
      repo.getBlogPosts(true),
      repo.getFaqs(true),
      repo.getPromotions(),
    ]);
    const status = await getIntegrationStatus(settings);
    const analytics = await fetchGa4AnalyticsOverview(30);
    const statusCounts = {
      New: enquiries.filter((e) => e.status === 'New').length,
      Contacted: enquiries.filter((e) => e.status === 'Contacted').length,
      Scheduled: enquiries.filter((e) => e.status === 'Scheduled').length,
      Completed: enquiries.filter((e) => e.status === 'Completed').length,
    };

    res.json({
      user: req.authUser,
      integrations: status,
      counts: {
        enquiriesTotal: enquiries.length,
        enquiriesByStatus: statusCounts,
        servicesPublished: services.filter((s) => s.isPublished).length,
        servicesTotal: services.length,
        blogPostsPublished: blogPosts.filter((p) => p.isPublished).length,
        faqsPublished: faqs.filter((f) => f.isPublished).length,
        activePromotions: promotions.filter((p) => p.isActive).length,
      },
      recentEnquiries: enquiries.slice(0, 5),
      analytics,
    });
  });

  // Settings & Content Pages
  app.get('/api/admin/content', requireStaffPermission('content'), async (_req, res) => {
    const [settings, pages] = await Promise.all([repo.getSettings(), repo.getContentPages(true)]);
    res.json({ settings, pages });
  });

  app.put('/api/admin/settings', requireStaffPermission('content'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const before = await repo.getSettings();
    const incoming = req.body as Partial<SiteSettings>;
    const next: SiteSettings = {
      ...before,
      ...incoming,
      email: cleanText(incoming.email ?? before.email, 160) || before.email,
      phoneDisplay: cleanText(incoming.phoneDisplay ?? before.phoneDisplay, 40) || before.phoneDisplay,
      phoneHref: sanitizeHref(incoming.phoneHref ?? before.phoneHref, before.phoneHref),
      facebookUrl: sanitizeHref(incoming.facebookUrl ?? before.facebookUrl, before.facebookUrl),
      instagramUrl: sanitizeHref(incoming.instagramUrl ?? before.instagramUrl, before.instagramUrl),
      youtubeUrl: sanitizeHref(incoming.youtubeUrl ?? before.youtubeUrl, before.youtubeUrl),
      yelpUrl: sanitizeHref(incoming.yelpUrl ?? before.yelpUrl, before.yelpUrl),
      googleReviewsUrl: sanitizeHref(incoming.googleReviewsUrl ?? before.googleReviewsUrl, before.googleReviewsUrl),
      heroHeadline: cleanText(incoming.heroHeadline ?? before.heroHeadline, 140),
      heroHeadlineAccent: cleanText(incoming.heroHeadlineAccent ?? before.heroHeadlineAccent, 100),
      heroSupportingText: cleanText(incoming.heroSupportingText ?? before.heroSupportingText, 400),
      introHeading: cleanText(incoming.introHeading ?? before.introHeading, 120),
      introBody: cleanText(incoming.introBody ?? before.introBody, 1000),
    };

    const saved = await repo.updateSettings(next, actor.displayName);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_SITE_SETTINGS',
      entityType: 'site_settings',
      entityId: 'main',
      summary: 'Updated global site settings and homepage content',
      beforeValue: before,
      afterValue: saved,
    });
    res.json({ settings: saved });
  });

  app.put('/api/admin/pages/:id', requireStaffPermission('content'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const pages = await repo.getContentPages(true);
    const existing = pages.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }

    const updated: ContentPage = {
      ...existing,
      title: cleanText(req.body?.title ?? existing.title, 120) || existing.title,
      h1: cleanText(req.body?.h1 ?? existing.h1, 180) || existing.h1,
      heroSubtitle: cleanText(req.body?.heroSubtitle ?? existing.heroSubtitle, 600),
      bodySections: Array.isArray(req.body?.bodySections) ? req.body.bodySections : existing.bodySections,
      featuredImage: cleanText(req.body?.featuredImage ?? existing.featuredImage, 400),
      metaTitle: cleanText(req.body?.metaTitle ?? existing.metaTitle, 160),
      metaDescription: cleanText(req.body?.metaDescription ?? existing.metaDescription, 320),
      isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : existing.isPublished,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };

    const saved = await repo.upsertContentPage(updated);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_PAGE',
      entityType: 'content_page',
      entityId: saved.id,
      summary: `Updated page "${saved.title}" (${saved.slug})`,
      beforeValue: { h1: existing.h1, title: existing.title, isPublished: existing.isPublished },
      afterValue: { h1: saved.h1, title: saved.title, isPublished: saved.isPublished },
    });
    res.json({ page: saved });
  });

  // Services CRUD
  app.get('/api/admin/services', requireStaffPermission('services'), async (_req, res) => {
    const services = await repo.getServices(true);
    res.json({ services });
  });

  app.post('/api/admin/services', requireStaffPermission('services'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const name = cleanText(req.body?.name, 120);
    const category = req.body?.category;
    if (!name || !['plumbing', 'heating', 'cooling', 'electrical'].includes(category)) {
      res.status(400).json({ error: 'Service name and valid category are required.' });
      return;
    }
    const existingAll = await repo.getServices(true);
    const slug = normalizeSlug(cleanText(req.body?.slug || name, 120), '/');
    if (existingAll.some((s) => s.slug === slug)) {
      res.status(409).json({ error: `A service with path ${slug} already exists.` });
      return;
    }

    const service: ServiceItem = {
      id: `svc-${crypto.randomUUID()}`,
      slug,
      category,
      name,
      shortDescription: cleanText(req.body?.shortDescription, 300),
      heroSubtitle: cleanText(req.body?.heroSubtitle, 400),
      highlights: Array.isArray(req.body?.highlights) ? req.body.highlights.map((h: unknown) => cleanText(h, 200)).filter(Boolean) : [],
      bodyParagraphs: Array.isArray(req.body?.bodyParagraphs) ? req.body.bodyParagraphs.map((p: unknown) => cleanText(p, 1500)).filter(Boolean) : [],
      imageUrl: cleanText(req.body?.imageUrl, 400) || '/src/assets/images/service_plumbing_faucet_1795827503658.jpg',
      ctaLabel: cleanText(req.body?.ctaLabel, 60) || 'Book a Service',
      ctaHref: sanitizeHref(cleanText(req.body?.ctaHref, 200) || '/contact-us#enquiry-form', '/contact-us#enquiry-form'),
      sortOrder: existingAll.length + 1,
      isFeatured: Boolean(req.body?.isFeatured),
      isPublished: req.body?.isPublished !== false,
      metaTitle: cleanText(req.body?.metaTitle, 160) || `${name} | Artisan Home Services`,
      metaDescription: cleanText(req.body?.metaDescription, 320) || cleanText(req.body?.shortDescription, 320),
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };

    const saved = await repo.upsertService(service);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_SERVICE',
      entityType: 'service',
      entityId: saved.id,
      summary: `Created service "${saved.name}" (${saved.slug})`,
      afterValue: saved,
    });
    res.status(201).json({ service: saved });
  });

  app.put('/api/admin/services/reorder', requireStaffPermission('services'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const orderedIds = Array.isArray(req.body?.orderedIds)
      ? req.body.orderedIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    await repo.reorderServices(orderedIds, actor.displayName);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'REORDER_SERVICES',
      entityType: 'service',
      entityId: 'list',
      summary: `Reordered ${orderedIds.length} services`,
      afterValue: orderedIds,
    });
    const services = await repo.getServices(true);
    res.json({ services });
  });

  app.put('/api/admin/services/:id', requireStaffPermission('services'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const services = await repo.getServices(true);
    const existing = services.find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    const updated: ServiceItem = {
      ...existing,
      name: cleanText(req.body?.name ?? existing.name, 120) || existing.name,
      category: ['plumbing', 'heating', 'cooling', 'electrical'].includes(req.body?.category)
        ? req.body.category
        : existing.category,
      shortDescription: cleanText(req.body?.shortDescription ?? existing.shortDescription, 300),
      heroSubtitle: cleanText(req.body?.heroSubtitle ?? existing.heroSubtitle, 400),
      highlights: Array.isArray(req.body?.highlights) ? req.body.highlights.map((h: unknown) => cleanText(h, 200)).filter(Boolean) : existing.highlights,
      bodyParagraphs: Array.isArray(req.body?.bodyParagraphs) ? req.body.bodyParagraphs.map((p: unknown) => cleanText(p, 1500)).filter(Boolean) : existing.bodyParagraphs,
      imageUrl: cleanText(req.body?.imageUrl ?? existing.imageUrl, 400) || existing.imageUrl,
      ctaLabel: cleanText(req.body?.ctaLabel ?? existing.ctaLabel, 60) || existing.ctaLabel,
      ctaHref: sanitizeHref(cleanText(req.body?.ctaHref ?? existing.ctaHref, 200), existing.ctaHref),
      isFeatured: typeof req.body?.isFeatured === 'boolean' ? req.body.isFeatured : existing.isFeatured,
      isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : existing.isPublished,
      metaTitle: cleanText(req.body?.metaTitle ?? existing.metaTitle, 160),
      metaDescription: cleanText(req.body?.metaDescription ?? existing.metaDescription, 320),
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };

    const saved = await repo.upsertService(updated);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_SERVICE',
      entityType: 'service',
      entityId: saved.id,
      summary: `Updated service "${saved.name}" (${saved.slug})`,
      beforeValue: { name: existing.name, isPublished: existing.isPublished, shortDescription: existing.shortDescription },
      afterValue: { name: saved.name, isPublished: saved.isPublished, shortDescription: saved.shortDescription },
    });
    res.json({ service: saved });
  });

  app.delete('/api/admin/services/:id', requireStaffPermission('services'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const services = await repo.getServices(true);
    const existing = services.find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    await repo.deleteService(existing.id);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'DELETE_SERVICE',
      entityType: 'service',
      entityId: existing.id,
      summary: `Deleted service "${existing.name}" (${existing.slug})`,
      beforeValue: existing,
    });
    res.json({ ok: true });
  });

  // Blog CRUD
  app.get('/api/admin/blog', requireStaffPermission('blog'), async (_req, res) => {
    const posts = await repo.getBlogPosts(true);
    res.json({ posts });
  });

  app.post('/api/admin/blog', requireStaffPermission('blog'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const title = cleanText(req.body?.title, 180);
    if (!title) {
      res.status(400).json({ error: 'Post title is required.' });
      return;
    }
    const existingAll = await repo.getBlogPosts(true);
    const slug = normalizeSlug(cleanText(req.body?.slug || title, 180), '/post');
    if (existingAll.some((p) => p.slug === slug)) {
      res.status(409).json({ error: `A blog post with slug ${slug} already exists.` });
      return;
    }

    const post: BlogPost = {
      id: `post-${crypto.randomUUID()}`,
      slug,
      title,
      excerpt: cleanText(req.body?.excerpt, 400),
      body: Array.isArray(req.body?.body) ? req.body.body.map((p: unknown) => cleanText(p, 2500)).filter(Boolean) : [],
      category: cleanText(req.body?.category, 60) || 'Home Care',
      featuredImage: cleanText(req.body?.featuredImage, 400) || '/src/assets/images/service_plumbing_faucet_1795827503658.jpg',
      imageAlt: cleanText(req.body?.imageAlt, 200) || title,
      seoTitle: cleanText(req.body?.seoTitle, 160) || `${title} | Artisan Home Services`,
      seoDescription: cleanText(req.body?.seoDescription, 320) || cleanText(req.body?.excerpt, 320),
      publishedAt: cleanText(req.body?.publishedAt, 20) || new Date().toISOString().slice(0, 10),
      isPublished: req.body?.isPublished !== false,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };

    const saved = await repo.upsertBlogPost(post);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_BLOG_POST',
      entityType: 'blog_post',
      entityId: saved.id,
      summary: `Created blog post "${saved.title}" (${saved.slug})`,
      afterValue: { title: saved.title, slug: saved.slug, isPublished: saved.isPublished },
    });
    res.status(201).json({ post: saved });
  });

  app.put('/api/admin/blog/:id', requireStaffPermission('blog'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const posts = await repo.getBlogPosts(true);
    const existing = posts.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    const updated: BlogPost = {
      ...existing,
      title: cleanText(req.body?.title ?? existing.title, 180) || existing.title,
      excerpt: cleanText(req.body?.excerpt ?? existing.excerpt, 400),
      body: Array.isArray(req.body?.body) ? req.body.body.map((p: unknown) => cleanText(p, 2500)).filter(Boolean) : existing.body,
      category: cleanText(req.body?.category ?? existing.category, 60) || existing.category,
      featuredImage: cleanText(req.body?.featuredImage ?? existing.featuredImage, 400) || existing.featuredImage,
      imageAlt: cleanText(req.body?.imageAlt ?? existing.imageAlt, 200),
      seoTitle: cleanText(req.body?.seoTitle ?? existing.seoTitle, 160),
      seoDescription: cleanText(req.body?.seoDescription ?? existing.seoDescription, 320),
      publishedAt: cleanText(req.body?.publishedAt ?? existing.publishedAt, 20) || existing.publishedAt,
      isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : existing.isPublished,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    const saved = await repo.upsertBlogPost(updated);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_BLOG_POST',
      entityType: 'blog_post',
      entityId: saved.id,
      summary: `Updated blog post "${saved.title}" (${saved.slug})`,
      beforeValue: { title: existing.title, isPublished: existing.isPublished },
      afterValue: { title: saved.title, isPublished: saved.isPublished },
    });
    res.json({ post: saved });
  });

  app.delete('/api/admin/blog/:id', requireStaffPermission('blog'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const posts = await repo.getBlogPosts(true);
    const existing = posts.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    await repo.deleteBlogPost(existing.id);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'DELETE_BLOG_POST',
      entityType: 'blog_post',
      entityId: existing.id,
      summary: `Deleted blog post "${existing.title}" (${existing.slug})`,
      beforeValue: { title: existing.title, slug: existing.slug },
    });
    res.json({ ok: true });
  });

  // FAQs CRUD
  app.get('/api/admin/faqs', requireStaffPermission('faqs'), async (_req, res) => {
    const faqs = await repo.getFaqs(true);
    res.json({ faqs });
  });

  app.post('/api/admin/faqs', requireStaffPermission('faqs'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const question = cleanText(req.body?.question, 240);
    const answer = cleanText(req.body?.answer, 1500);
    if (!question || !answer) {
      res.status(400).json({ error: 'Question and answer are required.' });
      return;
    }
    const existing = await repo.getFaqs(true);
    const faq: FaqItem = {
      id: `faq-${crypto.randomUUID()}`,
      question,
      answer,
      targetPage: ['home', 'plumbing', 'heating', 'cooling', 'electrical', 'all'].includes(req.body?.targetPage)
        ? req.body.targetPage
        : 'home',
      sortOrder: typeof req.body?.sortOrder === 'number' ? req.body.sortOrder : existing.length + 1,
      isPublished: req.body?.isPublished !== false,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    const saved = await repo.upsertFaq(faq);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_FAQ',
      entityType: 'faq',
      entityId: saved.id,
      summary: `Created FAQ "${saved.question}"`,
      afterValue: saved,
    });
    res.status(201).json({ faq: saved });
  });

  app.put('/api/admin/faqs/reorder', requireStaffPermission('faqs'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const orderedIds = Array.isArray(req.body?.orderedIds)
      ? req.body.orderedIds.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    await repo.reorderFaqs(orderedIds, actor.displayName);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'REORDER_FAQS',
      entityType: 'faq',
      entityId: 'list',
      summary: `Reordered ${orderedIds.length} FAQs`,
      afterValue: orderedIds,
    });
    const faqs = await repo.getFaqs(true);
    res.json({ faqs });
  });

  app.put('/api/admin/faqs/:id', requireStaffPermission('faqs'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const faqs = await repo.getFaqs(true);
    const existing = faqs.find((f) => f.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'FAQ not found.' });
      return;
    }
    const updated: FaqItem = {
      ...existing,
      question: cleanText(req.body?.question ?? existing.question, 240) || existing.question,
      answer: cleanText(req.body?.answer ?? existing.answer, 1500) || existing.answer,
      targetPage: ['home', 'plumbing', 'heating', 'cooling', 'electrical', 'all'].includes(req.body?.targetPage)
        ? req.body.targetPage
        : existing.targetPage,
      sortOrder: typeof req.body?.sortOrder === 'number' ? req.body.sortOrder : existing.sortOrder,
      isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : existing.isPublished,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    const saved = await repo.upsertFaq(updated);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_FAQ',
      entityType: 'faq',
      entityId: saved.id,
      summary: `Updated FAQ "${saved.question}"`,
      beforeValue: existing,
      afterValue: saved,
    });
    res.json({ faq: saved });
  });

  app.delete('/api/admin/faqs/:id', requireStaffPermission('faqs'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const faqs = await repo.getFaqs(true);
    const existing = faqs.find((f) => f.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'FAQ not found.' });
      return;
    }
    await repo.deleteFaq(existing.id);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'DELETE_FAQ',
      entityType: 'faq',
      entityId: existing.id,
      summary: `Deleted FAQ "${existing.question}"`,
      beforeValue: existing,
    });
    res.json({ ok: true });
  });

  // Promotions (manual active/inactive toggle only)
  app.get('/api/admin/promotions', requireStaffPermission('promotions'), async (_req, res) => {
    const promotions = await repo.getPromotions();
    res.json({ promotions });
  });

  app.post('/api/admin/promotions', requireStaffPermission('promotions'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const title = cleanText(req.body?.title, 140);
    const summary = cleanText(req.body?.summary, 320);
    if (!title || !summary) {
      res.status(400).json({ error: 'Promotion title and summary are required.' });
      return;
    }
    const promo: PromotionItem = {
      id: `promo-${crypto.randomUUID()}`,
      title,
      summary,
      ctaLabel: cleanText(req.body?.ctaLabel, 50) || 'Book a Service',
      ctaHref: sanitizeHref(cleanText(req.body?.ctaHref, 200) || '/contact-us#enquiry-form', '/contact-us#enquiry-form'),
      imageUrl: cleanText(req.body?.imageUrl, 400),
      isActive: Boolean(req.body?.isActive),
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    const saved = await repo.upsertPromotion(promo);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_PROMOTION',
      entityType: 'promotion',
      entityId: saved.id,
      summary: `Created promotion "${saved.title}" (active: ${saved.isActive})`,
      afterValue: saved,
    });
    res.status(201).json({ promotion: saved });
  });

  app.put('/api/admin/promotions/:id', requireStaffPermission('promotions'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const all = await repo.getPromotions();
    const existing = all.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Promotion not found.' });
      return;
    }
    const updated: PromotionItem = {
      ...existing,
      title: cleanText(req.body?.title ?? existing.title, 140) || existing.title,
      summary: cleanText(req.body?.summary ?? existing.summary, 320),
      ctaLabel: cleanText(req.body?.ctaLabel ?? existing.ctaLabel, 50) || existing.ctaLabel,
      ctaHref: sanitizeHref(cleanText(req.body?.ctaHref ?? existing.ctaHref, 200), existing.ctaHref),
      imageUrl: cleanText(req.body?.imageUrl ?? existing.imageUrl, 400),
      isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing.isActive,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.displayName,
    };
    const saved = await repo.upsertPromotion(updated);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_PROMOTION',
      entityType: 'promotion',
      entityId: saved.id,
      summary: `Updated promotion "${saved.title}" (active: ${saved.isActive})`,
      beforeValue: { isActive: existing.isActive, title: existing.title },
      afterValue: { isActive: saved.isActive, title: saved.title },
    });
    res.json({ promotion: saved });
  });

  app.delete('/api/admin/promotions/:id', requireStaffPermission('promotions'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const all = await repo.getPromotions();
    const existing = all.find((p) => p.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Promotion not found.' });
      return;
    }
    await repo.deletePromotion(existing.id);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'DELETE_PROMOTION',
      entityType: 'promotion',
      entityId: existing.id,
      summary: `Deleted promotion "${existing.title}"`,
      beforeValue: existing,
    });
    res.json({ ok: true });
  });

  // Service Requests Inbox & Authenticated Photo Retrieval
  app.get('/api/admin/inquiries', requireStaffPermission('inquiries'), async (_req, res) => {
    const enquiries = await repo.getEnquiries();
    res.json({ enquiries });
  });

  app.get('/api/admin/inquiries/:id/photos/:photoId', requireStaffPermission('inquiries'), async (req, res) => {
    const photo = await repo.getEnquiryPhotoData(req.params.id, req.params.photoId);
    if (!photo) {
      res.status(404).json({ error: 'Photograph not found.' });
      return;
    }
    res.setHeader('Content-Type', photo.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(photo.buffer);
  });

  app.patch('/api/admin/inquiries/:id', requireStaffPermission('inquiries'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const existing = await repo.getEnquiryById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }

    const nextStatus = req.body?.status ?? existing.status;
    if (!isValidEnquiryStatus(nextStatus)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }

    const noteText = cleanText(req.body?.note, 1500);
    const nextNotes: EnquiryNote[] = [...existing.internalNotes];
    if (noteText) {
      nextNotes.unshift({
        id: `note-${crypto.randomUUID()}`,
        authorId: actor.id,
        authorName: actor.displayName,
        note: noteText,
        createdAt: new Date().toISOString(),
      });
    }

    const saved = await repo.updateEnquiryStatusAndNotes(existing.id, nextStatus, nextNotes, {
      id: actor.id,
      displayName: actor.displayName,
    });
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_ENQUIRY',
      entityType: 'enquiry',
      entityId: existing.id,
      summary: `${actor.displayName} attended to ${existing.firstName} ${existing.lastName}: status ${existing.status} -> ${nextStatus}${noteText ? ' + added note' : ''}`,
      beforeValue: { status: existing.status, attendedByName: existing.attendedByName, notesCount: existing.internalNotes.length },
      afterValue: { status: nextStatus, attendedByName: actor.displayName, notesCount: nextNotes.length },
    });
    res.json({ enquiry: saved });
  });

  app.post('/api/admin/inquiries/:id/retry-email', requireStaffPermission('inquiries'), async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const existing = await repo.getEnquiryById(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    const settings = await repo.getSettings();
    const emailResult = await sendEnquiryEmails(existing, settings, resolveAppUrl(req));
    const updated = await repo.updateEnquiryDeliveryStatus(
      existing.id,
      emailResult.customerStatus,
      emailResult.artisanStatus,
      emailResult.error,
    );
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'RETRY_ENQUIRY_EMAIL',
      entityType: 'enquiry',
      entityId: existing.id,
      summary: `Retried Resend emails for ${existing.firstName} ${existing.lastName} (customer: ${emailResult.customerStatus}, artisan: ${emailResult.artisanStatus})`,
    });
    res.json({ enquiry: updated, emailDelivery: emailResult });
  });

  // GA4 Analytics
  app.get('/api/admin/analytics', requireStaffPermission('analytics'), async (req, res) => {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
    const analytics = await fetchGa4AnalyticsOverview(days);
    res.json(analytics);
  });

  // Admin-only Users & Audit Log
  app.get('/api/admin/users', requireRoleAdmin, async (_req, res) => {
    const users = await repo.listUsers();
    res.json({ users });
  });

  app.post('/api/admin/users', requireRoleAdmin, async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const email = cleanText(req.body?.email, 160).toLowerCase();
    const displayName = cleanText(req.body?.displayName, 80);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role === 'admin' ? 'admin' : 'staff';
    const permissions = role === 'admin' ? [...ALL_STAFF_PERMISSIONS] : sanitizePermissions(req.body?.permissions);

    if (!email.includes('@') || displayName.length < 2 || password.length < 5) {
      res.status(400).json({ error: 'Valid email, name, and password (5+ characters) are required.' });
      return;
    }

    const existing = await repo.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'A user with that email already exists.' });
      return;
    }

    const created = await repo.createUser({
      email,
      displayName,
      passwordHash: hashPassword(password),
      role,
      permissions,
    });

    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'CREATE_USER',
      entityType: 'admin_user',
      entityId: created.id,
      summary: `Created ${created.role} account for ${created.displayName} (${created.email})`,
      afterValue: created,
    });

    res.status(201).json({ user: created });
  });

  app.patch('/api/admin/users/:id', requireRoleAdmin, async (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const users = await repo.listUsers();
    const target = users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.id === actor.id && req.body?.isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
      return;
    }

    const nextRole = req.body?.role === 'admin' ? 'admin' : req.body?.role === 'staff' ? 'staff' : target.role;
    const nextPermissions =
      nextRole === 'admin'
        ? [...ALL_STAFF_PERMISSIONS]
        : req.body?.permissions !== undefined
          ? sanitizePermissions(req.body.permissions)
          : target.permissions;

    const patch: Parameters<typeof repo.updateUser>[1] = {
      displayName: req.body?.displayName ? cleanText(req.body.displayName, 80) : undefined,
      role: nextRole,
      permissions: nextPermissions,
      isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : undefined,
    };

    if (typeof req.body?.password === 'string' && req.body.password.length >= 5) {
      patch.passwordHash = hashPassword(req.body.password);
    }

    const updated = await repo.updateUser(target.id, patch);
    await repo.addAuditLog({
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action: 'UPDATE_USER',
      entityType: 'admin_user',
      entityId: target.id,
      summary: `Updated user ${target.displayName} (role: ${nextRole}, active: ${updated?.isActive})`,
      beforeValue: target,
      afterValue: updated,
    });
    res.json({ user: updated });
  });

  app.get('/api/admin/audit-logs', requireRoleAdmin, async (req, res) => {
    const limit = Math.min(300, Math.max(20, Number(req.query.limit) || 150));
    const logs = await repo.listAuditLogs(limit);
    res.json({ logs });
  });

  app.get('/api/admin/integrations', async (_req, res) => {
    const settings = await repo.getSettings();
    const status = await getIntegrationStatus(settings);
    res.json({ status });
  });

  // Frontend serving (Vite middleware in dev, dist/ in production)
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'));
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Artisan Home Services server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Artisan server:', err);
  process.exit(1);
});
