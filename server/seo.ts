import type { BlogPost, ContentPage, ServiceItem } from '../src/shared/types';

export const REDIRECT_MANIFEST: Record<string, string> = {
  '/index.html': '/',
  '/home': '/',
  '/contact': '/contact-us',
  '/about': '/about-us',
  '/services': '/plumbing',
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(
  baseUrl: string,
  pages: ContentPage[],
  services: ServiceItem[],
  posts: BlogPost[],
): string {
  const origin = baseUrl.replace(/\/$/, '');
  const urls = new Map<string, string>();

  for (const page of pages) {
    if (page.isPublished) {
      urls.set(page.slug, page.updatedAt.slice(0, 10));
    }
  }
  for (const service of services) {
    if (service.isPublished) {
      urls.set(service.slug, service.updatedAt.slice(0, 10));
    }
  }
  for (const post of posts) {
    if (post.isPublished) {
      urls.set(post.slug, (post.updatedAt || post.publishedAt).slice(0, 10));
    }
  }

  const entries = Array.from(urls.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([slug, lastmod]) => {
      const loc = `${origin}${slug === '/' ? '' : slug}`;
      const priority = slug === '/' ? '1.0' : slug.startsWith('/post/') ? '0.6' : '0.8';
      return [
        '  <url>',
        `    <loc>${escapeXml(loc || origin)}</loc>`,
        `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ].join('\n');
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl: string): string {
  const origin = baseUrl.replace(/\/$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
  ].join('\n');
}
