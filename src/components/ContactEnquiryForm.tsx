import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Phone } from 'lucide-react';
import type { BookingServiceCategory } from '../shared/types';
import { BOOKING_SERVICE_CATEGORIES, getLocalTodayYmd, mapServiceNameToCategory, validateEnquiryInput } from '../shared/validators';
import { api } from '../lib/api';
import { trackLeadSuccess, trackPhoneClick } from '../lib/analytics';

interface ContactEnquiryFormProps {
  defaultService?: string;
  phoneDisplay: string;
  phoneHref: string;
}

const PLACEHOLDER_EMAIL = 'noemail@example.com';

export function ContactEnquiryForm({ defaultService = '', phoneDisplay, phoneHref }: ContactEnquiryFormProps) {
  const formId = useId();
  const todayYmd = getLocalTodayYmd();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [serviceCategory, setServiceCategory] = useState<BookingServiceCategory>(() =>
    defaultService ? mapServiceNameToCategory(defaultService) : 'Plumbing',
  );
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitError('');
    const parts = name.trim().split(/\s+/).filter(Boolean);
    const validation = validateEnquiryInput(
      {
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' ') || '.',
        phone,
        email: PLACEHOLDER_EMAIL,
        street: 'Not given',
        city,
        serviceCategory,
        serviceRequested: defaultService ? `${serviceCategory} ${defaultService}` : `${serviceCategory} Service`,
        preferredDate,
        message,
      },
      { minDateYmd: todayYmd },
    );

    if (!validation.valid || !validation.data) {
      setFieldErrors({
        name: validation.errors.firstName || validation.errors.lastName || '',
        phone: validation.errors.phone || '',
        city: validation.errors.city || '',
        serviceCategory: validation.errors.serviceCategory || '',
        preferredDate: validation.errors.preferredDate || '',
        message: validation.errors.message || '',
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await api.submitEnquiry({ ...validation.data });
      trackLeadSuccess(validation.data.serviceCategory);
      setDone(true);
      setName('');
      setPhone('');
      setCity('');
      setMessage('');
      setPreferredDate('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to send your request right now. Please call us.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence mode="wait">
      {done ? (
        <motion.div key="done" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8">
          <div className="flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            <h3 className="font-display text-2xl font-bold">Request received</h3>
          </div>
          <p className="text-base leading-relaxed text-slate-700">We got your request. Someone from the team will call you to confirm the day.</p>
          <div className="flex flex-wrap gap-3">
            <a href={phoneHref} onClick={() => trackPhoneClick('enquiry_confirmation')} className="inline-flex items-center gap-2 rounded-lg bg-[#B45309] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#92400E]">
              <Phone className="h-4 w-4" />
              Call {phoneDisplay}
            </a>
            <button type="button" onClick={() => setDone(false)} className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#24282E]">
              Send another request
            </button>
          </div>
        </motion.div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field id={`${formId}-name`} label="Your name" error={fieldErrors.name}>
            <input id={`${formId}-name`} value={name} onChange={(event) => setName(event.target.value)} required className={fieldClass} />
          </Field>
          <Field id={`${formId}-phone`} label="Phone" error={fieldErrors.phone}>
            <input id={`${formId}-phone`} value={phone} onChange={(event) => setPhone(event.target.value)} required className={fieldClass} />
          </Field>
          <Field id={`${formId}-service`} label="Service" error={fieldErrors.serviceCategory}>
            <select id={`${formId}-service`} value={serviceCategory} onChange={(event) => setServiceCategory(event.target.value as BookingServiceCategory)} className={fieldClass}>
              {BOOKING_SERVICE_CATEGORIES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field id={`${formId}-city`} label="City" error={fieldErrors.city}>
            <input id={`${formId}-city`} value={city} onChange={(event) => setCity(event.target.value)} required className={fieldClass} />
          </Field>
          <Field id={`${formId}-date`} label="Preferred date" error={fieldErrors.preferredDate}>
            <input id={`${formId}-date`} type="date" min={todayYmd} value={preferredDate} onChange={(event) => setPreferredDate(event.target.value)} required className={fieldClass} />
          </Field>
          <Field id={`${formId}-note`} label="What do you need?" error={fieldErrors.message}>
            <textarea id={`${formId}-note`} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} required className={fieldClass} />
          </Field>
          {submitError && <p className="text-sm text-red-700">{submitError}</p>}
          <button type="submit" disabled={submitting} className="inline-flex items-center justify-center rounded-lg bg-[#B45309] px-5 py-3 text-sm font-semibold text-white hover:bg-[#92400E] disabled:opacity-60">
            {submitting ? 'Sending...' : 'Book a service'}
          </button>
        </form>
      )}
    </AnimatePresence>
  );
}

const fieldClass = 'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-[#24282E] outline-none focus:border-[#1B3147] focus:ring-2 focus:ring-[#1B3147]/20';

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="text-sm font-semibold text-[#24282E]">{label}</span>
      {children}
      {error ? <span className="block text-xs text-red-600">{error}</span> : null}
    </label>
  );
}
