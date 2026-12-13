import type {
  AdminUser,
  AnalyticsOverview,
  AuditLogEntry,
  BlogPost,
  ContentPage,
  Enquiry,
  EnquiryStatus,
  FaqItem,
  IntegrationStatus,
  PromotionItem,
  PublicBootstrapPayload,
  ServiceItem,
  SiteSettings,
  StaffPermission,
  UserRole,
} from '../shared/types';

// Session token held in memory only (never stored in localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setInMemoryAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getInMemoryAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((payload as { error?: string }).error || `Request failed (${res.status})`) as Error & {
      status?: number;
      fieldErrors?: Record<string, string>;
    };
    err.status = res.status;
    err.fieldErrors = (payload as { fieldErrors?: Record<string, string> }).fieldErrors;
    throw err;
  }
  return payload as T;
}

export async function fetchProtectedBlobUrl(url: string): Promise<string> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(url, { headers, credentials: 'include' });
  if (!res.ok) {
    throw new Error(`Unable to load image (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export const api = {
  getPublicBootstrap: () => apiFetch<PublicBootstrapPayload>('/api/public/bootstrap'),
  submitEnquiry: (body: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    street: string;
    city: string;
    state?: string;
    zip?: string;
    address: string;
    serviceCategory: string;
    serviceRequested: string;
    preferredDate: string;
    message: string;
    photos?: File[];
  }) => {
    const formData = new FormData();
    formData.append('firstName', body.firstName);
    formData.append('lastName', body.lastName);
    formData.append('email', body.email);
    formData.append('phone', body.phone);
    formData.append('street', body.street);
    formData.append('city', body.city);
    formData.append('state', body.state ?? '');
    formData.append('zip', body.zip ?? '');
    formData.append('address', body.address);
    formData.append('serviceCategory', body.serviceCategory);
    formData.append('serviceRequested', body.serviceRequested);
    formData.append('preferredDate', body.preferredDate);
    formData.append('message', body.message);
    for (const file of body.photos ?? []) {
      formData.append('photos', file);
    }
    return apiFetch<{
      enquiryId: string;
      enquiry: Enquiry;
      emailDelivery: { customerStatus: string; artisanStatus: string; error?: string };
      acknowledgement: string;
    }>('/api/enquiries', {
      method: 'POST',
      body: formData,
    });
  },

  submitContactEmail: (body: {
    name: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
  }) =>
    apiFetch<{
      contactId: string;
      emailDelivery: { customerStatus: string; artisanStatus: string; error?: string };
      acknowledgement: string;
    }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  authStatus: () =>
    apiFetch<{ needsBootstrap: boolean; hasEnvPasscode: boolean; user: AdminUser | null }>('/api/auth/status'),

  bootstrapAdmin: (body: { email: string; displayName: string; password: string }) =>
    apiFetch<{ user: AdminUser; token: string }>('/api/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    apiFetch<{ user: AdminUser; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getAdminOverview: () =>
    apiFetch<{
      user: AdminUser;
      integrations: IntegrationStatus;
      counts: {
        enquiriesTotal: number;
        enquiriesByStatus: Record<EnquiryStatus, number>;
        servicesPublished: number;
        servicesTotal: number;
        blogPostsPublished: number;
        faqsPublished: number;
        activePromotions: number;
      };
      recentEnquiries: Enquiry[];
      analytics: AnalyticsOverview;
    }>('/api/admin/overview'),

  getContent: () => apiFetch<{ settings: SiteSettings; pages: ContentPage[] }>('/api/admin/content'),

  updateSettings: (settings: Partial<SiteSettings>) =>
    apiFetch<{ settings: SiteSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  updatePage: (id: string, page: Partial<ContentPage>) =>
    apiFetch<{ page: ContentPage }>(`/api/admin/pages/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(page),
    }),

  getServices: () => apiFetch<{ services: ServiceItem[] }>('/api/admin/services'),

  createService: (service: Partial<ServiceItem>) =>
    apiFetch<{ service: ServiceItem }>('/api/admin/services', {
      method: 'POST',
      body: JSON.stringify(service),
    }),

  updateService: (id: string, service: Partial<ServiceItem>) =>
    apiFetch<{ service: ServiceItem }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(service),
    }),

  reorderServices: (orderedIds: string[]) =>
    apiFetch<{ services: ServiceItem[] }>('/api/admin/services/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),

  deleteService: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/services/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getBlogPosts: () => apiFetch<{ posts: BlogPost[] }>('/api/admin/blog'),

  createBlogPost: (post: Partial<BlogPost>) =>
    apiFetch<{ post: BlogPost }>('/api/admin/blog', {
      method: 'POST',
      body: JSON.stringify(post),
    }),

  updateBlogPost: (id: string, post: Partial<BlogPost>) =>
    apiFetch<{ post: BlogPost }>(`/api/admin/blog/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(post),
    }),

  deleteBlogPost: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/blog/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getFaqs: () => apiFetch<{ faqs: FaqItem[] }>('/api/admin/faqs'),

  createFaq: (faq: Partial<FaqItem>) =>
    apiFetch<{ faq: FaqItem }>('/api/admin/faqs', {
      method: 'POST',
      body: JSON.stringify(faq),
    }),

  updateFaq: (id: string, faq: Partial<FaqItem>) =>
    apiFetch<{ faq: FaqItem }>(`/api/admin/faqs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(faq),
    }),

  deleteFaq: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/faqs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  reorderFaqs: (orderedIds: string[]) =>
    apiFetch<{ faqs: FaqItem[] }>('/api/admin/faqs/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),

  getPromotions: () => apiFetch<{ promotions: PromotionItem[] }>('/api/admin/promotions'),

  createPromotion: (promo: Partial<PromotionItem>) =>
    apiFetch<{ promotion: PromotionItem }>('/api/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(promo),
    }),

  updatePromotion: (id: string, promo: Partial<PromotionItem>) =>
    apiFetch<{ promotion: PromotionItem }>(`/api/admin/promotions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(promo),
    }),

  deletePromotion: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/promotions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getInquiries: () => apiFetch<{ enquiries: Enquiry[] }>('/api/admin/inquiries'),

  updateInquiry: (id: string, body: { status?: EnquiryStatus; note?: string }) =>
    apiFetch<{ enquiry: Enquiry }>(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  retryInquiryEmail: (id: string) =>
    apiFetch<{ enquiry: Enquiry; emailDelivery: { customerStatus: string; artisanStatus: string; error?: string } }>(
      `/api/admin/inquiries/${encodeURIComponent(id)}/retry-email`,
      { method: 'POST' },
    ),

  getAnalytics: (days = 30) => apiFetch<AnalyticsOverview>(`/api/admin/analytics?days=${days}`),

  getUsers: () => apiFetch<{ users: AdminUser[] }>('/api/admin/users'),

  createUser: (body: {
    email: string;
    displayName: string;
    password: string;
    role: UserRole;
    permissions: StaffPermission[];
  }) =>
    apiFetch<{ user: AdminUser }>('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateUser: (
    id: string,
    body: {
      displayName?: string;
      role?: UserRole;
      permissions?: StaffPermission[];
      isActive?: boolean;
      password?: string;
    },
  ) =>
    apiFetch<{ user: AdminUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  getAuditLogs: (limit = 150) => apiFetch<{ logs: AuditLogEntry[] }>(`/api/admin/audit-logs?limit=${limit}`),

  getIntegrations: () => apiFetch<{ status: IntegrationStatus }>('/api/admin/integrations'),
};
