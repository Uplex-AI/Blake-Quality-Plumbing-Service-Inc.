import type { AdminUser, BookingServiceCategory, EnquiryStatus, StaffPermission } from './types';

export interface EnquiryInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  address: string;
  serviceCategory: BookingServiceCategory;
  serviceRequested: string;
  preferredDate: string;
  message: string;
}

export interface Step1CustomerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  address: string;
}

export interface Step2ServiceDetails {
  serviceCategory: BookingServiceCategory;
  serviceRequested: string;
  preferredDate: string;
  message: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  errors: Record<string, string>;
  data?: T;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_DIGIT_MIN = 10;

export interface ContactEmailInput {
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
}

export const ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'Contacted', 'Scheduled', 'Completed'];

export const BOOKING_SERVICE_CATEGORIES: BookingServiceCategory[] = [
  'Plumbing',
  'Heating',
  'Cooling',
  'Electrical',
];

export const MAX_BOOKING_PHOTOS = 3;
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const ALL_STAFF_PERMISSIONS: StaffPermission[] = [
  'content',
  'services',
  'blog',
  'faqs',
  'promotions',
  'inquiries',
  'analytics',
];

export function cleanText(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function isValidSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  if (trimmed.startsWith('tel:') || trimmed.startsWith('mailto:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHref(href: string, fallback = '/'): string {
  return isValidSafeHref(href) ? href.trim() : fallback;
}

export function normalizeSlug(raw: string, prefix = '/'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/\/{2,}/g, '/')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return prefix;
  const withPrefix = cleaned.startsWith(prefix)
    ? cleaned
    : `${prefix.replace(/\/$/, '')}/${cleaned.replace(/^\/+/, '')}`;
  return withPrefix.replace(/\/+$/, '').replace(/-+$/, '') || '/';
}

export function getLocalTodayYmd(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function validateStep1CustomerInfo(raw: Record<string, unknown>): ValidationResult<Step1CustomerInfo> {
  const firstName = cleanText(raw.firstName, 80);
  const lastName = cleanText(raw.lastName, 80);
  const email = cleanText(raw.email, 160).toLowerCase();
  const phone = cleanText(raw.phone, 40);
  const street = cleanText(raw.street, 140);
  const city = cleanText(raw.city, 80);
  const state = cleanText(raw.state, 40).toUpperCase();
  const zip = cleanText(raw.zip, 20);

  const errors: Record<string, string> = {};

  if (firstName.length < 1) {
    errors.firstName = 'Please enter your first name.';
  }
  if (lastName.length < 1) {
    errors.lastName = 'Please enter your last name.';
  }
  const phoneDigits = phone.replace(/\D/g, '');
  if (phoneDigits.length < PHONE_DIGIT_MIN) {
    errors.phone = 'Please enter a 10-digit phone number so we can reach you.';
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (street.length < 3) {
    errors.street = 'Please enter your street address.';
  }
  if (city.length < 2) {
    errors.city = 'Please enter your city or town.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const address = [street, city].filter(Boolean).join(', ');

  return {
    valid: true,
    errors: {},
    data: {
      firstName,
      lastName,
      email,
      phone,
      street,
      city,
      state,
      zip,
      address,
    },
  };
}

export function validateContactEmailInput(raw: Record<string, unknown>): ValidationResult<ContactEmailInput> {
  const name = cleanText(raw.name, 120);
  const email = cleanText(raw.email, 160).toLowerCase();
  const phone = cleanText(raw.phone, 40);
  const subject = cleanText(raw.subject, 160);
  const message = cleanText(raw.message, 4000);

  const errors: Record<string, string> = {};

  if (name.length < 2) {
    errors.name = 'Please enter your name.';
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (phone && phone.replace(/\D/g, '').length < PHONE_DIGIT_MIN) {
    errors.phone = 'Please enter a valid 10-digit phone number or leave it blank.';
  }
  if (message.length < 5) {
    errors.message = 'Please enter your message.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      email,
      phone,
      subject: subject || 'Website Contact Inquiry',
      message,
    },
  };
}

export function validateStep2ServiceDetails(
  raw: Record<string, unknown>,
  minDateYmd = getLocalTodayYmd(),
): ValidationResult<Step2ServiceDetails> {
  const rawCategory = cleanText(raw.serviceCategory, 40);
  const message = cleanText(raw.message, 4000);
  const preferredDate = cleanText(raw.preferredDate, 20);
  const serviceRequestedRaw = cleanText(raw.serviceRequested, 120);

  const errors: Record<string, string> = {};

  if (!BOOKING_SERVICE_CATEGORIES.includes(rawCategory as BookingServiceCategory)) {
    errors.serviceCategory = 'Please select Plumbing, Heating, Cooling, or Electrical.';
  }

  if (message.length < 5) {
    errors.message = 'Please describe the issue or repair you need help with.';
  }

  if (!DATE_REGEX.test(preferredDate)) {
    errors.preferredDate = 'Please select a preferred appointment date.';
  } else {
    const parsed = new Date(`${preferredDate}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== preferredDate) {
      errors.preferredDate = 'Please enter a valid appointment date.';
    } else if (preferredDate < minDateYmd) {
      errors.preferredDate = 'Preferred date cannot be in the past.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const serviceCategory = rawCategory as BookingServiceCategory;
  const serviceRequested = serviceRequestedRaw || `${serviceCategory} Service`;

  return {
    valid: true,
    errors: {},
    data: {
      serviceCategory,
      serviceRequested,
      preferredDate,
      message,
    },
  };
}

export function validateEnquiryInput(
  raw: Record<string, unknown>,
  options: { minDateYmd?: string } = {},
): ValidationResult<EnquiryInput> {
  const step1 = validateStep1CustomerInfo(raw);
  const step2 = validateStep2ServiceDetails(raw, options.minDateYmd);

  const errors = { ...step1.errors, ...step2.errors };
  if (Object.keys(errors).length > 0 || !step1.data || !step2.data) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      ...step1.data,
      ...step2.data,
    },
  };
}

export function mapServiceNameToCategory(nameOrCategory?: string): BookingServiceCategory {
  const lower = (nameOrCategory || '').toLowerCase();
  if (lower.includes('heat') || lower.includes('furnace') || lower.includes('boiler')) {
    return 'Heating';
  }
  if (lower.includes('cool') || lower.includes('air conditioning') || lower.includes('ac ') || lower.includes('mini-split') || lower.includes('hvac')) {
    return 'Cooling';
  }
  if (lower.includes('electr') || lower.includes('lighting') || lower.includes('panel')) {
    return 'Electrical';
  }
  return 'Plumbing';
}

export function validateClientPhotoFiles(files: File[], existingCount = 0): { valid: boolean; error?: string } {
  if (existingCount + files.length > MAX_BOOKING_PHOTOS) {
    return { valid: false, error: `You can upload up to ${MAX_BOOKING_PHOTOS} photographs per request.` };
  }
  for (const file of files) {
    if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number])) {
      return { valid: false, error: `"${file.name}" must be a JPG, PNG, or WebP image.` };
    }
    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      return { valid: false, error: `"${file.name}" exceeds the 5 MB file size limit.` };
    }
  }
  return { valid: true };
}

export function isValidEnquiryStatus(value: unknown): value is EnquiryStatus {
  return typeof value === 'string' && ENQUIRY_STATUSES.includes(value as EnquiryStatus);
}

export function hasPermission(user: Pick<AdminUser, 'role' | 'permissions' | 'isActive'>, permission: StaffPermission): boolean {
  if (!user.isActive) return false;
  if (user.role === 'admin') return true;
  return user.permissions.includes(permission);
}

export function sanitizePermissions(input: unknown): StaffPermission[] {
  if (!Array.isArray(input)) return [];
  return Array.from(
    new Set(
      input.filter(
        (item): item is StaffPermission =>
          typeof item === 'string' && ALL_STAFF_PERMISSIONS.includes(item as StaffPermission),
      ),
    ),
  );
}

export function isBookingCtaHref(href: string): boolean {
  const normalized = href.trim().toLowerCase();
  return normalized === '/contact-us#enquiry-form' || normalized === '/contact-us';
}

export function formatConciseHeroSubtitle(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';

  const sentences = collapsed.match(/[^.!?]+(?:[.!?]+|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [collapsed];
  if (sentences.length === 1) {
    if (sentences[0].length <= 165) return sentences[0];
    const sliced = sentences[0].slice(0, 162);
    const lastSpace = sliced.lastIndexOf(' ');
    return `${(lastSpace > 60 ? sliced.slice(0, lastSpace) : sliced).replace(/[,:;]+$/, '')}.`;
  }

  const first = sentences[0];
  const combinedTwo = `${first} ${sentences[1]}`;
  if (combinedTwo.length <= 155) {
    return combinedTwo;
  }
  return first.length <= 165 ? first : formatConciseHeroSubtitle(first);
}

