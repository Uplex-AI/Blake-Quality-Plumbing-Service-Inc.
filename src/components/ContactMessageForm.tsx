import { useId, useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, Phone, Send } from 'lucide-react';
import { validateContactEmailInput } from '../shared/validators';
import { api } from '../lib/api';
import { trackEmailClick, trackPhoneClick } from '../lib/analytics';

interface ContactMessageFormProps {
  phoneDisplay: string;
  phoneHref: string;
}

export function ContactMessageForm({ phoneDisplay, phoneHref }: ContactMessageFormProps) {
  const formId = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [acknowledgement, setAcknowledgement] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError('');

    const validation = validateContactEmailInput({ name, email, phone, subject, message });
    if (!validation.valid || !validation.data) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await api.submitContactEmail(validation.data);
      trackEmailClick('contact_email_form');
      setAcknowledgement(res.acknowledgement);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      const typed = err as Error & { fieldErrors?: Record<string, string> };
      if (typed.fieldErrors) setFieldErrors(typed.fieldErrors);
      setSubmitError(typed.message || 'Unable to send email right now. Please call us directly.');
    } finally {
      setSubmitting(false);
    }
  }

  if (acknowledgement) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-3 text-emerald-800">
          <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" aria-hidden="true" />
          <h3 className="font-display text-2xl font-bold">Email Sent</h3>
        </div>
        <p className="text-base text-slate-700 leading-relaxed">{acknowledgement}</p>
        <div className="pt-2 flex flex-wrap gap-3">
          <a
            href={phoneHref}
            onClick={() => trackPhoneClick('contact_confirmation')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B45309] hover:bg-white text-white hover:text-[#1B3147] border border-transparent hover:border-[#1B3147]/25 text-sm font-semibold transition-all duration-200"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            <span>Call {phoneDisplay}</span>
          </a>
          <button
            type="button"
            onClick={() => setAcknowledgement('')}
            className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#24282E] hover:bg-slate-50 cursor-pointer"
          >
            Send another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {submitError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${formId}-name`} className="block text-sm font-semibold text-[#24282E] mb-1.5">
            Your Name <span className="text-red-600">*</span>
          </label>
          <input
            id={`${formId}-name`}
            name="name"
            type="text"
            required
            placeholder="Jane Miller"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#24282E] focus:outline-none focus:ring-2 focus:ring-[#1B3147] focus:border-[#1B3147]"
          />
          {fieldErrors.name && <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-email`} className="block text-sm font-semibold text-[#24282E] mb-1.5">
            Email Address <span className="text-red-600">*</span>
          </label>
          <input
            id={`${formId}-email`}
            name="email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#24282E] focus:outline-none focus:ring-2 focus:ring-[#1B3147] focus:border-[#1B3147]"
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${formId}-phone`} className="block text-sm font-semibold text-[#24282E] mb-1.5">
            Phone Number <span className="text-xs font-normal text-[#43464d]">(Optional)</span>
          </label>
          <input
            id={`${formId}-phone`}
            name="phone"
            type="tel"
            placeholder="(215) 555-0199"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#24282E] focus:outline-none focus:ring-2 focus:ring-[#1B3147] focus:border-[#1B3147]"
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label htmlFor={`${formId}-subject`} className="block text-sm font-semibold text-[#24282E] mb-1.5">
            Subject <span className="text-xs font-normal text-[#43464d]">(Optional)</span>
          </label>
          <input
            id={`${formId}-subject`}
            name="subject"
            type="text"
            placeholder="General question or quote request"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#24282E] focus:outline-none focus:ring-2 focus:ring-[#1B3147] focus:border-[#1B3147]"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${formId}-message`} className="block text-sm font-semibold text-[#24282E] mb-1.5">
          Message <span className="text-red-600">*</span>
        </label>
        <textarea
          id={`${formId}-message`}
          name="message"
          rows={5}
          required
          placeholder="Write your message for the Durham office..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#24282E] focus:outline-none focus:ring-2 focus:ring-[#1B3147] focus:border-[#1B3147]"
        />
        {fieldErrors.message && <p className="mt-1 text-xs text-red-600">{fieldErrors.message}</p>}
      </div>

      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg bg-[#B45309] hover:bg-[#92400E] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>{submitting ? 'Sending Email...' : 'Send Email'}</span>
        </button>

        <span className="inline-flex items-center gap-1.5 text-xs text-[#43464d]">
          <Mail className="w-3.5 h-3.5 text-[#1B3147]" aria-hidden="true" />
          <span>Replies go to the Durham office</span>
        </span>
      </div>
    </form>
  );
}
