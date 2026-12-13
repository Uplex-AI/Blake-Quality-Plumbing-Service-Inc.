import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { Repository } from '../server/db/repository';
import {
  extractTokenFromRequest,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyCsrfIfCookieAuth,
  verifyPassword,
} from '../server/auth';
import {
  fetchGa4AnalyticsOverview,
  getArtisanNotificationEmail,
  isGa4DataApiConfigured,
  isResendConfigured,
  sendContactMessageEmails,
  sendEnquiryEmails,
} from '../server/integrations';
import { saveValidatedPhotoToDisk } from '../server/storage/photoStorage';
import { buildRobotsTxt, buildSitemapXml } from '../server/seo';
import { ALL_STAFF_PERMISSIONS, cleanText, hasPermission, isValidEnquiryStatus, normalizeSlug, sanitizeHref, validateContactEmailInput, validateEnquiryInput } from '../src/shared/validators';
import type { AdminUser, BlogPost, ContentPage, Enquiry, EnquiryNote, FaqItem, PromotionItem, ServiceItem, SiteSettings, StaffPermission } from '../src/shared/types';

const COOKIE = 'artisan_admin_session';

let repositoryPromise: Promise<Repository> | null = null;

function repository(): Promise<Repository> {
  if (!repositoryPromise) {
    repositoryPromise = (async () => {
      const repo = new Repository();
      await repo.init();
      return repo;
    })();
  }
  return repositoryPromise;
}

function applyBindings(env: unknown) {
  if (!env || typeof env !== 'object') return;
  for (const [key, value] of Object.entries(env as Record<string, unknown>)) {
    if (typeof value === 'string') process.env[key] = value;
  }
}

function tokenOf(c: { req: { header: (name: string) => string | undefined; method: string; url: string } }) {
  return extractTokenFromRequest({
    headers: {
      authorization: c.req.header('authorization'),
      cookie: c.req.header('cookie'),
      origin: c.req.header('origin'),
      host: c.req.header('host'),
      'x-requested-with': c.req.header('x-requested-with'),
      'x-forwarded-host': c.req.header('x-forwarded-host'),
    },
    method: c.req.method,
  } as never);
}

async function actor(c: Parameters<typeof tokenOf>[0]): Promise<AdminUser | null> {
  const { token } = tokenOf(c);
  if (!token) return null;
  const repo = await repository();
  const user = await repo.resolveSession(hashSessionToken(token));
  return user && user.isActive ? user : null;
}

function appUrl(c: { req: { url: string } }) {
  if (process.env.APP_URL?.trim()) return process.env.APP_URL.trim().replace(/\/$/, '');
  const url = new URL(c.req.url);
  return `${url.protocol}//${url.host}`;
}

function remember(c: { req: { url: string } }, token: string) {
  setCookie(c as never, COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
}

export const app = new Hono<{ Bindings: Record<string, string | undefined> }>();

app.use('*', async (c, next) => {
  applyBindings(c.env);
  await next();
});

app.get('/api/health', async (c) => {
  const repo = await repository();
  const db = await repo.checkDatabaseHealth();
  return c.json({
    ok: true,
    databaseConnected: db.connected,
    databaseMode: db.mode,
    databaseMessage: db.message,
    resendConfigured: isResendConfigured(),
    resendFromEmail: process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL || null,
    artisanNotificationEmail: getArtisanNotificationEmail(),
    ga4MeasurementConfigured: Boolean(process.env.VITE_GA4_MEASUREMENT_ID),
    ga4DataApiConfigured: isGa4DataApiConfigured(),
    paviorConfigured: false,
    whatsappConfigured: false,
    monitoringConfigured: false,
  });
});

app.get('/api/public/bootstrap', async (c) => {
  const repo = await repository();
  return c.json(await repo.getPublicBootstrap());
});

app.post('/api/enquiries', async (c) => {
  const repo = await repository();
  const contentType = c.req.header('content-type') || '';
  let body: Record<string, unknown> = {};
  const photos = [];
  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.parseBody({ all: true });
    for (const [key, value] of Object.entries(form)) {
      if (typeof value === 'string') body[key] = value;
    }
    const files = form.photos;
    const list = Array.isArray(files) ? files : files ? [files] : [];
    for (const file of list) {
      if (!(file instanceof File)) continue;
      const buffer = Buffer.from(await file.arrayBuffer());
      photos.push(saveValidatedPhotoToDisk({ buffer, originalName: file.name, mimeType: file.type }));
    }
  } else {
    body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  }
  const minDateYmd = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const validation = validateEnquiryInput(body, { minDateYmd });
  if (!validation.valid || !validation.data) {
    return c.json({ error: 'Please check the highlighted fields.', fieldErrors: validation.errors }, 400);
  }
  const now = new Date().toISOString();
  const enquiry: Enquiry = {
    id: `enq-${crypto.randomUUID()}`,
    ...validation.data,
    status: 'New',
    internalNotes: [],
    customerEmailStatus: 'not_configured',
    artisanEmailStatus: 'not_configured',
    createdAt: now,
    updatedAt: now,
  };
  await repo.createEnquiry(enquiry, photos);
  const settings = await repo.getSettings();
  const emailResult = await sendEnquiryEmails(enquiry, settings, appUrl(c));
  const updated = await repo.updateEnquiryDeliveryStatus(enquiry.id, emailResult.customerStatus, emailResult.artisanStatus, emailResult.error);
  return c.json({
    enquiryId: enquiry.id,
    enquiry: updated ?? enquiry,
    emailDelivery: emailResult,
    acknowledgement: `Thank you. ${settings.brandName} received your ${enquiry.serviceRequested} request. It is not a scheduled visit until the office confirms it. Call ${settings.phoneDisplay} if you need the office sooner.`,
  }, 201);
});

app.post('/api/contact', async (c) => {
  const repo = await repository();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const validation = validateContactEmailInput(body);
  if (!validation.valid || !validation.data) {
    return c.json({ error: 'Please check the highlighted fields.', fieldErrors: validation.errors }, 400);
  }
  const { name, email, phone, subject, message } = validation.data;
  const parts = name.split(/\s+/).filter(Boolean);
  const now = new Date().toISOString();
  const enquiry: Enquiry = {
    id: `msg-${crypto.randomUUID()}`,
    firstName: parts[0] || name,
    lastName: parts.slice(1).join(' ') || '-',
    email,
    phone: phone || 'Not provided',
    address: 'Email contact form',
    serviceRequested: `Contact email — ${subject}`,
    message,
    status: 'New',
    internalNotes: [],
    customerEmailStatus: 'not_configured',
    artisanEmailStatus: 'not_configured',
    createdAt: now,
    updatedAt: now,
  };
  await repo.createEnquiry(enquiry, []);
  const settings = await repo.getSettings();
  const emailResult = await sendContactMessageEmails(validation.data, settings);
  await repo.updateEnquiryDeliveryStatus(enquiry.id, emailResult.customerStatus, emailResult.artisanStatus, emailResult.error);
  return c.json({
    contactId: enquiry.id,
    emailDelivery: emailResult,
    acknowledgement: `Thank you. ${settings.brandName} received your message. For urgent repairs, call ${settings.phoneDisplay}.`,
  }, 201);
});

app.get('/api/auth/status', async (c) => {
  const user = await actor(c);
  const repo = await repository();
  return c.json({
    needsBootstrap: (await repo.countAdminUsers()) === 0,
    hasEnvPasscode: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE),
    user,
  });
});

app.post('/api/auth/bootstrap', async (c) => {
  const repo = await repository();
  if ((await repo.countAdminUsers()) > 0) return c.json({ error: 'Initial administrator account has already been set up.' }, 409);
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = cleanText(body.email, 160).toLowerCase();
  const displayName = cleanText(body.displayName, 80);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email.includes('@') || displayName.length < 2 || password.length < 8) {
    return c.json({ error: 'Provide a valid email, display name, and a password of at least 8 characters.' }, 400);
  }
  const user = await repo.createUser({
    email,
    displayName,
    passwordHash: hashPassword(password),
    role: 'admin',
    permissions: [...ALL_STAFF_PERMISSIONS],
  });
  const session = generateSessionToken();
  await repo.createSession(user.id, session.tokenHash, session.expiresAt);
  remember(c, session.rawToken);
  return c.json({ user, token: session.rawToken }, 201);
});

app.post('/api/auth/login', async (c) => {
  const repo = await repository();
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = cleanText(body.email, 160).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const found = await repo.findUserByEmail(email);
  if (!found || !found.isActive || !verifyPassword(password, found.passwordHash)) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }
  const session = generateSessionToken();
  await repo.createSession(found.id, session.tokenHash, session.expiresAt);
  remember(c, session.rawToken);
  const { passwordHash: _password, ...safeUser } = found;
  return c.json({ user: safeUser, token: session.rawToken });
});

app.post('/api/auth/logout', async (c) => {
  const repo = await repository();
  const { token } = tokenOf(c);
  if (token) await repo.deleteSession(hashSessionToken(token));
  deleteCookie(c, COOKIE, { path: '/' });
  return c.json({ ok: true });
});

app.use('/api/admin/*', async (c, next) => {
  const extracted = tokenOf(c);
  if (!verifyCsrfIfCookieAuth({ headers: { 'x-requested-with': c.req.header('x-requested-with'), origin: c.req.header('origin'), host: c.req.header('host') }, method: c.req.method } as never, extracted.viaCookie)) {
    return c.json({ error: 'Missing required request header.' }, 403);
  }
  const user = await actor(c);
  if (!user) return c.json({ error: 'Sign in required.' }, 401);
  await next();
});

async function currentUser(c: Parameters<typeof tokenOf>[0]): Promise<AdminUser> {
  const user = await actor(c);
  if (!user) throw new Error('Sign in required.');
  return user;
}

function allow(user: AdminUser, permission: StaffPermission) {
  return user.role === 'admin' || hasPermission(user, permission);
}

app.get('/api/admin/overview', async (c) => {
  const repo = await repository();
  const user = await currentUser(c);
  const [settings, enquiries, services, blogPosts, faqs, promotions] = await Promise.all([
    repo.getSettings(),
    repo.getEnquiries(),
    repo.getServices(true),
    repo.getBlogPosts(true),
    repo.getFaqs(true),
    repo.getPromotions(),
  ]);
  const integrations = {
    databaseConnected: true,
    databaseMode: (await repo.checkDatabaseHealth()).mode,
    databaseMessage: (await repo.checkDatabaseHealth()).message,
    resendConfigured: isResendConfigured(),
    resendFromEmail: process.env.EMAIL_FROM || null,
    artisanNotificationEmail: getArtisanNotificationEmail(settings.email),
    ga4MeasurementConfigured: false,
    ga4DataApiConfigured: false,
    paviorConfigured: false,
    whatsappConfigured: false,
    monitoringConfigured: false,
  };
  return c.json({
    user,
    integrations,
    counts: {
      enquiriesTotal: enquiries.length,
      enquiriesByStatus: {
        New: enquiries.filter((item) => item.status === 'New').length,
        Contacted: enquiries.filter((item) => item.status === 'Contacted').length,
        Scheduled: enquiries.filter((item) => item.status === 'Scheduled').length,
        Completed: enquiries.filter((item) => item.status === 'Completed').length,
      },
      servicesPublished: services.filter((item) => item.isPublished).length,
      servicesTotal: services.length,
      blogPostsPublished: blogPosts.filter((item) => item.isPublished).length,
      faqsPublished: faqs.filter((item) => item.isPublished).length,
      activePromotions: promotions.filter((item) => item.isActive).length,
    },
    recentEnquiries: enquiries.slice(0, 5),
    analytics: await fetchGa4AnalyticsOverview(30),
  });
});

app.get('/api/admin/content', async (c) => {
  const repo = await repository();
  return c.json({ settings: await repo.getSettings(), pages: await repo.getContentPages(true) });
});

app.put('/api/admin/settings', async (c) => {
  const repo = await repository();
  const user = await currentUser(c);
  if (!allow(user, 'content')) return c.json({ error: 'You do not have permission to edit the website.' }, 403);
  const before = await repo.getSettings();
  const body = (await c.req.json()) as Partial<SiteSettings>;
  const settings = await repo.updateSettings({ ...before, ...body }, user.displayName);
  return c.json({ settings });
});

app.put('/api/admin/pages/:id', async (c) => {
  const repo = await repository();
  const user = await currentUser(c);
  const pages = await repo.getContentPages(true);
  const existing = pages.find((page) => page.id === c.req.param('id'));
  if (!existing) return c.json({ error: 'Page not found.' }, 404);
  const body = (await c.req.json()) as Partial<ContentPage>;
  const page = await repo.upsertContentPage({ ...existing, ...body, id: existing.id, updatedAt: new Date().toISOString(), updatedBy: user.displayName });
  return c.json({ page });
});

app.get('/api/admin/services', async (c) => c.json({ services: await (await repository()).getServices(true) }));

app.post('/api/admin/services', async (c) => {
  const repo = await repository();
  const user = await currentUser(c);
  const body = (await c.req.json()) as Partial<ServiceItem>;
  const name = cleanText(body.name, 120);
  if (!name) return c.json({ error: 'Service name is required.' }, 400);
  const existing = await repo.getServices(true);
  const slug = normalizeSlug(cleanText(body.slug || name, 120), '/');
  const service = await repo.upsertService({
    id: `svc-${crypto.randomUUID()}`,
    slug,
    category: body.category || 'plumbing',
    name,
    shortDescription: cleanText(body.shortDescription, 300),
    heroSubtitle: cleanText(body.heroSubtitle, 400),
    highlights: body.highlights || [],
    bodyParagraphs: body.bodyParagraphs || [],
    imageUrl: body.imageUrl || '/assets/blake-quality-plumbing/hero-poster.jpg',
    ctaLabel: body.ctaLabel || 'Request service',
    ctaHref: sanitizeHref(body.ctaHref || '/contact-us', '/contact-us'),
    sortOrder: existing.length + 1,
    isFeatured: Boolean(body.isFeatured),
    isPublished: body.isPublished !== false,
    metaTitle: body.metaTitle || name,
    metaDescription: body.metaDescription || '',
    updatedAt: new Date().toISOString(),
    updatedBy: user.displayName,
  });
  return c.json({ service }, 201);
});

app.put('/api/admin/services/reorder', async (c) => {
  const repo = await repository();
  const body = (await c.req.json()) as { orderedIds?: string[] };
  await repo.reorderServices(body.orderedIds || [], (await currentUser(c)).displayName);
  return c.json({ services: await repo.getServices(true) });
});

app.put('/api/admin/services/:id', async (c) => {
  const repo = await repository();
  const existing = (await repo.getServices(true)).find((item) => item.id === c.req.param('id'));
  if (!existing) return c.json({ error: 'Service not found.' }, 404);
  const body = (await c.req.json()) as Partial<ServiceItem>;
  const service = await repo.upsertService({ ...existing, ...body, id: existing.id, updatedAt: new Date().toISOString(), updatedBy: (await currentUser(c)).displayName });
  return c.json({ service });
});

app.delete('/api/admin/services/:id', async (c) => {
  await (await repository()).deleteService(c.req.param('id'));
  return c.json({ ok: true });
});

app.get('/api/admin/blog', async (c) => c.json({ posts: await (await repository()).getBlogPosts(true) }));
app.post('/api/admin/blog', async (c) => {
  const body = (await c.req.json()) as Partial<BlogPost>;
  const now = new Date().toISOString();
  const post = await (await repository()).upsertBlogPost({
    id: body.id || `post-${crypto.randomUUID()}`,
    slug: body.slug || `/post/${normalizeSlug(body.title || 'tip', '')}`,
    title: body.title || 'Untitled',
    excerpt: body.excerpt || '',
    body: body.body || [],
    category: body.category || 'Tips',
    featuredImage: body.featuredImage || '',
    imageAlt: body.imageAlt || '',
    seoTitle: body.seoTitle || body.title || '',
    seoDescription: body.seoDescription || '',
    publishedAt: body.publishedAt || now,
    isPublished: body.isPublished !== false,
    updatedAt: now,
    updatedBy: (await currentUser(c)).displayName,
  });
  return c.json({ post }, 201);
});
app.put('/api/admin/blog/:id', async (c) => {
  const repo = await repository();
  const existing = (await repo.getBlogPosts(true)).find((item) => item.id === c.req.param('id'));
  if (!existing) return c.json({ error: 'Tip not found.' }, 404);
  const body = (await c.req.json()) as Partial<BlogPost>;
  return c.json({ post: await repo.upsertBlogPost({ ...existing, ...body, id: existing.id, updatedAt: new Date().toISOString(), updatedBy: (await currentUser(c)).displayName }) });
});
app.delete('/api/admin/blog/:id', async (c) => {
  await (await repository()).deleteBlogPost(c.req.param('id'));
  return c.json({ ok: true });
});

app.get('/api/admin/faqs', async (c) => c.json({ faqs: await (await repository()).getFaqs(true) }));
app.post('/api/admin/faqs', async (c) => {
  const body = (await c.req.json()) as Partial<FaqItem>;
  const faq = await (await repository()).upsertFaq({
    id: body.id || `faq-${crypto.randomUUID()}`,
    question: body.question || '',
    answer: body.answer || '',
    targetPage: body.targetPage || 'home',
    sortOrder: body.sortOrder ?? 1,
    isPublished: body.isPublished !== false,
    updatedAt: new Date().toISOString(),
    updatedBy: (await currentUser(c)).displayName,
  });
  return c.json({ faq }, 201);
});
app.put('/api/admin/faqs/reorder', async (c) => {
  const body = (await c.req.json()) as { orderedIds?: string[] };
  const repo = await repository();
  await repo.reorderFaqs(body.orderedIds || [], (await currentUser(c)).displayName);
  return c.json({ faqs: await repo.getFaqs(true) });
});
app.put('/api/admin/faqs/:id', async (c) => {
  const repo = await repository();
  const existing = (await repo.getFaqs(true)).find((item) => item.id === c.req.param('id'));
  if (!existing) return c.json({ error: 'Question not found.' }, 404);
  const body = (await c.req.json()) as Partial<FaqItem>;
  return c.json({ faq: await repo.upsertFaq({ ...existing, ...body, id: existing.id, updatedAt: new Date().toISOString(), updatedBy: (await currentUser(c)).displayName }) });
});
app.delete('/api/admin/faqs/:id', async (c) => {
  await (await repository()).deleteFaq(c.req.param('id'));
  return c.json({ ok: true });
});

app.get('/api/admin/promotions', async (c) => c.json({ promotions: await (await repository()).getPromotions() }));
app.post('/api/admin/promotions', async (c) => {
  const body = (await c.req.json()) as Partial<PromotionItem>;
  const promotion = await (await repository()).upsertPromotion({
    id: body.id || `promo-${crypto.randomUUID()}`,
    title: body.title || '',
    summary: body.summary || '',
    ctaLabel: body.ctaLabel || 'Call',
    ctaHref: body.ctaHref || '/contact-us',
    imageUrl: body.imageUrl || '',
    isActive: Boolean(body.isActive),
    updatedAt: new Date().toISOString(),
    updatedBy: (await currentUser(c)).displayName,
  });
  return c.json({ promotion }, 201);
});
app.put('/api/admin/promotions/:id', async (c) => {
  const repo = await repository();
  const existing = (await repo.getPromotions()).find((item) => item.id === c.req.param('id'));
  if (!existing) return c.json({ error: 'Promotion not found.' }, 404);
  const body = (await c.req.json()) as Partial<PromotionItem>;
  return c.json({ promotion: await repo.upsertPromotion({ ...existing, ...body, id: existing.id, updatedAt: new Date().toISOString(), updatedBy: (await currentUser(c)).displayName }) });
});
app.delete('/api/admin/promotions/:id', async (c) => {
  await (await repository()).deletePromotion(c.req.param('id'));
  return c.json({ ok: true });
});

app.get('/api/admin/inquiries', async (c) => c.json({ enquiries: await (await repository()).getEnquiries() }));

app.get('/api/admin/inquiries/:id/photos/:photoId', async (c) => {
  const photo = await (await repository()).getEnquiryPhotoData(c.req.param('id'), c.req.param('photoId'));
  if (!photo) return c.json({ error: 'Photograph not found.' }, 404);
  return new Response(new Uint8Array(photo.buffer), { headers: { 'Content-Type': photo.mimeType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
});

app.get('/api/media/:id', async (c) => {
  const repo = await repository();
  const enquiries = await repo.getEnquiries();
  for (const enquiry of enquiries) {
    const photo = await repo.getEnquiryPhotoData(enquiry.id, c.req.param('id'));
    if (photo) {
      return new Response(new Uint8Array(photo.buffer), { headers: { 'Content-Type': photo.mimeType, 'Cache-Control': 'private, no-store' } });
    }
  }
  return c.json({ error: 'Not found.' }, 404);
});

app.patch('/api/admin/inquiries/:id', async (c) => {
  const repo = await repository();
  const user = await currentUser(c);
  const existing = await repo.getEnquiryById(c.req.param('id'));
  if (!existing) return c.json({ error: 'Enquiry not found.' }, 404);
  const body = (await c.req.json()) as { status?: string; note?: string };
  const nextStatus = body.status || existing.status;
  if (!isValidEnquiryStatus(nextStatus)) return c.json({ error: 'Invalid enquiry status.' }, 400);
  const notes: EnquiryNote[] = [...existing.internalNotes];
  const noteText = cleanText(body.note, 1500);
  if (noteText) {
    notes.unshift({ id: `note-${crypto.randomUUID()}`, authorId: user.id, authorName: user.displayName, note: noteText, createdAt: new Date().toISOString() });
  }
  const saved = await repo.updateEnquiryStatusAndNotes(existing.id, nextStatus, notes, { id: user.id, displayName: user.displayName });
  if (existing.status !== 'Scheduled' && nextStatus === 'Scheduled' && saved) {
    const settings = await repo.getSettings();
    const emailResult = await sendEnquiryEmails({ ...saved, message: `Your request is marked scheduled. ${saved.preferredDate ? `You asked for ${saved.preferredDate}. The office will confirm that date.` : 'The office will confirm the visit details.'}` }, settings, appUrl(c));
    await repo.updateEnquiryDeliveryStatus(saved.id, emailResult.customerStatus, emailResult.artisanStatus, emailResult.error);
  }
  return c.json({ enquiry: saved });
});

app.post('/api/admin/inquiries/:id/retry-email', async (c) => {
  const repo = await repository();
  const existing = await repo.getEnquiryById(c.req.param('id'));
  if (!existing) return c.json({ error: 'Enquiry not found.' }, 404);
  const settings = await repo.getSettings();
  const emailResult = await sendEnquiryEmails(existing, settings, appUrl(c));
  const enquiry = await repo.updateEnquiryDeliveryStatus(existing.id, emailResult.customerStatus, emailResult.artisanStatus, emailResult.error);
  return c.json({ enquiry, emailDelivery: emailResult });
});

app.get('/api/admin/analytics', async (c) => c.json(await fetchGa4AnalyticsOverview(Number(c.req.query('days')) || 30)));
app.get('/api/admin/users', async (c) => c.json({ users: await (await repository()).listUsers() }));
app.post('/api/admin/users', async (c) => {
  const body = (await c.req.json()) as { email?: string; displayName?: string; password?: string; role?: 'admin' | 'staff'; permissions?: StaffPermission[] };
  const user = await (await repository()).createUser({
    email: cleanText(body.email, 160).toLowerCase(),
    displayName: cleanText(body.displayName, 80),
    passwordHash: hashPassword(body.password || 'change-me-please'),
    role: body.role === 'staff' ? 'staff' : 'admin',
    permissions: body.permissions || [...ALL_STAFF_PERMISSIONS],
  });
  return c.json({ user }, 201);
});
app.patch('/api/admin/users/:id', async (c) => {
  const body = (await c.req.json()) as { displayName?: string; role?: 'admin' | 'staff'; permissions?: StaffPermission[]; isActive?: boolean; password?: string };
  const user = await (await repository()).updateUser(c.req.param('id'), {
    ...body,
    passwordHash: body.password ? hashPassword(body.password) : undefined,
  });
  if (!user) return c.json({ error: 'User not found.' }, 404);
  return c.json({ user });
});
app.get('/api/admin/audit-logs', async (c) => c.json({ logs: await (await repository()).listAuditLogs(Number(c.req.query('limit')) || 150) }));
app.get('/api/admin/integrations', async (c) => {
  const health = await (await repository()).checkDatabaseHealth();
  return c.json({
    status: {
      databaseConnected: health.connected,
      databaseMode: health.mode,
      databaseMessage: health.message,
      resendConfigured: isResendConfigured(),
      resendFromEmail: process.env.EMAIL_FROM || null,
      artisanNotificationEmail: getArtisanNotificationEmail(),
      ga4MeasurementConfigured: false,
      ga4DataApiConfigured: false,
      paviorConfigured: false,
      whatsappConfigured: false,
      monitoringConfigured: false,
    },
  });
});

app.get('/sitemap.xml', async (c) => {
  const repo = await repository();
  const [pages, services, posts] = await Promise.all([repo.getContentPages(false), repo.getServices(false), repo.getBlogPosts(false)]);
  return c.body(buildSitemapXml(appUrl(c), pages, services, posts), 200, { 'Content-Type': 'application/xml; charset=utf-8' });
});

app.get('/robots.txt', (c) => c.body(buildRobotsTxt(appUrl(c)), 200, { 'Content-Type': 'text/plain; charset=utf-8' }));

export async function handleRequest(request: Request, env: unknown): Promise<Response> {
  applyBindings(env);
  return app.fetch(request, env as Record<string, string | undefined>);
}
