declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initializedMeasurementId: string | null = null;

export function initGa4(measurementId?: string): void {
  const id = measurementId?.trim();
  if (!id || initializedMeasurementId === id || typeof document === 'undefined') return;

  initializedMeasurementId = id;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false });

  const existing = document.querySelector(`script[data-ga4-id="${id}"]`);
  if (!existing) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.setAttribute('data-ga4-id', id);
    document.head.appendChild(script);
  }
}

function sendEvent(eventName: string, params?: Record<string, unknown>): void {
  if (typeof window !== 'undefined' && typeof window.gtag === 'function' && initializedMeasurementId) {
    window.gtag('event', eventName, params ?? {});
  }
}

export function trackPageView(path: string, title: string): void {
  sendEvent('page_view', {
    page_path: path,
    page_title: title,
  });
}

export function trackPhoneClick(source: string): void {
  sendEvent('phone_click', { link_location: source });
}

export function trackEmailClick(source: string): void {
  sendEvent('email_click', { link_location: source });
}

export function trackWhatsappClick(source: string): void {
  sendEvent('whatsapp_click', { link_location: source });
}

export function trackLeadSuccess(serviceRequested: string): void {
  sendEvent('generate_lead', { service_requested: serviceRequested });
}

export function trackCtaClick(label: string, destination: string): void {
  sendEvent('cta_click', { cta_label: label, destination });
}
