import type { Enquiry } from '../shared/types';

export const PLACEHOLDER_EMAIL = 'noemail@example.com';
export const WEBSITE_STREET = 'Not given';
export const PHONE_STREET = 'Phone';

export function leadName(enquiry: Enquiry): string {
  const last = enquiry.lastName === '.' || enquiry.lastName === '-' ? '' : enquiry.lastName;
  return `${enquiry.firstName} ${last}`.replace(/\s+/g, ' ').trim();
}

export function leadSource(enquiry: Enquiry): 'Phone' | 'Website' {
  return enquiry.street === PHONE_STREET ? 'Phone' : 'Website';
}

export function leadCity(enquiry: Enquiry): string {
  return enquiry.city?.trim() || 'Not given';
}

export function prettyPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
  if (local.length !== 10) return phone;
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)} ${local.slice(6)}`;
}

export function friendlyDay(value?: string, withYear = false): string {
  if (!value) return '';
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  });
}

export function splitPersonName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' ') || '.',
  };
}
