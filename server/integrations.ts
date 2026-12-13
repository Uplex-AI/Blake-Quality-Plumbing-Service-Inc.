import { Resend } from 'resend';
import type { AnalyticsOverview, Enquiry, SiteSettings } from '../src/shared/types';

export interface EmailDispatchResult {
  customerStatus: 'sent' | 'failed' | 'not_configured';
  artisanStatus: 'sent' | 'failed' | 'not_configured';
  error?: string;
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && (process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL));
}

export function getArtisanNotificationEmail(settingsEmail?: string): string {
  return process.env.NOTIFICATION_EMAIL || process.env.ARTISAN_NOTIFICATION_EMAIL || settingsEmail || 'blakequalityplumbing@yahoo.com';
}

function resendFrom(): string | undefined {
  return process.env.EMAIL_FROM || process.env.RESEND_FROM_EMAIL;
}

export async function sendEnquiryEmails(
  enquiry: Enquiry,
  settings: SiteSettings,
  appUrl: string,
): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = resendFrom();

  if (!apiKey || !fromEmail) {
    return {
      customerStatus: 'not_configured',
      artisanStatus: 'not_configured',
      error: 'Logged preview. RESEND_API_KEY or EMAIL_FROM is not configured, so nothing was sent.',
    };
  }

  const resend = new Resend(apiKey);
  const businessEmail = getArtisanNotificationEmail(settings.email);
  const adminLink = `${appUrl.replace(/\/$/, '')}/admin/inquiries`;
  const categoryLabel = enquiry.serviceCategory || enquiry.serviceRequested;
  const preferredDateLine = enquiry.preferredDate
    ? `${enquiry.preferredDate} (pending confirmation — our team will contact you to confirm availability)`
    : 'Not specified';
  const photoCount = enquiry.photos?.length ?? 0;

  let customerStatus: 'sent' | 'failed' = 'failed';
  let artisanStatus: 'sent' | 'failed' = 'failed';
  const errors: string[] = [];

  try {
    const custRes = await resend.emails.send({
      from: fromEmail,
      to: [enquiry.email],
      subject: `Service Booking Request Received — ${settings.brandName}`,
      text: [
        `Hi ${enquiry.firstName},`,
        '',
        `Thank you for booking with ${settings.brandName}. We have received your service request (Status: New), and a member of our team will contact you to confirm appointment availability.`,
        '',
        'Request Summary:',
        `- Service Category: ${categoryLabel}`,
        `- Preferred Date: ${preferredDateLine}`,
        `- Service Address: ${enquiry.address}`,
        `- Photos Attached: ${photoCount}`,
        `- Problem Description: ${enquiry.message}`,
        '',
        'Please note: Your preferred appointment date is a request and is not confirmed until our team speaks with you.',
        `For urgent assistance, please call ${settings.phoneDisplay}.`,
        '',
        `${settings.brandName}`,
        settings.address,
      ].join('\n'),
    });
    if (custRes.error) {
      errors.push(`Customer email: ${custRes.error.message}`);
    } else {
      customerStatus = 'sent';
    }
  } catch (err) {
    errors.push(`Customer email: ${err instanceof Error ? err.message : 'Send failed'}`);
  }

  try {
    const bizRes = await resend.emails.send({
      from: fromEmail,
      to: [businessEmail],
      replyTo: enquiry.email,
      subject: `New Service Request (${categoryLabel}) — ${enquiry.firstName} ${enquiry.lastName}`,
      text: [
        `New customer service booking request received on ${settings.brandName} (Status: New):`,
        '',
        `Customer: ${enquiry.firstName} ${enquiry.lastName}`,
        `Phone: ${enquiry.phone}`,
        `Email: ${enquiry.email}`,
        `Service Address: ${enquiry.address}`,
        `Service Category: ${categoryLabel}`,
        `Preferred Date: ${enquiry.preferredDate || 'Not specified'} (needs team confirmation)`,
        `Photos Uploaded: ${photoCount}`,
        '',
        'Problem Description:',
        enquiry.message,
        '',
        `Review details, inspect photos, and update status in Service Requests: ${adminLink}`,
      ].join('\n'),
    });
    if (bizRes.error) {
      errors.push(`Business notification: ${bizRes.error.message}`);
    } else {
      artisanStatus = 'sent';
    }
  } catch (err) {
    errors.push(`Business notification: ${err instanceof Error ? err.message : 'Send failed'}`);
  }

  return {
    customerStatus,
    artisanStatus,
    error: errors.length > 0 ? errors.join(' | ') : undefined,
  };
}

export async function sendContactMessageEmails(
  contact: { name: string; email: string; phone: string; subject: string; message: string },
  settings: SiteSettings,
): Promise<EmailDispatchResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = resendFrom();

  if (!apiKey || !fromEmail) {
    return {
      customerStatus: 'not_configured',
      artisanStatus: 'not_configured',
      error: 'Logged preview. RESEND_API_KEY or EMAIL_FROM is not configured, so nothing was sent.',
    };
  }

  const resend = new Resend(apiKey);
  const businessEmail = getArtisanNotificationEmail(settings.email);

  let customerStatus: 'sent' | 'failed' = 'failed';
  let artisanStatus: 'sent' | 'failed' = 'failed';
  const errors: string[] = [];

  try {
    const custRes = await resend.emails.send({
      from: fromEmail,
      to: [contact.email],
      subject: `Message Received — ${settings.brandName}`,
      text: [
        `Hi ${contact.name},`,
        '',
        `Thank you for contacting ${settings.brandName}. We have received your message and a member of our team will respond shortly.`,
        '',
        `Subject: ${contact.subject}`,
        `Message: ${contact.message}`,
        '',
        `For urgent assistance, please call ${settings.phoneDisplay}.`,
        '',
        `${settings.brandName}`,
        settings.address,
      ].join('\n'),
    });
    if (custRes.error) {
      errors.push(`Customer email: ${custRes.error.message}`);
    } else {
      customerStatus = 'sent';
    }
  } catch (err) {
    errors.push(`Customer email: ${err instanceof Error ? err.message : 'Send failed'}`);
  }

  try {
    const bizRes = await resend.emails.send({
      from: fromEmail,
      to: [businessEmail],
      replyTo: contact.email,
      subject: `Contact Email: ${contact.subject} — ${contact.name}`,
      text: [
        `New website contact email received on ${settings.brandName}:`,
        '',
        `Name: ${contact.name}`,
        `Email: ${contact.email}`,
        `Phone: ${contact.phone || 'Not provided'}`,
        `Subject: ${contact.subject}`,
        '',
        'Message:',
        contact.message,
      ].join('\n'),
    });
    if (bizRes.error) {
      errors.push(`Business notification: ${bizRes.error.message}`);
    } else {
      artisanStatus = 'sent';
    }
  } catch (err) {
    errors.push(`Business notification: ${err instanceof Error ? err.message : 'Send failed'}`);
  }

  return {
    customerStatus,
    artisanStatus,
    error: errors.length > 0 ? errors.join(' | ') : undefined,
  };
}

export function isGa4DataApiConfigured(): boolean {
  return Boolean(process.env.GA4_PROPERTY_ID && process.env.GA4_SERVICE_ACCOUNT_JSON);
}

export async function fetchGa4AnalyticsOverview(periodDays = 30): Promise<AnalyticsOverview> {
  return {
    configured: false,
    periodDays,
    propertyId: process.env.GA4_PROPERTY_ID || null,
    message: 'Google Analytics is not connected on this site.',
    totals: {
      activeUsers: null,
      pageViews: null,
      phoneClicks: null,
      emailClicks: null,
      whatsappClicks: null,
      leadSubmissions: null,
    },
    dailySeries: [],
    topPages: [],
    trafficSources: [],
  };
}
