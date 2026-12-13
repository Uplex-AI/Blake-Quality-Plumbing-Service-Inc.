import { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { AdminUser, IntegrationStatus, PublicBootstrapPayload } from './shared/types';
import {
  INITIAL_BLOG_POSTS,
  INITIAL_CONTENT_PAGES,
  INITIAL_FAQS,
  INITIAL_SERVICES,
  INITIAL_SITE_SETTINGS,
  SERVICE_AREAS_DATA,
} from './shared/routesCatalog';
import { hasPermission } from './shared/validators';
import { initGa4 } from './lib/analytics';
import { api, setInMemoryAuthToken } from './lib/api';
import { AppMotionProvider } from './components/MotionPrimitives';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/HomePage';
import {
  BlogIndexTemplate,
  BlogPostTemplate,
  ServicePageTemplate,
  StandardContentPageTemplate,
} from './pages/PublicTemplates';
import { AdminLoginPage } from './admin/AdminLoginPage';
import { AdminLayout } from './admin/AdminLayout';
import { AdminOverviewPage } from './admin/AdminOverviewPage';
import { AdminPagesEditor } from './admin/AdminPagesEditor';
import { AdminServicesPage } from './admin/AdminServicesPage';
import { AdminPromotionsPage, AdminStoriesPage } from './admin/AdminBlogFaqsPromos';
import { AdminMediaPage } from './admin/AdminMediaPage';
import { AdminInquiriesPage } from './admin/AdminInquiriesPage';
import {
  AdminAnalyticsPage,
  AdminMonitoringPage,
  AdminSettingsPage,
  AdminUsersAuditPage,
} from './admin/AdminAnalyticsUsersSettings';

const DEFAULT_BOOTSTRAP: PublicBootstrapPayload = {
  settings: INITIAL_SITE_SETTINGS,
  services: INITIAL_SERVICES,
  pages: INITIAL_CONTENT_PAGES,
  blogPosts: INITIAL_BLOG_POSTS,
  faqs: INITIAL_FAQS,
  activePromotion: null,
  serviceAreas: SERVICE_AREAS_DATA,
};

function ScrollToTop({ onExitAdmin }: { onExitAdmin: () => void }) {
  const { pathname, hash } = useLocation();
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    if (prevPathRef.current.startsWith('/admin') && !pathname.startsWith('/admin')) {
      onExitAdmin();
    }
    prevPathRef.current = pathname;

    if (hash) {
      const targetId = hash.replace('#', '');
      requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      return;
    }

    window.scrollTo(0, 0);
  }, [pathname, hash, onExitAdmin]);

  return null;
}

function PublicNotFound({ phoneDisplay, phoneHref }: { phoneDisplay: string; phoneHref: string }) {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-2xl mx-auto px-4 text-center space-y-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#24282E]">Page Not Found</h1>
        <p className="text-base text-[#43464d]">
          The page you requested could not be found. Browse the services or call the Durham office at{' '}
          <a href={phoneHref} className="font-semibold text-[#B45309] hover:underline">
            {phoneDisplay}
          </a>
          .
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-lg bg-[#B45309] text-white text-sm font-semibold hover:bg-[#92400E]"
          >
            Back to Home
          </Link>
          <Link
            to="/contact-us"
            className="px-5 py-2.5 rounded-lg bg-[#B45309] text-white text-sm font-semibold hover:bg-[#92400E]"
          >
            Contact Us
          </Link>
        </div>
      </div>
    </section>
  );
}

function PublicRouteMatcher({ bootstrap }: { bootstrap: PublicBootstrapPayload }) {
  const { pathname } = useLocation();
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (normalizedPath === '/') {
    return (
      <HomePage
        settings={bootstrap.settings}
        services={bootstrap.services}
        faqs={bootstrap.faqs}
      />
    );
  }

  if (normalizedPath === '/blog') {
    const blogPage = bootstrap.pages.find((page) => page.slug === '/blog' || page.pageType === 'blog_index');
    return <BlogIndexTemplate posts={bootstrap.blogPosts} settings={bootstrap.settings} page={blogPage} />;
  }

  const matchedPost = bootstrap.blogPosts.find((p) => p.slug === normalizedPath);
  if (matchedPost) {
    return (
      <BlogPostTemplate
        post={matchedPost}
        allPosts={bootstrap.blogPosts}
        settings={bootstrap.settings}
      />
    );
  }

  const matchedService = bootstrap.services.find((s) => s.slug === normalizedPath);
  if (matchedService) {
    return (
      <ServicePageTemplate
        service={matchedService}
        allServices={bootstrap.services}
        faqs={bootstrap.faqs}
        settings={bootstrap.settings}
      />
    );
  }

  const matchedPage = bootstrap.pages.find((p) => p.slug === normalizedPath);
  if (matchedPage) {
    return (
      <StandardContentPageTemplate
        page={matchedPage}
        settings={bootstrap.settings}
        serviceAreas={bootstrap.serviceAreas}
      />
    );
  }

  return (
    <PublicNotFound
      phoneDisplay={bootstrap.settings.phoneDisplay}
      phoneHref={bootstrap.settings.phoneHref}
    />
  );
}

function AdminApp({ onContentChanged }: { onContentChanged: () => void }) {
  const navigate = useNavigate();
  const [authState, setAuthState] = useState<{
    loading: boolean;
    needsBootstrap: boolean;
    user: AdminUser | null;
  }>({ loading: true, needsBootstrap: false, user: null });
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  const checkAuth = useCallback(async () => {
    try {
      const res = await api.authStatus();
      setAuthState({ loading: false, needsBootstrap: res.needsBootstrap, user: res.user });
      if (res.user) {
        api
          .getIntegrations()
          .then((iRes) => setIntegrations(iRes.status))
          .catch(() => {});
      }
    } catch {
      setAuthState({ loading: false, needsBootstrap: false, user: null });
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  async function handleLogout() {
    await api.logout().catch(() => {});
    setInMemoryAuthToken(null);
    setAuthState((prev) => ({ ...prev, user: null }));
    navigate('/admin', { replace: true });
  }

  if (authState.loading) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center bg-[#123f86] text-sm text-white">
        Opening your dashboard…
      </div>
    );
  }

  if (!authState.user) {
    return (
      <AdminLoginPage
        onAuthenticated={(user) => {
          setAuthState({ loading: false, needsBootstrap: false, user });
          navigate('/admin', { replace: true });
          api
            .getIntegrations()
            .then((iRes) => setIntegrations(iRes.status))
            .catch(() => {});
        }}
      />
    );
  }

  const user = authState.user;

  return (
    <AdminLayout user={user} integrations={integrations} onLogout={handleLogout}>
      <Routes>
        <Route path="/" element={<AdminOverviewPage />} />
        <Route path="/content" element={<Navigate to="/admin/pages" replace />} />
        <Route
          path="/pages"
          element={hasPermission(user, 'content') ? <AdminPagesEditor onContentChanged={onContentChanged} /> : <AccessDenied />}
        />
        <Route
          path="/pages/:pageId"
          element={hasPermission(user, 'content') ? <AdminPagesEditor onContentChanged={onContentChanged} /> : <AccessDenied />}
        />
        <Route
          path="/media"
          element={hasPermission(user, 'content') ? <AdminMediaPage /> : <AccessDenied />}
        />
        <Route
          path="/services"
          element={
            hasPermission(user, 'services') ? (
              <AdminServicesPage onContentChanged={onContentChanged} />
            ) : (
              <AccessDenied />
            )
          }
        />
        <Route
          path="/blog"
          element={
            hasPermission(user, 'blog') ? (
              <AdminStoriesPage tab="posts" onContentChanged={onContentChanged} />
            ) : (
              <AccessDenied />
            )
          }
        />
        <Route
          path="/faqs"
          element={
            hasPermission(user, 'faqs') ? (
              <AdminStoriesPage tab="questions" onContentChanged={onContentChanged} />
            ) : (
              <AccessDenied />
            )
          }
        />
        <Route
          path="/promotions"
          element={
            hasPermission(user, 'promotions') ? (
              <AdminPromotionsPage onContentChanged={onContentChanged} />
            ) : (
              <AccessDenied />
            )
          }
        />
        <Route
          path="/inquiries"
          element={
            hasPermission(user, 'inquiries') ? <AdminInquiriesPage currentUser={user} /> : <AccessDenied />
          }
        />
        <Route
          path="/service-requests"
          element={
            hasPermission(user, 'inquiries') ? <AdminInquiriesPage currentUser={user} /> : <AccessDenied />
          }
        />
        <Route
          path="/analytics"
          element={
            hasPermission(user, 'analytics') ? <AdminAnalyticsPage /> : <AccessDenied />
          }
        />
        <Route
          path="/users"
          element={user.role === 'admin' ? <AdminUsersAuditPage /> : <AccessDenied />}
        />
        <Route path="/settings" element={<AdminSettingsPage />} />
        <Route path="/monitoring" element={<AdminMonitoringPage />} />
        <Route path="*" element={<AdminOverviewPage />} />
      </Routes>
    </AdminLayout>
  );
}

function AccessDenied() {
  return (
    <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-[#e6edf7]">
      <h1 className="text-xl font-semibold text-[#172033]">This area is locked</h1>
      <p className="mt-2 text-sm text-[#5c6b84]">
        Your login can see some parts of the dashboard, but not this one. Ask the owner to turn it on for you.
      </p>
    </div>
  );
}

export default function App() {
  const [bootstrap, setBootstrap] = useState<PublicBootstrapPayload>(DEFAULT_BOOTSTRAP);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await api.getPublicBootstrap();
      setBootstrap(data);
      if (data.settings.ga4MeasurementId) {
        initGa4(data.settings.ga4MeasurementId);
      }
    } catch {
      // Keep initial seed fallback if server is temporarily unavailable
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  return (
    <AppMotionProvider>
      <BrowserRouter>
        <ScrollToTop onExitAdmin={loadBootstrap} />
        <Routes>
          <Route path="/admin/*" element={<AdminApp onContentChanged={loadBootstrap} />} />
          <Route
            path="*"
            element={
              <PublicLayout
                settings={bootstrap.settings}
                services={bootstrap.services}
                activePromotion={bootstrap.activePromotion}
              >
                <PublicRouteMatcher bootstrap={bootstrap} />
              </PublicLayout>
            }
          />
        </Routes>
      </BrowserRouter>
    </AppMotionProvider>
  );
}
