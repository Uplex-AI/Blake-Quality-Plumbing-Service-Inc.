import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveDatabaseConnectionConfig } from '../env';
import { createNeonPool, type DbClient } from './neonPool';
import { hashPassword } from '../auth';
import { readPhotoFromDisk, type StoredPhotoPayload } from '../storage/photoStorage';
import { applyLegacyIntroUpgrade, shouldResetLegacySeasonalPromo, shouldUpgradeLegacyIntroCopy } from './seedUpgrade';
import { ALL_STAFF_PERMISSIONS } from '../../src/shared/validators';
import type {
  AdminUser,
  AuditLogEntry,
  BlogPost,
  BookingServiceCategory,
  ContentPage,
  Enquiry,
  EnquiryNote,
  EnquiryPhoto,
  EnquiryStatus,
  FaqItem,
  PromotionItem,
  PublicBootstrapPayload,
  ServiceItem,
  SiteSettings,
  StaffPermission,
  UserRole,
} from '../../src/shared/types';
import {
  INITIAL_BLOG_POSTS,
  INITIAL_CONTENT_PAGES,
  INITIAL_FAQS,
  INITIAL_PROMOTION,
  INITIAL_SERVICES,
  INITIAL_SITE_SETTINGS,
  SERVICE_AREAS_DATA,
} from '../../src/shared/routesCatalog';

interface StoredAdminUser extends AdminUser {
  passwordHash: string;
}

interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  createdAt: string;
}

interface LocalStoreData {
  users: StoredAdminUser[];
  sessions: StoredSession[];
  settings: SiteSettings;
  pages: ContentPage[];
  services: ServiceItem[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  promotions: PromotionItem[];
  enquiries: Enquiry[];
  auditLogs: AuditLogEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LOCAL_STORE_PATH = path.join(DATA_DIR, 'local-store.json');

export class Repository {
  private pool: DbClient | null = null;
  private migrationUrl: string | null = null;
  private initPromise: Promise<void> | null = null;
  private localStore: LocalStoreData | null = null;

  constructor() {
    const dbConfig = resolveDatabaseConnectionConfig(process.env);
    if (dbConfig.runtimeUrl) {
      this.migrationUrl = dbConfig.migrationUrl;
      this.pool = createNeonPool(dbConfig.runtimeUrl);
    }
  }

  async init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.performInit();
    }
    return this.initPromise;
  }

  private async performInit(): Promise<void> {
    if (this.pool) {
      const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'server/db/schema.sql'), 'utf-8');
      await this.pool.query(schemaSql);
      await this.seedNeonIfEmpty();
    } else {
      this.ensureLocalStore();
    }
  }

  private ensureLocalStore(): LocalStoreData {
    if (this.localStore) return this.localStore;
    try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      try {
        const raw = fs.readFileSync(LOCAL_STORE_PATH, 'utf-8');
        this.localStore = JSON.parse(raw) as LocalStoreData;
        const defaultEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'office@blakequalityplumbing.local').trim().toLowerCase();
        const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || '12345';
        let changed = false;
        if (!this.localStore.users.some((u) => u.email.toLowerCase() === defaultEmail)) {
          this.localStore.users.push({
            id: 'usr-artisan-owner',
            email: defaultEmail,
            displayName: 'Tia Blake',
            passwordHash: hashPassword(defaultPassword),
            role: 'admin',
            permissions: [...ALL_STAFF_PERMISSIONS],
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          changed = true;
        }
        if (shouldUpgradeLegacyIntroCopy(this.localStore.settings)) {
          this.localStore.settings = applyLegacyIntroUpgrade(this.localStore.settings);
          changed = true;
        }
        if (changed) {
          this.saveLocalStore();
        }
        return this.localStore;
      } catch {
        // Fall through to clean seed
      }
    }
    } catch {
      // Ephemeral Pages filesystem: keep the seed in memory.
    }
    const store: LocalStoreData = {
      users: [],
      sessions: [],
      settings: structuredClone(INITIAL_SITE_SETTINGS),
      pages: structuredClone(INITIAL_CONTENT_PAGES),
      services: structuredClone(INITIAL_SERVICES),
      blogPosts: structuredClone(INITIAL_BLOG_POSTS),
      faqs: structuredClone(INITIAL_FAQS),
      promotions: [structuredClone(INITIAL_PROMOTION)],
      enquiries: [],
      auditLogs: [],
    };
    const defaultEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'office@blakequalityplumbing.local').trim().toLowerCase();
    const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || '12345';
    store.users.push({
      id: 'usr-artisan-owner',
      email: defaultEmail,
      displayName: 'Tia Blake',
      passwordHash: hashPassword(defaultPassword),
      role: 'admin',
      permissions: [...ALL_STAFF_PERMISSIONS],
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    this.localStore = store;
    this.saveLocalStore();
    return this.localStore;
  }

  private saveLocalStore(): void {
    if (!this.localStore) return;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(this.localStore, null, 2), 'utf-8');
    } catch {
      // Pages and Workers have an ephemeral filesystem. The in-memory store still serves this isolate.
    }
  }

  private async seedNeonIfEmpty(): Promise<void> {
    if (!this.pool) return;

    const settingsRes = await this.pool.query(
      'SELECT key, value, updated_by FROM site_settings WHERE key = $1',
      ['main'],
    );
    if (settingsRes.rowCount === 0) {
      await this.pool.query(
        'INSERT INTO site_settings (key, value, updated_by) VALUES ($1, $2::jsonb, $3)',
        ['main', JSON.stringify(INITIAL_SITE_SETTINGS), 'System Seed'],
      );
    } else {
      const currentRow = settingsRes.rows[0] as { value: Partial<SiteSettings>; updated_by: string | null };
      if (shouldUpgradeLegacyIntroCopy(currentRow.value, currentRow.updated_by)) {
        const upgradedSettings = applyLegacyIntroUpgrade(currentRow.value);
        await this.pool.query(
          'UPDATE site_settings SET value = $1::jsonb, updated_at = NOW() WHERE key = $2',
          [JSON.stringify(upgradedSettings), 'main'],
        );
      }
    }

    const pagesCount = await this.pool.query('SELECT COUNT(*)::int AS count FROM content_pages');
    if (pagesCount.rows[0].count === 0) {
      for (const page of INITIAL_CONTENT_PAGES) {
        await this.pool.query(
          `INSERT INTO content_pages (id, slug, page_type, title, h1, hero_subtitle, body_sections, featured_image, meta_title, meta_description, county, towns, is_published, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12::jsonb,$13,$14,$15)
           ON CONFLICT (slug) DO NOTHING`,
          [
            page.id,
            page.slug,
            page.pageType,
            page.title,
            page.h1,
            page.heroSubtitle,
            JSON.stringify(page.bodySections),
            page.featuredImage,
            page.metaTitle,
            page.metaDescription,
            page.county ?? null,
            page.towns ? JSON.stringify(page.towns) : null,
            page.isPublished,
            page.updatedBy,
            page.updatedAt,
          ],
        );
      }
    }

    const svcCount = await this.pool.query('SELECT COUNT(*)::int AS count FROM services');
    if (svcCount.rows[0].count === 0) {
      for (const svc of INITIAL_SERVICES) {
        await this.pool.query(
          `INSERT INTO services (id, slug, category, name, short_description, hero_subtitle, highlights, body_paragraphs, image_url, cta_label, cta_href, sort_order, is_featured, is_published, meta_title, meta_description, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
           ON CONFLICT (slug) DO NOTHING`,
          [
            svc.id,
            svc.slug,
            svc.category,
            svc.name,
            svc.shortDescription,
            svc.heroSubtitle,
            JSON.stringify(svc.highlights),
            JSON.stringify(svc.bodyParagraphs),
            svc.imageUrl,
            svc.ctaLabel,
            svc.ctaHref,
            svc.sortOrder,
            svc.isFeatured,
            svc.isPublished,
            svc.metaTitle,
            svc.metaDescription,
            svc.updatedBy,
            svc.updatedAt,
          ],
        );
      }
    }

    const postCount = await this.pool.query('SELECT COUNT(*)::int AS count FROM blog_posts');
    if (postCount.rows[0].count === 0) {
      for (const post of INITIAL_BLOG_POSTS) {
        await this.pool.query(
          `INSERT INTO blog_posts (id, slug, title, excerpt, body, category, featured_image, image_alt, seo_title, seo_description, published_at, is_published, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14)
           ON CONFLICT (slug) DO NOTHING`,
          [
            post.id,
            post.slug,
            post.title,
            post.excerpt,
            JSON.stringify(post.body),
            post.category,
            post.featuredImage,
            post.imageAlt,
            post.seoTitle,
            post.seoDescription,
            post.publishedAt,
            post.isPublished,
            post.updatedBy,
            post.updatedAt,
          ],
        );
      }
    }

    const faqCount = await this.pool.query('SELECT COUNT(*)::int AS count FROM faqs');
    if (faqCount.rows[0].count === 0) {
      for (const faq of INITIAL_FAQS) {
        await this.pool.query(
          `INSERT INTO faqs (id, question, answer, target_page, sort_order, is_published, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (id) DO NOTHING`,
          [
            faq.id,
            faq.question,
            faq.answer,
            faq.targetPage,
            faq.sortOrder,
            faq.isPublished,
            faq.updatedBy,
            faq.updatedAt,
          ],
        );
      }
    }

    const promoCount = await this.pool.query('SELECT COUNT(*)::int AS count FROM promotions');
    if (promoCount.rows[0].count === 0) {
      await this.pool.query(
        `INSERT INTO promotions (id, title, summary, cta_label, cta_href, image_url, is_active, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO NOTHING`,
        [
          INITIAL_PROMOTION.id,
          INITIAL_PROMOTION.title,
          INITIAL_PROMOTION.summary,
          INITIAL_PROMOTION.ctaLabel,
          INITIAL_PROMOTION.ctaHref,
          INITIAL_PROMOTION.imageUrl,
          INITIAL_PROMOTION.isActive,
          INITIAL_PROMOTION.updatedBy,
          INITIAL_PROMOTION.updatedAt,
        ],
      );
    } else {
      const legacyPromoRes = await this.pool.query(
        'SELECT id, cta_label, cta_href, is_active FROM promotions WHERE id = $1',
        ['promo-seasonal-default'],
      );
      const promoRow = legacyPromoRes.rows[0] as
        | { id: string; cta_label: string; cta_href: string; is_active: boolean }
        | undefined;
      if (
        promoRow &&
        shouldResetLegacySeasonalPromo({
          id: promoRow.id,
          ctaLabel: promoRow.cta_label,
          ctaHref: promoRow.cta_href,
          isActive: promoRow.is_active,
        })
      ) {
        await this.pool.query(
          `UPDATE promotions
           SET is_active = FALSE, cta_label = $1, cta_href = $2, updated_by = $3, updated_at = NOW()
           WHERE id = $4`,
          [INITIAL_PROMOTION.ctaLabel, INITIAL_PROMOTION.ctaHref, 'System Seed', 'promo-seasonal-default'],
        );
      }
    }

    const defaultEmail = (process.env.ADMIN_DEFAULT_EMAIL || 'office@blakequalityplumbing.local').trim().toLowerCase();
    const defaultAdminCheck = await this.pool.query(
      'SELECT id FROM admin_users WHERE LOWER(email) = $1',
      [defaultEmail],
    );
    if (defaultAdminCheck.rowCount === 0) {
      const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || '12345';
      const now = new Date().toISOString();
      await this.pool.query(
        `INSERT INTO admin_users (id, email, display_name, password_hash, role, permissions, is_active, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)
         ON CONFLICT (email) DO NOTHING`,
        [
          'usr-artisan-owner',
          defaultEmail,
          'Tia Blake',
          hashPassword(defaultPassword),
          'admin',
          JSON.stringify(ALL_STAFF_PERMISSIONS),
          true,
          now,
          now,
        ],
      );
    }
  }

  async checkDatabaseHealth(): Promise<{ connected: boolean; mode: 'neon' | 'local_preview_fallback'; message: string }> {
    if (!this.pool) {
      return {
        connected: true,
        mode: 'local_preview_fallback',
        message: 'In-memory store. Data lasts for this process only. Set DATABASE_URL to use Neon.',
      };
    }
    try {
      await this.pool.query('SELECT 1');
      return {
        connected: true,
        mode: 'neon',
        message: 'Neon PostgreSQL connection verified.',
      };
    } catch (err) {
      return {
        connected: false,
        mode: 'neon',
        message: `Neon connection check failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
      };
    }
  }

  async getPublicBootstrap(): Promise<PublicBootstrapPayload> {
    await this.init();
    const [settings, services, pages, blogPosts, faqs, promotions] = await Promise.all([
      this.getSettings(),
      this.getServices(false),
      this.getContentPages(false),
      this.getBlogPosts(false),
      this.getFaqs(false),
      this.getPromotions(),
    ]);
    const activePromotion = promotions.find((p) => p.isActive) ?? null;
    return {
      settings,
      services,
      pages,
      blogPosts,
      faqs,
      activePromotion,
      serviceAreas: SERVICE_AREAS_DATA,
    };
  }

  async getSettings(): Promise<SiteSettings> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('SELECT value FROM site_settings WHERE key = $1', ['main']);
      if (res.rowCount && res.rows[0]) {
        return { ...INITIAL_SITE_SETTINGS, ...(res.rows[0].value as Partial<SiteSettings>) };
      }
      return INITIAL_SITE_SETTINGS;
    }
    return this.ensureLocalStore().settings;
  }

  async updateSettings(nextSettings: SiteSettings, actorName: string): Promise<SiteSettings> {
    await this.init();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO site_settings (key, value, updated_by, updated_at)
         VALUES ($1, $2::jsonb, $3, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        ['main', JSON.stringify(nextSettings), actorName],
      );
      return nextSettings;
    }
    const store = this.ensureLocalStore();
    store.settings = nextSettings;
    this.saveLocalStore();
    return store.settings;
  }

  async getServices(includeUnpublished = true): Promise<ServiceItem[]> {
    await this.init();
    if (this.pool) {
      const query = includeUnpublished
        ? 'SELECT * FROM services ORDER BY sort_order ASC, name ASC'
        : 'SELECT * FROM services WHERE is_published = TRUE ORDER BY sort_order ASC, name ASC';
      const res = await this.pool.query(query);
      return res.rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        category: r.category,
        name: r.name,
        shortDescription: r.short_description,
        heroSubtitle: r.hero_subtitle,
        highlights: r.highlights ?? [],
        bodyParagraphs: r.body_paragraphs ?? [],
        imageUrl: r.image_url,
        ctaLabel: r.cta_label,
        ctaHref: r.cta_href,
        sortOrder: r.sort_order,
        isFeatured: r.is_featured,
        isPublished: r.is_published,
        metaTitle: r.meta_title,
        metaDescription: r.meta_description,
        updatedAt: new Date(r.updated_at).toISOString(),
        updatedBy: r.updated_by,
      }));
    }
    const items = [...this.ensureLocalStore().services].sort((a, b) => a.sortOrder - b.sortOrder);
    return includeUnpublished ? items : items.filter((s) => s.isPublished);
  }

  async upsertService(service: ServiceItem): Promise<ServiceItem> {
    await this.init();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO services (id, slug, category, name, short_description, hero_subtitle, highlights, body_paragraphs, image_url, cta_label, cta_href, sort_order, is_featured, is_published, meta_title, meta_description, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (id) DO UPDATE SET
           slug = EXCLUDED.slug,
           category = EXCLUDED.category,
           name = EXCLUDED.name,
           short_description = EXCLUDED.short_description,
           hero_subtitle = EXCLUDED.hero_subtitle,
           highlights = EXCLUDED.highlights,
           body_paragraphs = EXCLUDED.body_paragraphs,
           image_url = EXCLUDED.image_url,
           cta_label = EXCLUDED.cta_label,
           cta_href = EXCLUDED.cta_href,
           sort_order = EXCLUDED.sort_order,
           is_featured = EXCLUDED.is_featured,
           is_published = EXCLUDED.is_published,
           meta_title = EXCLUDED.meta_title,
           meta_description = EXCLUDED.meta_description,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at`,
        [
          service.id,
          service.slug,
          service.category,
          service.name,
          service.shortDescription,
          service.heroSubtitle,
          JSON.stringify(service.highlights),
          JSON.stringify(service.bodyParagraphs),
          service.imageUrl,
          service.ctaLabel,
          service.ctaHref,
          service.sortOrder,
          service.isFeatured,
          service.isPublished,
          service.metaTitle,
          service.metaDescription,
          service.updatedBy,
          service.updatedAt,
        ],
      );
      return service;
    }
    const store = this.ensureLocalStore();
    const idx = store.services.findIndex((s) => s.id === service.id);
    if (idx >= 0) store.services[idx] = service;
    else store.services.push(service);
    this.saveLocalStore();
    return service;
  }

  async deleteService(id: string): Promise<boolean> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('DELETE FROM services WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const store = this.ensureLocalStore();
    const prev = store.services.length;
    store.services = store.services.filter((s) => s.id !== id);
    this.saveLocalStore();
    return store.services.length < prev;
  }

  async reorderServices(orderedIds: string[], actorName: string): Promise<void> {
    await this.init();
    const now = new Date().toISOString();
    if (this.pool) {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await this.pool.query(
          'UPDATE services SET sort_order = $1, updated_by = $2, updated_at = $3 WHERE id = $4',
          [i + 1, actorName, now, orderedIds[i]],
        );
      }
      return;
    }
    const store = this.ensureLocalStore();
    orderedIds.forEach((id, idx) => {
      const item = store.services.find((s) => s.id === id);
      if (item) {
        item.sortOrder = idx + 1;
        item.updatedAt = now;
        item.updatedBy = actorName;
      }
    });
    this.saveLocalStore();
  }

  async reorderFaqs(orderedIds: string[], actorName: string): Promise<void> {
    await this.init();
    const now = new Date().toISOString();
    if (this.pool) {
      for (let i = 0; i < orderedIds.length; i += 1) {
        await this.pool.query(
          'UPDATE faqs SET sort_order = $1, updated_by = $2, updated_at = $3 WHERE id = $4',
          [i + 1, actorName, now, orderedIds[i]],
        );
      }
      return;
    }
    const store = this.ensureLocalStore();
    orderedIds.forEach((id, idx) => {
      const item = store.faqs.find((f) => f.id === id);
      if (item) {
        item.sortOrder = idx + 1;
        item.updatedAt = now;
        item.updatedBy = actorName;
      }
    });
    this.saveLocalStore();
  }

  async getContentPages(includeUnpublished = true): Promise<ContentPage[]> {
    await this.init();
    if (this.pool) {
      const query = includeUnpublished
        ? 'SELECT * FROM content_pages ORDER BY slug ASC'
        : 'SELECT * FROM content_pages WHERE is_published = TRUE ORDER BY slug ASC';
      const res = await this.pool.query(query);
      return res.rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        pageType: r.page_type,
        title: r.title,
        h1: r.h1,
        heroSubtitle: r.hero_subtitle,
        bodySections: r.body_sections ?? [],
        featuredImage: r.featured_image,
        metaTitle: r.meta_title,
        metaDescription: r.meta_description,
        county: r.county ?? undefined,
        towns: r.towns ?? undefined,
        isPublished: r.is_published,
        updatedAt: new Date(r.updated_at).toISOString(),
        updatedBy: r.updated_by,
      }));
    }
    const pages = this.ensureLocalStore().pages;
    return includeUnpublished ? pages : pages.filter((p) => p.isPublished);
  }

  async upsertContentPage(page: ContentPage): Promise<ContentPage> {
    await this.init();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO content_pages (id, slug, page_type, title, h1, hero_subtitle, body_sections, featured_image, meta_title, meta_description, county, towns, is_published, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11,$12::jsonb,$13,$14,$15)
         ON CONFLICT (id) DO UPDATE SET
           h1 = EXCLUDED.h1,
           title = EXCLUDED.title,
           hero_subtitle = EXCLUDED.hero_subtitle,
           body_sections = EXCLUDED.body_sections,
           featured_image = EXCLUDED.featured_image,
           meta_title = EXCLUDED.meta_title,
           meta_description = EXCLUDED.meta_description,
           county = EXCLUDED.county,
           towns = EXCLUDED.towns,
           is_published = EXCLUDED.is_published,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at`,
        [
          page.id,
          page.slug,
          page.pageType,
          page.title,
          page.h1,
          page.heroSubtitle,
          JSON.stringify(page.bodySections),
          page.featuredImage,
          page.metaTitle,
          page.metaDescription,
          page.county ?? null,
          page.towns ? JSON.stringify(page.towns) : null,
          page.isPublished,
          page.updatedBy,
          page.updatedAt,
        ],
      );
      return page;
    }
    const store = this.ensureLocalStore();
    const idx = store.pages.findIndex((p) => p.id === page.id);
    if (idx >= 0) store.pages[idx] = page;
    else store.pages.push(page);
    this.saveLocalStore();
    return page;
  }

  async getBlogPosts(includeUnpublished = true): Promise<BlogPost[]> {
    await this.init();
    if (this.pool) {
      const query = includeUnpublished
        ? 'SELECT * FROM blog_posts ORDER BY published_at DESC, title ASC'
        : 'SELECT * FROM blog_posts WHERE is_published = TRUE ORDER BY published_at DESC, title ASC';
      const res = await this.pool.query(query);
      return res.rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt,
        body: r.body ?? [],
        category: r.category,
        featuredImage: r.featured_image,
        imageAlt: r.image_alt,
        seoTitle: r.seo_title,
        seoDescription: r.seo_description,
        publishedAt: r.published_at,
        isPublished: r.is_published,
        updatedAt: new Date(r.updated_at).toISOString(),
        updatedBy: r.updated_by,
      }));
    }
    const posts = [...this.ensureLocalStore().blogPosts].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt),
    );
    return includeUnpublished ? posts : posts.filter((p) => p.isPublished);
  }

  async upsertBlogPost(post: BlogPost): Promise<BlogPost> {
    await this.init();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO blog_posts (id, slug, title, excerpt, body, category, featured_image, image_alt, seo_title, seo_description, published_at, is_published, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (id) DO UPDATE SET
           slug = EXCLUDED.slug,
           title = EXCLUDED.title,
           excerpt = EXCLUDED.excerpt,
           body = EXCLUDED.body,
           category = EXCLUDED.category,
           featured_image = EXCLUDED.featured_image,
           image_alt = EXCLUDED.image_alt,
           seo_title = EXCLUDED.seo_title,
           seo_description = EXCLUDED.seo_description,
           published_at = EXCLUDED.published_at,
           is_published = EXCLUDED.is_published,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at`,
        [
          post.id,
          post.slug,
          post.title,
          post.excerpt,
          JSON.stringify(post.body),
          post.category,
          post.featuredImage,
          post.imageAlt,
          post.seoTitle,
          post.seoDescription,
          post.publishedAt,
          post.isPublished,
          post.updatedBy,
          post.updatedAt,
        ],
      );
      return post;
    }
    const store = this.ensureLocalStore();
    const idx = store.blogPosts.findIndex((p) => p.id === post.id);
    if (idx >= 0) store.blogPosts[idx] = post;
    else store.blogPosts.push(post);
    this.saveLocalStore();
    return post;
  }

  async deleteBlogPost(id: string): Promise<boolean> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('DELETE FROM blog_posts WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const store = this.ensureLocalStore();
    const prev = store.blogPosts.length;
    store.blogPosts = store.blogPosts.filter((p) => p.id !== id);
    this.saveLocalStore();
    return store.blogPosts.length < prev;
  }

  async getFaqs(includeUnpublished = true): Promise<FaqItem[]> {
    await this.init();
    if (this.pool) {
      const query = includeUnpublished
        ? 'SELECT * FROM faqs ORDER BY sort_order ASC'
        : 'SELECT * FROM faqs WHERE is_published = TRUE ORDER BY sort_order ASC';
      const res = await this.pool.query(query);
      return res.rows.map((r) => ({
        id: r.id,
        question: r.question,
        answer: r.answer,
        targetPage: r.target_page,
        sortOrder: r.sort_order,
        isPublished: r.is_published,
        updatedAt: new Date(r.updated_at).toISOString(),
        updatedBy: r.updated_by,
      }));
    }
    const faqs = [...this.ensureLocalStore().faqs].sort((a, b) => a.sortOrder - b.sortOrder);
    return includeUnpublished ? faqs : faqs.filter((f) => f.isPublished);
  }

  async upsertFaq(faq: FaqItem): Promise<FaqItem> {
    await this.init();
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO faqs (id, question, answer, target_page, sort_order, is_published, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO UPDATE SET
           question = EXCLUDED.question,
           answer = EXCLUDED.answer,
           target_page = EXCLUDED.target_page,
           sort_order = EXCLUDED.sort_order,
           is_published = EXCLUDED.is_published,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at`,
        [
          faq.id,
          faq.question,
          faq.answer,
          faq.targetPage,
          faq.sortOrder,
          faq.isPublished,
          faq.updatedBy,
          faq.updatedAt,
        ],
      );
      return faq;
    }
    const store = this.ensureLocalStore();
    const idx = store.faqs.findIndex((f) => f.id === faq.id);
    if (idx >= 0) store.faqs[idx] = faq;
    else store.faqs.push(faq);
    this.saveLocalStore();
    return faq;
  }

  async deleteFaq(id: string): Promise<boolean> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('DELETE FROM faqs WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const store = this.ensureLocalStore();
    const prev = store.faqs.length;
    store.faqs = store.faqs.filter((f) => f.id !== id);
    this.saveLocalStore();
    return store.faqs.length < prev;
  }

  async getPromotions(): Promise<PromotionItem[]> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('SELECT * FROM promotions ORDER BY updated_at DESC');
      return res.rows.map((r) => ({
        id: r.id,
        title: r.title,
        summary: r.summary,
        ctaLabel: r.cta_label,
        ctaHref: r.cta_href,
        imageUrl: r.image_url,
        isActive: r.is_active,
        updatedAt: new Date(r.updated_at).toISOString(),
        updatedBy: r.updated_by,
      }));
    }
    return this.ensureLocalStore().promotions;
  }

  async upsertPromotion(promo: PromotionItem): Promise<PromotionItem> {
    await this.init();
    if (this.pool) {
      if (promo.isActive) {
        await this.pool.query('UPDATE promotions SET is_active = FALSE WHERE id <> $1', [promo.id]);
      }
      await this.pool.query(
        `INSERT INTO promotions (id, title, summary, cta_label, cta_href, image_url, is_active, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           summary = EXCLUDED.summary,
           cta_label = EXCLUDED.cta_label,
           cta_href = EXCLUDED.cta_href,
           image_url = EXCLUDED.image_url,
           is_active = EXCLUDED.is_active,
           updated_by = EXCLUDED.updated_by,
           updated_at = EXCLUDED.updated_at`,
        [
          promo.id,
          promo.title,
          promo.summary,
          promo.ctaLabel,
          promo.ctaHref,
          promo.imageUrl,
          promo.isActive,
          promo.updatedBy,
          promo.updatedAt,
        ],
      );
      return promo;
    }
    const store = this.ensureLocalStore();
    if (promo.isActive) {
      store.promotions.forEach((p) => {
        if (p.id !== promo.id) p.isActive = false;
      });
    }
    const idx = store.promotions.findIndex((p) => p.id === promo.id);
    if (idx >= 0) store.promotions[idx] = promo;
    else store.promotions.push(promo);
    this.saveLocalStore();
    return promo;
  }

  async deletePromotion(id: string): Promise<boolean> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query('DELETE FROM promotions WHERE id = $1', [id]);
      return (res.rowCount ?? 0) > 0;
    }
    const store = this.ensureLocalStore();
    const prev = store.promotions.length;
    store.promotions = store.promotions.filter((p) => p.id !== id);
    this.saveLocalStore();
    return store.promotions.length < prev;
  }

  async createEnquiry(enquiry: Enquiry, photos: StoredPhotoPayload[] = []): Promise<Enquiry> {
    await this.init();
    const photoMeta: EnquiryPhoto[] = photos.map((p) => ({
      id: p.id,
      originalName: p.originalName,
      mimeType: p.mimeType,
      sizeBytes: p.sizeBytes,
      createdAt: p.createdAt,
    }));
    const savedRecord: Enquiry = { ...enquiry, photos: photoMeta };

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO enquiries (id, first_name, last_name, email, phone, street, city, state, zip, address, service_category, service_requested, preferred_date, message, status, internal_notes, customer_email_status, artisan_email_status, email_error, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,$17,$18,$19,$20,$21)`,
          [
            savedRecord.id,
            savedRecord.firstName,
            savedRecord.lastName,
            savedRecord.email,
            savedRecord.phone,
            savedRecord.street ?? '',
            savedRecord.city ?? '',
            savedRecord.state ?? '',
            savedRecord.zip ?? '',
            savedRecord.address,
            savedRecord.serviceCategory ?? '',
            savedRecord.serviceRequested,
            savedRecord.preferredDate ?? '',
            savedRecord.message,
            savedRecord.status,
            JSON.stringify(savedRecord.internalNotes),
            savedRecord.customerEmailStatus,
            savedRecord.artisanEmailStatus,
            savedRecord.emailError ?? null,
            savedRecord.createdAt,
            savedRecord.updatedAt,
          ],
        );

        for (const photo of photos) {
          await client.query(
            `INSERT INTO enquiry_photos (id, enquiry_id, original_name, mime_type, size_bytes, storage_key, file_data, created_at)
             VALUES ($1,$2,$3,$4,$5,$6,decode($7, 'base64'),$8)`,
            [
              photo.id,
              savedRecord.id,
              photo.originalName,
              photo.mimeType,
              photo.sizeBytes,
              photo.storageKey,
              photo.buffer,
              photo.createdAt,
            ],
          );
        }
        await client.query('COMMIT');
        return savedRecord;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    }
    const store = this.ensureLocalStore();
    store.enquiries.unshift(savedRecord);
    this.saveLocalStore();
    return savedRecord;
  }

  async getEnquiries(): Promise<Enquiry[]> {
    await this.init();
    if (this.pool) {
      const [res, photoRes] = await Promise.all([
        this.pool.query('SELECT * FROM enquiries ORDER BY created_at DESC'),
        this.pool.query(
          'SELECT id, enquiry_id, original_name, mime_type, size_bytes, created_at FROM enquiry_photos ORDER BY created_at ASC',
        ),
      ]);
      const photosByEnquiry = new Map<string, EnquiryPhoto[]>();
      for (const p of photoRes.rows) {
        const list = photosByEnquiry.get(p.enquiry_id) ?? [];
        list.push({
          id: p.id,
          originalName: p.original_name,
          mimeType: p.mime_type,
          sizeBytes: p.size_bytes,
          createdAt: new Date(p.created_at).toISOString(),
        });
        photosByEnquiry.set(p.enquiry_id, list);
      }

      return res.rows.map((r) => ({
        id: r.id,
        firstName: r.first_name,
        lastName: r.last_name,
        email: r.email,
        phone: r.phone,
        street: r.street || undefined,
        city: r.city || undefined,
        state: r.state || undefined,
        zip: r.zip || undefined,
        address: r.address,
        serviceCategory: (r.service_category || undefined) as BookingServiceCategory | undefined,
        serviceRequested: r.service_requested,
        preferredDate: r.preferred_date || undefined,
        message: r.message,
        photos: photosByEnquiry.get(r.id) ?? [],
        status: r.status,
        attendedById: r.attended_by_id ?? undefined,
        attendedByName: r.attended_by_name ?? undefined,
        attendedAt: r.attended_at ? new Date(r.attended_at).toISOString() : undefined,
        internalNotes: r.internal_notes ?? [],
        customerEmailStatus: r.customer_email_status,
        artisanEmailStatus: r.artisan_email_status,
        emailError: r.email_error ?? undefined,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      }));
    }
    return [...this.ensureLocalStore().enquiries].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }

  async getEnquiryPhotoData(
    enquiryId: string,
    photoId: string,
  ): Promise<{ mimeType: string; originalName: string; buffer: Buffer } | null> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query(
        'SELECT original_name, mime_type, storage_key, file_data FROM enquiry_photos WHERE id = $1 AND enquiry_id = $2',
        [photoId, enquiryId],
      );
      if (!res.rowCount || !res.rows[0]) return null;
      const row = res.rows[0];
      const diskBuffer = readPhotoFromDisk(row.storage_key);
      const buffer = diskBuffer ?? (row.file_data ? Buffer.from(row.file_data) : null);
      if (!buffer) return null;
      return {
        mimeType: row.mime_type,
        originalName: row.original_name,
        buffer,
      };
    }

    const enquiry = await this.getEnquiryById(enquiryId);
    const meta = enquiry?.photos?.find((p) => p.id === photoId);
    if (!meta) return null;
    const ext = meta.mimeType === 'image/png' ? '.png' : meta.mimeType === 'image/webp' ? '.webp' : '.jpg';
    const diskBuffer = readPhotoFromDisk(`${meta.id}${ext}`);
    if (!diskBuffer) return null;
    return {
      mimeType: meta.mimeType,
      originalName: meta.originalName,
      buffer: diskBuffer,
    };
  }

  async getEnquiryById(id: string): Promise<Enquiry | null> {
    const all = await this.getEnquiries();
    return all.find((e) => e.id === id) ?? null;
  }

  async updateEnquiryDeliveryStatus(
    id: string,
    customerEmailStatus: Enquiry['customerEmailStatus'],
    artisanEmailStatus: Enquiry['artisanEmailStatus'],
    emailError?: string,
  ): Promise<Enquiry | null> {
    await this.init();
    const now = new Date().toISOString();
    if (this.pool) {
      await this.pool.query(
        'UPDATE enquiries SET customer_email_status = $1, artisan_email_status = $2, email_error = $3, updated_at = $4 WHERE id = $5',
        [customerEmailStatus, artisanEmailStatus, emailError ?? null, now, id],
      );
      return this.getEnquiryById(id);
    }
    const store = this.ensureLocalStore();
    const item = store.enquiries.find((e) => e.id === id);
    if (!item) return null;
    item.customerEmailStatus = customerEmailStatus;
    item.artisanEmailStatus = artisanEmailStatus;
    item.emailError = emailError;
    item.updatedAt = now;
    this.saveLocalStore();
    return item;
  }

  async updateEnquiryStatusAndNotes(
    id: string,
    status: EnquiryStatus,
    notes: EnquiryNote[],
    attendedBy?: { id: string; displayName: string },
  ): Promise<Enquiry | null> {
    await this.init();
    const now = new Date().toISOString();
    if (this.pool) {
      await this.pool.query(
        `UPDATE enquiries
         SET status = $1,
             internal_notes = $2::jsonb,
             attended_by_id = COALESCE($3, attended_by_id),
             attended_by_name = COALESCE($4, attended_by_name),
             attended_at = CASE WHEN $4::text IS NOT NULL THEN $5::timestamptz ELSE attended_at END,
             updated_at = $5
         WHERE id = $6`,
        [status, JSON.stringify(notes), attendedBy?.id ?? null, attendedBy?.displayName ?? null, now, id],
      );
      return this.getEnquiryById(id);
    }
    const store = this.ensureLocalStore();
    const item = store.enquiries.find((e) => e.id === id);
    if (!item) return null;
    item.status = status;
    item.internalNotes = notes;
    if (attendedBy) {
      item.attendedById = attendedBy.id;
      item.attendedByName = attendedBy.displayName;
      item.attendedAt = now;
    }
    item.updatedAt = now;
    this.saveLocalStore();
    return item;
  }

  async countAdminUsers(): Promise<number> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query("SELECT COUNT(*)::int AS count FROM admin_users WHERE role = 'admin'");
      return res.rows[0].count;
    }
    return this.ensureLocalStore().users.filter((u) => u.role === 'admin').length;
  }

  async listUsers(): Promise<AdminUser[]> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query(
        'SELECT id, email, display_name, role, permissions, is_active, created_at, updated_at FROM admin_users ORDER BY created_at ASC',
      );
      return res.rows.map((r) => ({
        id: r.id,
        email: r.email,
        displayName: r.display_name,
        role: r.role,
        permissions: r.permissions ?? [],
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      }));
    }
    return this.ensureLocalStore().users.map(({ passwordHash: _ph, ...user }) => user);
  }

  async findUserByEmail(email: string): Promise<StoredAdminUser | null> {
    await this.init();
    const normalized = email.trim().toLowerCase();
    if (this.pool) {
      const res = await this.pool.query('SELECT * FROM admin_users WHERE LOWER(email) = $1', [normalized]);
      if (!res.rowCount || !res.rows[0]) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        email: r.email,
        displayName: r.display_name,
        passwordHash: r.password_hash,
        role: r.role,
        permissions: r.permissions ?? [],
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    }
    return this.ensureLocalStore().users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async createUser(input: {
    email: string;
    displayName: string;
    passwordHash: string;
    role: UserRole;
    permissions: StaffPermission[];
  }): Promise<AdminUser> {
    await this.init();
    const now = new Date().toISOString();
    const user: StoredAdminUser = {
      id: `usr-${crypto.randomUUID()}`,
      email: input.email.trim().toLowerCase(),
      displayName: input.displayName.trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      permissions: input.permissions,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    if (this.pool) {
      await this.pool.query(
        `INSERT INTO admin_users (id, email, display_name, password_hash, role, permissions, is_active, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9)`,
        [
          user.id,
          user.email,
          user.displayName,
          user.passwordHash,
          user.role,
          JSON.stringify(user.permissions),
          user.isActive,
          user.createdAt,
          user.updatedAt,
        ],
      );
      const { passwordHash: _ph, ...safe } = user;
      return safe;
    }

    const store = this.ensureLocalStore();
    store.users.push(user);
    this.saveLocalStore();
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  async updateUser(
    id: string,
    patch: Partial<{
      displayName: string;
      role: UserRole;
      permissions: StaffPermission[];
      isActive: boolean;
      passwordHash: string;
    }>,
  ): Promise<AdminUser | null> {
    await this.init();
    const now = new Date().toISOString();
    if (this.pool) {
      const existing = await this.pool.query('SELECT * FROM admin_users WHERE id = $1', [id]);
      if (!existing.rowCount || !existing.rows[0]) return null;
      const r = existing.rows[0];
      const next = {
        displayName: patch.displayName ?? r.display_name,
        role: patch.role ?? r.role,
        permissions: patch.permissions ?? r.permissions,
        isActive: patch.isActive ?? r.is_active,
        passwordHash: patch.passwordHash ?? r.password_hash,
      };
      await this.pool.query(
        `UPDATE admin_users SET display_name = $1, role = $2, permissions = $3::jsonb, is_active = $4, password_hash = $5, updated_at = $6 WHERE id = $7`,
        [next.displayName, next.role, JSON.stringify(next.permissions), next.isActive, next.passwordHash, now, id],
      );
      return {
        id: r.id,
        email: r.email,
        displayName: next.displayName,
        role: next.role,
        permissions: next.permissions,
        isActive: next.isActive,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: now,
      };
    }

    const store = this.ensureLocalStore();
    const user = store.users.find((u) => u.id === id);
    if (!user) return null;
    if (patch.displayName !== undefined) user.displayName = patch.displayName;
    if (patch.role !== undefined) user.role = patch.role;
    if (patch.permissions !== undefined) user.permissions = patch.permissions;
    if (patch.isActive !== undefined) user.isActive = patch.isActive;
    if (patch.passwordHash !== undefined) user.passwordHash = patch.passwordHash;
    user.updatedAt = now;
    this.saveLocalStore();
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  async createSession(userId: string, tokenHash: string, expiresAt: string): Promise<void> {
    await this.init();
    const id = `ses-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    if (this.pool) {
      await this.pool.query('DELETE FROM admin_sessions WHERE expires_at < NOW()');
      await this.pool.query(
        'INSERT INTO admin_sessions (id, user_id, token_hash, expires_at, created_at) VALUES ($1,$2,$3,$4,$5)',
        [id, userId, tokenHash, expiresAt, createdAt],
      );
      return;
    }
    const store = this.ensureLocalStore();
    const nowIso = new Date().toISOString();
    store.sessions = store.sessions.filter((s) => s.expiresAt > nowIso);
    store.sessions.push({ id, userId, tokenHash, expiresAt, createdAt });
    this.saveLocalStore();
  }

  async resolveSession(tokenHash: string): Promise<AdminUser | null> {
    await this.init();
    const nowIso = new Date().toISOString();
    if (this.pool) {
      const res = await this.pool.query(
        `SELECT u.id, u.email, u.display_name, u.role, u.permissions, u.is_active, u.created_at, u.updated_at
         FROM admin_sessions s
         JOIN admin_users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
        [tokenHash],
      );
      if (!res.rowCount || !res.rows[0]) return null;
      const r = res.rows[0];
      return {
        id: r.id,
        email: r.email,
        displayName: r.display_name,
        role: r.role,
        permissions: r.permissions ?? [],
        isActive: r.is_active,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    }
    const store = this.ensureLocalStore();
    const ses = store.sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > nowIso);
    if (!ses) return null;
    const user = store.users.find((u) => u.id === ses.userId);
    if (!user) return null;
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.init();
    if (this.pool) {
      await this.pool.query('DELETE FROM admin_sessions WHERE token_hash = $1', [tokenHash]);
      return;
    }
    const store = this.ensureLocalStore();
    store.sessions = store.sessions.filter((s) => s.tokenHash !== tokenHash);
    this.saveLocalStore();
  }

  async addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<AuditLogEntry> {
    await this.init();
    const full: AuditLogEntry = {
      id: `aud-${crypto.randomUUID()}`,
      ...entry,
      createdAt: new Date().toISOString(),
    };
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, before_value, after_value, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11)`,
        [
          full.id,
          full.actorId,
          full.actorName,
          full.actorRole,
          full.action,
          full.entityType,
          full.entityId,
          full.summary,
          full.beforeValue !== undefined ? JSON.stringify(full.beforeValue) : null,
          full.afterValue !== undefined ? JSON.stringify(full.afterValue) : null,
          full.createdAt,
        ],
      );
      return full;
    }
    const store = this.ensureLocalStore();
    store.auditLogs.unshift(full);
    if (store.auditLogs.length > 500) {
      store.auditLogs = store.auditLogs.slice(0, 500);
    }
    this.saveLocalStore();
    return full;
  }

  async listAuditLogs(limit = 150): Promise<AuditLogEntry[]> {
    await this.init();
    if (this.pool) {
      const res = await this.pool.query(
        'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT $1',
        [limit],
      );
      return res.rows.map((r) => ({
        id: r.id,
        actorId: r.actor_id,
        actorName: r.actor_name,
        actorRole: r.actor_role,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        summary: r.summary,
        beforeValue: r.before_value ?? undefined,
        afterValue: r.after_value ?? undefined,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    }
    return this.ensureLocalStore().auditLogs.slice(0, limit);
  }
}
