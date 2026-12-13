import { useState, type FormEvent } from 'react';
import type { BookingServiceCategory } from '../shared/types';
import { BOOKING_SERVICE_CATEGORIES } from '../shared/validators';
import { api } from '../lib/api';
import { Field, FormFooter, Modal, SelectInput, TextArea, TextInput, pushToast } from './ui/kit';
import { PHONE_STREET, PLACEHOLDER_EMAIL, WEBSITE_STREET, splitPersonName } from './leadUtils';

export function AddLeadModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState<BookingServiceCategory>('Plumbing');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [source, setSource] = useState<'Phone' | 'Website'>('Phone');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = 'Add the customer name.';
    if (phone.replace(/\D/g, '').length < 10) next.phone = 'Add a 10 digit phone number.';
    if (city.trim().length < 2) next.city = 'Add the city or town.';
    if (!date) next.date = 'Pick a preferred day.';
    if (note.trim().length < 5) next.note = 'Add a short note about what they need.';
    setErrors(next);
    if (Object.keys(next).length) return;

    const person = splitPersonName(name);
    setSaving(true);
    try {
      await api.submitEnquiry({
        firstName: person.firstName,
        lastName: person.lastName,
        email: PLACEHOLDER_EMAIL,
        phone: phone.trim(),
        street: source === 'Phone' ? PHONE_STREET : WEBSITE_STREET,
        city: city.trim(),
        state: 'PA',
        zip: '',
        address: `${source === 'Phone' ? PHONE_STREET : WEBSITE_STREET}, ${city.trim()}`,
        serviceCategory: service,
        serviceRequested: `${service} Service`,
        preferredDate: date,
        message: note.trim(),
      });
      pushToast('Lead added.');
      window.dispatchEvent(new Event('artisan-bookings-changed'));
      onCreated();
      onClose();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The lead could not be saved.', 'err');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Add new lead"
      description="For a call that came in by phone. It shows up with your website bookings."
      onClose={onClose}
      footer={<FormFooter formId="add-lead-form" onCancel={onClose} saving={saving} saveLabel="Save lead" />}
    >
      <form id="add-lead-form" onSubmit={handleSubmit} className="space-y-4">
        <Field label="Name" required error={errors.name}>
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Helen Morales" />
        </Field>
        <Field label="Phone" required error={errors.phone}>
          <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="215 555 0142" />
        </Field>
        <Field label="Service">
          <SelectInput value={service} onChange={(event) => setService(event.target.value as BookingServiceCategory)}>
            {BOOKING_SERVICE_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectInput>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City" required error={errors.city}>
            <TextInput value={city} onChange={(event) => setCity(event.target.value)} placeholder="Durham" />
          </Field>
          <Field label="Preferred date" required error={errors.date}>
            <TextInput type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </Field>
        </div>
        <Field label="Source">
          <SelectInput value={source} onChange={(event) => setSource(event.target.value as 'Phone' | 'Website')}>
            <option value="Phone">Phone</option>
            <option value="Website">Website</option>
          </SelectInput>
        </Field>
        <Field label="Note" required error={errors.note} hint="A few words about the job.">
          <TextArea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
