import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Image as ImageIcon, Inbox, Mail, MapPin, Phone, Plus, Search, UserCheck, X } from 'lucide-react';
import type { AdminUser, Enquiry, EnquiryPhoto, EnquiryStatus } from '../shared/types';
import { ENQUIRY_STATUSES } from '../shared/validators';
import { api, fetchProtectedBlobUrl } from '../lib/api';
import { AddLeadModal } from './AddLeadModal';
import { friendlyDay, leadCity, leadName, leadSource, prettyPhone, PLACEHOLDER_EMAIL } from './leadUtils';
import { EmptyState, Modal, PageHeader, Pill, PrimaryButton, enquiryTone, inputClass } from './ui/kit';

function SecureAdminPhoto({
  enquiryId,
  photo,
  onExpand,
}: {
  enquiryId: string;
  photo: EnquiryPhoto;
  onExpand: (url: string, photo: EnquiryPhoto) => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    fetchProtectedBlobUrl(`/api/admin/inquiries/${encodeURIComponent(enquiryId)}/photos/${encodeURIComponent(photo.id)}`)
      .then((url) => {
        createdUrl = url;
        if (active) {
          setBlobUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [enquiryId, photo.id]);

  if (failed) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 flex items-center gap-2">
        <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="truncate">{photo.originalName} (unavailable)</span>
      </div>
    );
  }

  if (!blobUrl) {
    return <div className="aspect-[4/3] rounded-lg bg-slate-100 animate-pulse" />;
  }

  return (
    <button
      type="button"
      onClick={() => onExpand(blobUrl, photo)}
      className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-2xl border border-[#e6edf7] bg-slate-100 text-left transition hover:border-[#123f86]"
      aria-label={`View uploaded photo ${photo.originalName}`}
    >
      <img
        src={blobUrl}
        alt={photo.originalName}
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 py-1.5 text-[11px] text-white truncate">
        {photo.originalName}
      </div>
    </button>
  );
}

export function AdminInquiriesPage({ currentUser }: { currentUser?: AdminUser }) {
  const [params] = useSearchParams();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [selectedId, setSelectedId] = useState<string>(params.get('id') || '');
  const [statusFilter, setStatusFilter] = useState<'All' | EnquiryStatus>('All');
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>('New');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(null);

  async function load() {
    try {
      const res = await api.getInquiries();
      setEnquiries(res.enquiries);
      const requested = params.get('id');
      const initial = requested ? res.enquiries.find((item) => item.id === requested) : undefined;
      if (initial) {
        setSelectedId(initial.id);
        setNextStatus(initial.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load service requests.');
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = enquiries.filter((e) => {
    if (statusFilter !== 'All' && e.status !== statusFilter) return false;
    if (cityFilter !== 'All' && leadCity(e) !== cityFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        leadName(e).toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        (e.serviceCategory || e.serviceRequested).toLowerCase().includes(q) ||
        leadCity(e).toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selected = enquiries.find((e) => e.id === selectedId) ?? null;
  const cities = Array.from(new Set(enquiries.map((item) => leadCity(item)))).sort();
  const recent = [...enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);

  useEffect(() => {
    if (selected) {
      setNextStatus(selected.status);
    }
  }, [selected?.id, selected?.status]);

  async function handleUpdate(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      const res = await api.updateInquiry(selected.id, {
        status: nextStatus,
        note: noteInput.trim() || undefined,
      });
      setEnquiries((prev) => prev.map((item) => (item.id === res.enquiry.id ? res.enquiry : item)));
      setNoteInput('');
      setFeedback(
        `Booking updated${res.enquiry.attendedByName ? ` — attended by ${res.enquiry.attendedByName}` : ''}.`,
      );
      window.dispatchEvent(new Event('artisan-bookings-changed'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update service request.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRetryEmail(id: string) {
    setFeedback('');
    setError('');
    try {
      const res = await api.retryInquiryEmail(id);
      setEnquiries((prev) => prev.map((item) => (item.id === res.enquiry.id ? res.enquiry : item)));
      setFeedback(
        `Email retry complete: customer=${res.emailDelivery.customerStatus}, office=${res.emailDelivery.artisanStatus}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to retry email delivery.');
    }
  }

  const statusCards: Array<{ status: EnquiryStatus; className: string; valueClass: string }> = [
    { status: 'New', className: 'bg-gradient-to-br from-[#184a9e] to-[#0e326e] text-white', valueClass: 'text-[#f6c945]' },
    { status: 'Contacted', className: 'bg-[#e8f0ff] text-[#123f86] ring-1 ring-[#d5e2fb]', valueClass: 'text-[#123f86]' },
    { status: 'Scheduled', className: 'bg-[#f3eeff] text-[#5b3cc4] ring-1 ring-[#e4d9ff]', valueClass: 'text-[#5b3cc4]' },
    { status: 'Completed', className: 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-100', valueClass: 'text-emerald-800' },
  ];

  async function quickStatus(item: Enquiry, status: EnquiryStatus) {
    if (status === item.status) return;
    try {
      const res = await api.updateInquiry(item.id, { status });
      setEnquiries((prev) => prev.map((entry) => (entry.id === res.enquiry.id ? res.enquiry : entry)));
      if (selectedId === item.id) setNextStatus(res.enquiry.status);
      window.dispatchEvent(new Event('artisan-bookings-changed'));
      setFeedback(`${item.firstName} is now ${status}.`);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update this booking.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Every request in one list. Click a row to see the full details and change the status."
        actions={
          <PrimaryButton onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" />
            Add new lead
          </PrimaryButton>
        }
      />

      {feedback && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{feedback}</div>}
      {error && <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statusCards.map((card) => {
          const count = enquiries.filter((item) => item.status === card.status).length;
          const active = statusFilter === card.status;
          return (
            <button
              key={card.status}
              type="button"
              onClick={() => setStatusFilter(active ? 'All' : card.status)}
              className={`rounded-3xl p-4 text-left shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] transition ${card.className} ${active ? 'ring-2 ring-[#f6c945]' : ''}`}
            >
              <p className="text-sm font-medium">{card.status}</p>
              <p className={`mt-1 text-3xl font-semibold tabular-nums ${card.valueClass}`}>{count}</p>
            </button>
          );
        })}
      </div>

      {recent.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 self-center text-xs font-semibold uppercase tracking-wide text-[#6d7b92]">Recent</span>
          {recent.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setNextStatus(item.status);
              }}
              className="shrink-0 rounded-2xl bg-white px-3 py-2 text-left ring-1 ring-[#e6edf7]"
            >
              <span className="block text-sm font-semibold text-[#172033]">{leadName(item)}</span>
              <span className="block text-xs text-[#6d7b92]">{item.serviceCategory || item.serviceRequested}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'All' | EnquiryStatus)} className={`${inputClass} sm:w-48`}>
          <option value="All">All statuses</option>
          {ENQUIRY_STATUSES.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
        <select value={cityFilter} onChange={(event) => setCityFilter(event.target.value)} className={`${inputClass} sm:w-48`}>
          <option value="All">All cities</option>
          {cities.map((city) => (
            <option key={city} value={city}>{city}</option>
          ))}
        </select>
        <div className="relative w-full sm:ml-auto sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b97ad]" aria-hidden="true" />
          <input type="search" placeholder="Search name or phone" value={query} onChange={(event) => setQuery(event.target.value)} className={`${inputClass} pl-9`} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title="No bookings in this view" body="Try another status or city, or add a lead from a phone call." />
      ) : (
        <div className="overflow-x-auto rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7]">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-[#eef2f8] text-xs uppercase tracking-wide text-[#6d7b92]">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Service</th>
                <th className="px-4 py-3 font-semibold">City</th>
                <th className="px-4 py-3 font-semibold">Preferred date</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Received</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => {
                    setSelectedId(item.id);
                    setNextStatus(item.status);
                  }}
                  className="cursor-pointer border-b border-[#f3f6fb] last:border-0 hover:bg-[#f8fafc]"
                >
                  <td className="px-4 py-3 font-semibold text-[#172033]">{leadName(item)}</td>
                  <td className="px-4 py-3 tabular-nums text-[#172033]">{prettyPhone(item.phone)}</td>
                  <td className="px-4 py-3 text-[#3d4c66]">{item.serviceCategory || item.serviceRequested}</td>
                  <td className="px-4 py-3 text-[#3d4c66]">{leadCity(item)}</td>
                  <td className="px-4 py-3 text-[#3d4c66]">{item.preferredDate ? friendlyDay(item.preferredDate) : 'Not set'}</td>
                  <td className="px-4 py-3">
                    <Pill tone={leadSource(item) === 'Phone' ? 'yellow' : 'blue'}>{leadSource(item)}</Pill>
                  </td>
                  <td className="px-4 py-3">
                    <Pill tone={enquiryTone(item.status)}>{item.status}</Pill>
                  </td>
                  <td className="px-4 py-3 text-[#6d7b92]">{friendlyDay(item.createdAt, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <Modal
          title={leadName(selected)}
          description={`${selected.serviceCategory || selected.serviceRequested}, ${leadCity(selected)}`}
          onClose={() => setSelectedId('')}
          wide
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={enquiryTone(selected.status)}>{selected.status}</Pill>
              <Pill tone={leadSource(selected) === 'Phone' ? 'yellow' : 'blue'}>{leadSource(selected)}</Pill>
              {selected.attendedByName ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                  <UserCheck className="h-3.5 w-3.5" />
                  Attended by {selected.attendedByName}
                </span>
              ) : (
                <span className="text-xs text-[#8a6200]">Not attended yet</span>
              )}
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-[#123f86]" /><a className="font-semibold" href={`tel:${selected.phone.replace(/\D/g, '')}`}>{prettyPhone(selected.phone)}</a></p>
              {selected.email !== PLACEHOLDER_EMAIL && (
                <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-[#123f86]" /><a href={`mailto:${selected.email}`}>{selected.email}</a></p>
              )}
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[#a37b08]" />{leadCity(selected)}</p>
              <p className="flex items-center gap-2"><Calendar className="h-4 w-4 text-[#a37b08]" />{selected.preferredDate ? friendlyDay(selected.preferredDate, true) : 'No preferred day'}</p>
            </div>
            <div className="rounded-2xl bg-[#f8fafc] p-4">
              <p className="text-xs font-semibold text-[#6d7b92]">What they need</p>
              <p className="mt-1 text-sm text-[#172033] whitespace-pre-wrap">{selected.message}</p>
            </div>
            {selected.photos && selected.photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {selected.photos.map((photo) => (
                  <SecureAdminPhoto key={photo.id} enquiryId={selected.id} photo={photo} onExpand={(url, item) => setLightbox({ url, name: item.originalName })} />
                ))}
              </div>
            )}
            <form onSubmit={handleUpdate} className="space-y-3 border-t border-[#eef2f8] pt-4">
              <label className="block text-sm font-medium text-[#172033]" htmlFor="admin-request-status">Status</label>
              <select id="admin-request-status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value as EnquiryStatus)} className={inputClass}>
                {ENQUIRY_STATUSES.map((status) => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
              <label className="block text-sm font-medium text-[#172033]" htmlFor="admin-internal-note">Note for the team</label>
              <textarea id="admin-internal-note" rows={2} value={noteInput} onChange={(event) => setNoteInput(event.target.value)} placeholder="What you told them, or the day you agreed" className={inputClass} />
              <PrimaryButton type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</PrimaryButton>
              {currentUser && <p className="text-xs text-[#6d7b92]">This records that {currentUser.displayName} attended the request.</p>}
            </form>
            {selected.internalNotes.length > 0 && (
              <div className="space-y-2">
                {selected.internalNotes.map((note) => (
                  <div key={note.id} className="rounded-2xl bg-[#f8fafc] p-3 text-sm">
                    <p className="text-xs text-[#6d7b92]">{note.authorName} · {friendlyDay(note.createdAt, true)}</p>
                    <p className="mt-1 text-[#172033]">{note.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {showAdd && <AddLeadModal onClose={() => setShowAdd(false)} onCreated={() => { void load(); }} />}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.name}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-[#24282E] truncate">{lightbox.name}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Close photo preview"
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[80vh]">
              <img src={lightbox.url} alt={lightbox.name} className="max-h-[80vh] w-auto object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
