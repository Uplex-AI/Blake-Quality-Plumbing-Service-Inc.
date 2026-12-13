import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import type { ServiceCategory, ServiceItem } from '../shared/types';
import { IMAGE_ASSETS } from '../shared/routesCatalog';
import { api } from '../lib/api';
import { ImageUpload } from './ui/ImageUpload';
import {
  ConfirmDialog,
  EmptyState,
  Field,
  FormFooter,
  Modal,
  PageHeader,
  Pill,
  PrimaryButton,
  TextArea,
  TextInput,
  Toggle,
  pushToast,
} from './ui/kit';
import { reorderById, useDragReorder } from './ui/reorder';

interface AdminServicesPageProps {
  onContentChanged: () => void;
}

interface ServiceForm {
  id?: string;
  name: string;
  slug: string;
  category: ServiceCategory;
  shortDescription: string;
  heroSubtitle: string;
  highlightsText: string;
  bodyText: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  isFeatured: boolean;
  isPublished: boolean;
  metaTitle: string;
  metaDescription: string;
}

const EMPTY_FORM: ServiceForm = {
  name: '',
  slug: '',
  category: 'plumbing',
  shortDescription: '',
  heroSubtitle: '',
  highlightsText: '',
  bodyText: '',
  imageUrl: IMAGE_ASSETS.plumbing,
  ctaLabel: 'Book a Service',
  ctaHref: '/contact-us#enquiry-form',
  isFeatured: false,
  isPublished: true,
  metaTitle: '',
  metaDescription: '',
};

const CATEGORIES: Array<'all' | ServiceCategory> = ['all', 'plumbing', 'heating', 'cooling', 'electrical'];

const CATEGORY_TONE: Record<ServiceCategory, 'blue' | 'yellow' | 'violet' | 'green'> = {
  plumbing: 'blue',
  heating: 'yellow',
  cooling: 'violet',
  electrical: 'green',
};

function formFromService(service: ServiceItem): ServiceForm {
  return {
    id: service.id,
    name: service.name,
    slug: service.slug,
    category: service.category,
    shortDescription: service.shortDescription,
    heroSubtitle: service.heroSubtitle,
    highlightsText: service.highlights.join('\n'),
    bodyText: service.bodyParagraphs.join('\n\n'),
    imageUrl: service.imageUrl,
    ctaLabel: service.ctaLabel,
    ctaHref: service.ctaHref,
    isFeatured: service.isFeatured,
    isPublished: service.isPublished,
    metaTitle: service.metaTitle,
    metaDescription: service.metaDescription,
  };
}

export function AdminServicesPage({ onContentChanged }: AdminServicesPageProps) {
  const [params, setParams] = useSearchParams();
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | ServiceCategory>('all');
  const [editing, setEditing] = useState<ServiceForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<ServiceItem | null>(null);
  const [confirmPublish, setConfirmPublish] = useState<ServiceItem | null>(null);
  const [saving, setSaving] = useState(false);
  const drag = useDragReorder();

  async function loadServices() {
    try {
      const res = await api.getServices();
      setServices(res.services);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load services.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadServices();
  }, []);

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing({ ...EMPTY_FORM });
      setErrors({});
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  }, [params, setParams]);

  function validate(form: ServiceForm) {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Give this service a name customers will recognize.';
    if (!form.shortDescription.trim()) next.shortDescription = 'Add one sentence that explains the service.';
    if (form.slug && !form.slug.startsWith('/')) next.slug = 'The web address should start with /, like /drain-cleaning.';
    return next;
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const nextErrors = validate(editing);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      pushToast('Please fill in the highlighted fields.', 'err');
      return;
    }
    setSaving(true);
    const payload = {
      name: editing.name,
      slug: editing.slug,
      category: editing.category,
      shortDescription: editing.shortDescription,
      heroSubtitle: editing.heroSubtitle,
      highlights: editing.highlightsText.split('\n').map((line) => line.trim()).filter(Boolean),
      bodyParagraphs: editing.bodyText.split(/\n{2,}/).map((line) => line.trim()).filter(Boolean),
      imageUrl: editing.imageUrl,
      ctaLabel: editing.ctaLabel,
      ctaHref: editing.ctaHref,
      isFeatured: editing.isFeatured,
      isPublished: editing.isPublished,
      metaTitle: editing.metaTitle,
      metaDescription: editing.metaDescription,
    };
    try {
      if (editing.id) {
        await api.updateService(editing.id, payload);
        pushToast(`${editing.name} is updated.`);
      } else {
        await api.createService(payload);
        pushToast(`${editing.name} is now in your service list.`);
      }
      setEditing(null);
      await loadServices();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save this service.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleMove(fromId: string, toId: string) {
    const next = reorderById(services, fromId, toId, (service) => service.id);
    if (!next) return;
    setServices(next);
    try {
      const res = await api.reorderServices(next.map((service) => service.id));
      setServices(res.services);
      onContentChanged();
      pushToast('Service order saved.');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The new order could not be saved.', 'err');
      await loadServices();
    }
  }

  async function handleMoveStep(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= services.length) return;
    const next = [...services];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setServices(next);
    try {
      const res = await api.reorderServices(next.map((service) => service.id));
      setServices(res.services);
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The new order could not be saved.', 'err');
      await loadServices();
    }
  }

  async function handleTogglePublish() {
    if (!confirmPublish) return;
    const service = confirmPublish;
    setConfirmPublish(null);
    try {
      await api.updateService(service.id, { isPublished: !service.isPublished });
      await loadServices();
      onContentChanged();
      pushToast(`${service.name} is now ${service.isPublished ? 'hidden' : 'visible'} on the website.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update this service.', 'err');
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await api.deleteService(confirmDelete.id);
      pushToast(`${confirmDelete.name} was removed.`);
      setConfirmDelete(null);
      await loadServices();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete this service.', 'err');
    }
  }

  const visible = categoryFilter === 'all' ? services : services.filter((service) => service.category === categoryFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="The work you offer, shown as cards. Drag a card to change the order on the website."
        actions={
          <PrimaryButton
            onClick={() => {
              setEditing({ ...EMPTY_FORM });
              setErrors({});
            }}
          >
            <Plus className="h-4 w-4" />
            Add a service
          </PrimaryButton>
        }
      />

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((category) => {
          const count = category === 'all' ? services.length : services.filter((service) => service.category === category).length;
          const active = categoryFilter === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setCategoryFilter(category)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold capitalize transition ${
                active ? 'bg-[#123f86] text-white' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec] hover:bg-[#f6f8fc]'
              }`}
            >
              {category} <span className={active ? 'text-white/70' : 'text-[#8b97ad]'}>{count}</span>
            </button>
          );
        })}
      </div>

      {categoryFilter !== 'all' && (
        <p className="text-xs text-[#6d7b92]">Show every service to drag them into a new order.</p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-72 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Wrench className="h-6 w-6" />}
          title="No services in this group"
          body="Add a service and it will get its own page on the website, using the same layout as the others."
          action={
            <PrimaryButton onClick={() => setEditing({ ...EMPTY_FORM, category: categoryFilter === 'all' ? 'plumbing' : categoryFilter })}>
              <Plus className="h-4 w-4" />
              Add a service
            </PrimaryButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((service) => {
            const index = services.findIndex((item) => item.id === service.id);
            return (
              <article
                key={service.id}
                onDragOver={(event) => categoryFilter === 'all' && drag.over(event, service.id)}
                onDrop={(event) => categoryFilter === 'all' && drag.drop(event, service.id, handleMove)}
                className={`flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ring-1 ring-[#e6edf7] ${
                  drag.overId === service.id ? 'ring-2 ring-[#f6c945]' : ''
                } ${drag.draggingId === service.id ? 'opacity-60' : ''}`}
              >
                <div className="relative h-40 bg-[#e8f0ff]">
                  {service.imageUrl ? (
                    <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[#123f86]">
                      <Wrench className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute left-3 top-3">
                    <Pill tone={CATEGORY_TONE[service.category]}>
                      <span className="capitalize">{service.category}</span>
                    </Pill>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-base font-semibold text-[#172033]">{service.name}</h2>
                    <Pill tone={service.isPublished ? 'green' : 'slate'}>{service.isPublished ? 'Live' : 'Hidden'}</Pill>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#5c6b84]">{service.shortDescription}</p>
                  {service.isFeatured && <p className="mt-2 text-xs font-semibold text-[#a37b08]">Shown on the homepage</p>}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#eef2f8] pt-3">
                    <div className="flex items-center gap-0.5">
                      {categoryFilter === 'all' && (
                        <>
                          <div
                            draggable
                            onDragStart={(event) => drag.start(event, service.id)}
                            onDragEnd={drag.end}
                            className="cursor-grab rounded-lg p-1.5 text-[#8b97ad] hover:bg-[#f3f6fb] active:cursor-grabbing"
                            aria-label={`Drag to reorder ${service.name}`}
                            title="Drag to reorder"
                          >
                            <GripVertical className="h-4 w-4" />
                          </div>
                          <button type="button" aria-label={`Move ${service.name} up`} disabled={index === 0} onClick={() => handleMoveStep(index, -1)} className="rounded-lg p-1.5 text-[#5c6b84] hover:bg-[#f3f6fb] disabled:opacity-30">
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button type="button" aria-label={`Move ${service.name} down`} disabled={index === services.length - 1} onClick={() => handleMoveStep(index, 1)} className="rounded-lg p-1.5 text-[#5c6b84] hover:bg-[#f3f6fb] disabled:opacity-30">
                            <ArrowDown className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label={`${service.isPublished ? 'Hide' : 'Show'} ${service.name}`} onClick={() => setConfirmPublish(service)} className="rounded-lg p-1.5 text-[#5c6b84] hover:bg-[#f3f6fb]">
                        {service.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button type="button" aria-label={`Edit ${service.name}`} onClick={() => { setEditing(formFromService(service)); setErrors({}); }} className="rounded-lg p-1.5 text-[#123f86] hover:bg-[#e8f0ff]">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button type="button" aria-label={`Delete ${service.name}`} onClick={() => setConfirmDelete(service)} className="rounded-lg p-1.5 text-[#be123c] hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editing && (
        <Modal
          wide
          title={editing.id ? `Edit ${editing.name || 'service'}` : 'Add a service'}
          description="This creates a page with the same layout as your other services. You only fill in the words and photo."
          onClose={() => setEditing(null)}
          footer={<FormFooter formId="service-form" onCancel={() => setEditing(null)} saving={saving} saveLabel={editing.id ? 'Save service' : 'Add service'} />}
        >
          <form id="service-form" onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Service name" required error={errors.name}>
                <TextInput value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} placeholder="What customers call this job" />
              </Field>
              <Field label="Trade">
                <select
                  value={editing.category}
                  onChange={(event) => setEditing({ ...editing, category: event.target.value as ServiceCategory })}
                  className="w-full rounded-xl border border-[#d5deec] bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="plumbing">Plumbing</option>
                  <option value="heating">Heating</option>
                  <option value="cooling">Cooling</option>
                  <option value="electrical">Electrical</option>
                </select>
              </Field>
            </div>
            <Field label="Short description" required error={errors.shortDescription} hint="Shown on the card and in menus.">
              <TextInput value={editing.shortDescription} onChange={(event) => setEditing({ ...editing, shortDescription: event.target.value })} />
            </Field>
            <Field label="Page introduction" hint="The sentence under the heading on the service page.">
              <TextArea rows={2} value={editing.heroSubtitle} onChange={(event) => setEditing({ ...editing, heroSubtitle: event.target.value })} />
            </Field>
            <ImageUpload label="Photo" value={editing.imageUrl} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Highlights" hint="One per line. These become the check marks.">
                <TextArea rows={4} value={editing.highlightsText} onChange={(event) => setEditing({ ...editing, highlightsText: event.target.value })} />
              </Field>
              <Field label="Full description" hint="Leave a blank line between paragraphs.">
                <TextArea rows={4} value={editing.bodyText} onChange={(event) => setEditing({ ...editing, bodyText: event.target.value })} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button label">
                <TextInput value={editing.ctaLabel} onChange={(event) => setEditing({ ...editing, ctaLabel: event.target.value })} />
              </Field>
              <Field label="Button link">
                <TextInput value={editing.ctaHref} onChange={(event) => setEditing({ ...editing, ctaHref: event.target.value })} />
              </Field>
            </div>
            <Field label="Web address" error={errors.slug} hint={editing.id ? 'Kept the same so existing links still work.' : 'Optional. Leave blank and one will be created from the name.'}>
              <TextInput disabled={Boolean(editing.id)} value={editing.slug} onChange={(event) => setEditing({ ...editing, slug: event.target.value })} placeholder="/drain-cleaning" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Toggle checked={editing.isPublished} onChange={(isPublished) => setEditing({ ...editing, isPublished })} label="Show on the website" hint="Hidden services stay in this list." />
              <Toggle checked={editing.isFeatured} onChange={(isFeatured) => setEditing({ ...editing, isFeatured })} label="Feature on the homepage" hint="One featured service per trade is ideal." />
            </div>
            <details className="rounded-2xl border border-[#e6edf7] bg-[#f8fafc] px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-[#172033]">Search engines</summary>
              <div className="mt-3 space-y-3">
                <Field label="Search title">
                  <TextInput value={editing.metaTitle} onChange={(event) => setEditing({ ...editing, metaTitle: event.target.value })} />
                </Field>
                <Field label="Search description">
                  <TextArea rows={2} value={editing.metaDescription} onChange={(event) => setEditing({ ...editing, metaDescription: event.target.value })} />
                </Field>
              </div>
            </details>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this service?"
          body={
            <>
              <strong>{confirmDelete.name}</strong> and its page ({confirmDelete.slug}) will be removed. If people already have the link, hiding it is safer than deleting it.
            </>
          }
          confirmLabel="Delete service"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleDelete}
        />
      )}

      {confirmPublish && (
        <ConfirmDialog
          title={confirmPublish.isPublished ? 'Hide this service?' : 'Show this service?'}
          body={
            confirmPublish.isPublished
              ? `${confirmPublish.name} will come off the public site and the menu until you show it again.`
              : `${confirmPublish.name} will go back on the public site and the menu.`
          }
          confirmLabel={confirmPublish.isPublished ? 'Hide service' : 'Show service'}
          tone="primary"
          onCancel={() => setConfirmPublish(null)}
          onConfirm={handleTogglePublish}
        />
      )}
    </div>
  );
}
