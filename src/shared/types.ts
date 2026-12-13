export type ServiceCategory = 'plumbing' | 'heating' | 'cooling' | 'electrical';

export type BookingServiceCategory = 'Plumbing' | 'Heating' | 'Cooling' | 'Electrical';

export type EnquiryStatus = 'New' | 'Contacted' | 'Scheduled' | 'Completed';

export type UserRole = 'admin' | 'staff';

export type StaffPermission =
  | 'content'
  | 'services'
  | 'blog'
  | 'faqs'
  | 'promotions'
  | 'inquiries'
  | 'analytics';

export type PageType =
  | 'home'
  | 'service_overview'
  | 'service_detail'
  | 'location'
  | 'blog_index'
  | 'blog_post'
  | 'about'
  | 'contact'
  | 'careers'
  | 'products'
  | 'service_areas';

export interface SiteSettings {
  brandName: string;
  legalName: string;
  phoneDisplay: string;
  phoneHref: string;
  email: string;
  address: string;
  foundedYear: number;
  founderName: string;
  foundedStatement: string;
  googleRating: string;
  googleReviewCount: number;
  googleReviewsUrl: string;
  reviewsVerificationNote: string;
  openingHoursNote: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  yelpUrl: string;
  heroHeadline: string;
  heroHeadlineAccent: string;
  heroSupportingText: string;
  heroImageUrl: string;
  heroPrimaryCtaLabel: string;
  heroSecondaryCtaLabel: string;
  introHeading: string;
  introBody: string;
  introYoutubeId: string;
  introVideoTitle: string;
  serviceAreasHeadline: string;
  serviceAreasSubheadline: string;
  serviceAreasImageUrl: string;
  serviceAreasVerificationNote: string;
  finalCtaHeadline: string;
  finalCtaSubheadline: string;
  whatsappNumber: string;
  paviorTeamId: string;
  paviorEnabled: boolean;
  ga4MeasurementId: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  category: ServiceCategory;
  name: string;
  shortDescription: string;
  heroSubtitle: string;
  highlights: string[];
  bodyParagraphs: string[];
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  sortOrder: number;
  isFeatured: boolean;
  isPublished: boolean;
  metaTitle: string;
  metaDescription: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ContentPage {
  id: string;
  slug: string;
  pageType: PageType;
  title: string;
  h1: string;
  heroSubtitle: string;
  bodySections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
  featuredImage: string;
  metaTitle: string;
  metaDescription: string;
  county?: string;
  towns?: string[];
  isPublished: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string[];
  category: string;
  featuredImage: string;
  imageAlt: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  isPublished: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  targetPage: 'home' | ServiceCategory | 'all';
  sortOrder: number;
  isPublished: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface PromotionItem {
  id: string;
  title: string;
  summary: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface EnquiryNote {
  id: string;
  authorId: string;
  authorName: string;
  note: string;
  createdAt: string;
}

export interface EnquiryPhoto {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  address: string;
  serviceCategory?: BookingServiceCategory;
  serviceRequested: string;
  preferredDate?: string;
  message: string;
  photos?: EnquiryPhoto[];
  status: EnquiryStatus;
  attendedById?: string;
  attendedByName?: string;
  attendedAt?: string;
  internalNotes: EnquiryNote[];
  customerEmailStatus: 'sent' | 'failed' | 'not_configured';
  artisanEmailStatus: 'sent' | 'failed' | 'not_configured';
  emailError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  permissions: StaffPermission[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  beforeValue?: unknown;
  afterValue?: unknown;
  createdAt: string;
}

export interface ServiceAreasData {
  bucks: string[];
  montgomery: string[];
  southernLehigh: string[];
}

export interface PublicBootstrapPayload {
  settings: SiteSettings;
  services: ServiceItem[];
  pages: ContentPage[];
  blogPosts: BlogPost[];
  faqs: FaqItem[];
  activePromotion: PromotionItem | null;
  serviceAreas: ServiceAreasData;
}

export interface IntegrationStatus {
  databaseConnected: boolean;
  databaseMode: 'neon' | 'local_preview_fallback';
  databaseMessage: string;
  resendConfigured: boolean;
  resendFromEmail: string | null;
  artisanNotificationEmail: string;
  ga4MeasurementConfigured: boolean;
  ga4DataApiConfigured: boolean;
  paviorConfigured: boolean;
  whatsappConfigured: boolean;
  monitoringConfigured: false;
}

export interface AnalyticsOverview {
  configured: boolean;
  periodDays: number;
  propertyId: string | null;
  message?: string;
  totals: {
    activeUsers: number | null;
    pageViews: number | null;
    phoneClicks: number | null;
    emailClicks: number | null;
    whatsappClicks: number | null;
    leadSubmissions: number | null;
  };
  dailySeries: Array<{
    date: string;
    users: number;
    pageViews: number;
  }>;
  topPages: Array<{
    path: string;
    views: number;
  }>;
  trafficSources: Array<{
    source: string;
    sessions: number;
  }>;
}
