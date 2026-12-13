import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, GripVertical, HelpCircle, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import type { BlogPost, FaqItem, PromotionItem } from '../shared/types';
import { IMAGE_ASSETS } from '../shared/routesCatalog';
import { hasPermission } from '../shared/validators';
import { api } from '../lib/api';
import { useAdminUser } from './session';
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
  SecondaryButton,
  TextArea,
  TextInput,
  Toggle,
  inputClass,
  pushToast,
} from './ui/kit';
import { reorderById, useDragReorder } from './ui/reorder';

interface RefreshProps {
  onContentChanged: () => void;
}

const TARGETS: Array<{ value: FaqItem['targetPage']; label: string }> = [
  { value: 'home', label: 'Homepage' },
  { value: 'all', label: 'Homepage and service pages' },
  { value: 'plumbing', label: 'Plumbing pages' },
  { value: 'heating', label: 'Heating pages' },
  { value: 'cooling', label: 'Cooling pages' },
  { value: 'electrical', label: 'Electrical pages' },
];

function targetLabel(value: FaqItem['targetPage']) {
  return TARGETS.find((item) => item.value === value)?.label ?? value;
}

interface BlogForm {
  id?: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  bodyText: string;
  featuredImage: string;
  imageAlt: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  isPublished: boolean;
}

const EMPTY_POST: BlogForm = {
  title: '',
  slug: '',
  category: 'Plumbing',
  excerpt: '',
  bodyText: '',
  featuredImage: IMAGE_ASSETS.plumbing,
  imageAlt: '',
  seoTitle: '',
  seoDescription: '',
  publishedAt: new Date().toISOString().slice(0, 10),
  isPublished: true,
};

export function AdminBlogPage({ onContentChanged }: RefreshProps) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<BlogForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await api.getBlogPosts();
      setPosts(res.posts);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load articles.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openPost(post?: BlogPost) {
    setErrors({});
    if (!post) {
      setEditing({ ...EMPTY_POST, publishedAt: new Date().toISOString().slice(0, 10) });
      return;
    }
    setEditing({
      id: post.id,
      title: post.title,
      slug: post.slug,
      category: post.category,
      excerpt: post.excerpt,
      bodyText: post.body.join('\n\n'),
      featuredImage: post.featuredImage,
      imageAlt: post.imageAlt,
      seoTitle: post.seoTitle,
      seoDescription: post.seoDescription,
      publishedAt: post.publishedAt,
      isPublished: post.isPublished,
    });
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const next: Record<string, string> = {};
    if (!editing.title.trim()) next.title = 'Add a title homeowners will understand.';
    if (!editing.excerpt.trim()) next.excerpt = 'Add a short summary. It shows on the blog card.';
    if (!editing.bodyText.trim()) next.bodyText = 'Write the article, even if it is just a paragraph.';
    setErrors(next);
    if (Object.keys(next).length) {
      pushToast('Please fill in the highlighted fields.', 'err');
      return;
    }
    setSaving(true);
    const payload = {
      title: editing.title,
      slug: editing.slug,
      category: editing.category,
      excerpt: editing.excerpt,
      body: editing.bodyText.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean),
      featuredImage: editing.featuredImage,
      imageAlt: editing.imageAlt,
      seoTitle: editing.seoTitle,
      seoDescription: editing.seoDescription,
      publishedAt: editing.publishedAt,
      isPublished: editing.isPublished,
    };
    try {
      if (editing.id) await api.updateBlogPost(editing.id, payload);
      else await api.createBlogPost(payload);
      pushToast(editing.id ? 'Article updated.' : 'Article added to the blog.');
      setEditing(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save this article.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await api.deleteBlogPost(confirmDelete.id);
      pushToast('Article removed.');
      setConfirmDelete(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete this article.', 'err');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Blog posts"
        description="Helpful articles for homeowners. Each one keeps its own web address."
        actions={
          <PrimaryButton onClick={() => openPost()}>
            <Plus className="h-4 w-4" />
            New article
          </PrimaryButton>
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-72 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <EmptyState icon={<BookOpen className="h-6 w-6" />} title="No articles yet" body="Write a short guide — frozen pipes, filters, or when to call — and it will appear on the blog." action={<PrimaryButton onClick={() => openPost()}><Plus className="h-4 w-4" />New article</PrimaryButton>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {posts.map((post) => (
            <article key={post.id} className="flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ring-1 ring-[#e6edf7]">
              <div className="h-40 bg-[#e8f0ff]">
                {post.featuredImage ? <img src={post.featuredImage} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <Pill tone="blue">{post.category || 'Article'}</Pill>
                  <Pill tone={post.isPublished ? 'green' : 'slate'}>{post.isPublished ? 'Live' : 'Draft'}</Pill>
                </div>
                <h2 className="mt-3 text-base font-semibold leading-snug text-[#172033]">{post.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-[#5c6b84]">{post.excerpt}</p>
                <p className="mt-2 text-xs text-[#8b97ad]">{post.publishedAt}</p>
                <div className="mt-4 flex justify-end gap-1 border-t border-[#eef2f8] pt-3">
                  <button type="button" aria-label={`Edit ${post.title}`} onClick={() => openPost(post)} className="rounded-lg p-1.5 text-[#123f86] hover:bg-[#e8f0ff]">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label={`Delete ${post.title}`} onClick={() => setConfirmDelete(post)} className="rounded-lg p-1.5 text-[#be123c] hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          wide
          title={editing.id ? 'Edit article' : 'New article'}
          description="A clear title and a short summary are enough to get started."
          onClose={() => setEditing(null)}
          footer={<FormFooter formId="blog-form" onCancel={() => setEditing(null)} saving={saving} saveLabel="Save article" />}
        >
          <form id="blog-form" onSubmit={handleSave} className="space-y-4">
            <Field label="Title" required error={errors.title}>
              <TextInput value={editing.title} onChange={(event) => setEditing({ ...editing, title: event.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Topic">
                <TextInput value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value })} placeholder="Plumbing" />
              </Field>
              <Field label="Date">
                <TextInput type="date" value={editing.publishedAt} onChange={(event) => setEditing({ ...editing, publishedAt: event.target.value })} />
              </Field>
            </div>
            <Field label="Short summary" required error={errors.excerpt}>
              <TextArea rows={2} value={editing.excerpt} onChange={(event) => setEditing({ ...editing, excerpt: event.target.value })} />
            </Field>
            <Field label="Article" required error={errors.bodyText} hint="Leave a blank line between paragraphs.">
              <TextArea rows={7} value={editing.bodyText} onChange={(event) => setEditing({ ...editing, bodyText: event.target.value })} />
            </Field>
            <ImageUpload label="Photo" value={editing.featuredImage} />
            <Field label="Photo description" hint="A few words for someone who cannot see the photo.">
              <TextInput value={editing.imageAlt} onChange={(event) => setEditing({ ...editing, imageAlt: event.target.value })} />
            </Field>
            <Field label="Web address" hint={editing.id ? 'Kept the same so existing links still work.' : 'Optional. Leave blank to create one from the title.'}>
              <TextInput disabled={Boolean(editing.id)} value={editing.slug} onChange={(event) => setEditing({ ...editing, slug: event.target.value })} placeholder="/post/your-article" />
            </Field>
            <Toggle checked={editing.isPublished} onChange={(isPublished) => setEditing({ ...editing, isPublished })} label="Show on the blog" />
            <details className="rounded-2xl border border-[#e6edf7] bg-[#f8fafc] px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-[#172033]">Search engines</summary>
              <div className="mt-3 space-y-3">
                <Field label="Search title">
                  <TextInput value={editing.seoTitle} onChange={(event) => setEditing({ ...editing, seoTitle: event.target.value })} />
                </Field>
                <Field label="Search description">
                  <TextInput value={editing.seoDescription} onChange={(event) => setEditing({ ...editing, seoDescription: event.target.value })} />
                </Field>
              </div>
            </details>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this article?"
          body={<>“{confirmDelete.title}” will be removed from the blog and its link will stop working.</>}
          confirmLabel="Delete article"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

interface FaqForm {
  id?: string;
  question: string;
  answer: string;
  targetPage: FaqItem['targetPage'];
  sortOrder: number;
  isPublished: boolean;
}

export function AdminFaqsPage({ onContentChanged }: RefreshProps) {
  const [params, setParams] = useSearchParams();
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FaqForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<FaqItem | null>(null);
  const [saving, setSaving] = useState(false);
  const drag = useDragReorder();

  async function load() {
    try {
      const res = await api.getFaqs();
      setFaqs(res.faqs);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load questions.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (params.get('new') === '1') {
      setEditing({ question: '', answer: '', targetPage: 'home', sortOrder: faqs.length + 1, isPublished: true });
      const next = new URLSearchParams(params);
      next.delete('new');
      setParams(next, { replace: true });
    }
  }, [params, setParams, faqs.length]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const next: Record<string, string> = {};
    if (!editing.question.trim()) next.question = 'Write the question the way a customer would ask it.';
    if (!editing.answer.trim()) next.answer = 'Write a plain answer. Two or three sentences is plenty.';
    setErrors(next);
    if (Object.keys(next).length) {
      pushToast('Please fill in the highlighted fields.', 'err');
      return;
    }
    setSaving(true);
    try {
      if (editing.id) await api.updateFaq(editing.id, editing);
      else await api.createFaq(editing);
      pushToast(editing.id ? 'Question updated.' : 'Question added.');
      setEditing(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save this question.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function persistOrder(next: FaqItem[]) {
    setFaqs(next);
    try {
      const res = await api.reorderFaqs(next.map((faq) => faq.id));
      setFaqs(res.faqs);
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The new order could not be saved.', 'err');
      await load();
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await api.deleteFaq(confirmDelete.id);
      pushToast('Question removed.');
      setConfirmDelete(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete this question.', 'err');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Questions homeowners ask"
        description="Short answers for the homepage and service pages. Drag a card to change the order."
        actions={
          <PrimaryButton
            onClick={() => {
              setErrors({});
              setEditing({ question: '', answer: '', targetPage: 'home', sortOrder: faqs.length + 1, isPublished: true });
            }}
          >
            <Plus className="h-4 w-4" />
            Add a question
          </PrimaryButton>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-28 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
          ))}
        </div>
      ) : faqs.length === 0 ? (
        <EmptyState icon={<HelpCircle className="h-6 w-6" />} title="No questions yet" body="Add the questions people ask on the phone. They will show as a tidy list on the site." />
      ) : (
        <div className="space-y-3">
          {faqs.map((faq, index) => (
            <article
              key={faq.id}
              onDragOver={(event) => drag.over(event, faq.id)}
              onDrop={(event) => drag.drop(event, faq.id, (from, to) => {
                const next = reorderById(faqs, from, to, (item) => item.id);
                if (next) persistOrder(next);
              })}
              className={`flex gap-3 rounded-3xl bg-white p-4 shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ring-1 ring-[#e6edf7] sm:p-5 ${
                drag.overId === faq.id ? 'ring-2 ring-[#f6c945]' : ''
              }`}
            >
              <div className="flex flex-col items-center gap-1">
                <div
                  draggable
                  onDragStart={(event) => drag.start(event, faq.id)}
                  onDragEnd={drag.end}
                  className="cursor-grab rounded-lg p-1 text-[#8b97ad] hover:bg-[#f3f6fb] active:cursor-grabbing"
                  aria-label={`Drag to reorder ${faq.question}`}
                >
                  <GripVertical className="h-4 w-4" />
                </div>
                <button type="button" aria-label="Move question up" disabled={index === 0} onClick={() => {
                  if (index === 0) return;
                  const next = [...faqs];
                  const [moved] = next.splice(index, 1);
                  next.splice(index - 1, 0, moved);
                  persistOrder(next);
                }} className="rounded-lg p-1 text-[#5c6b84] hover:bg-[#f3f6fb] disabled:opacity-30">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Move question down" disabled={index === faqs.length - 1} onClick={() => {
                  if (index === faqs.length - 1) return;
                  const next = [...faqs];
                  const [moved] = next.splice(index, 1);
                  next.splice(index + 1, 0, moved);
                  persistOrder(next);
                }} className="rounded-lg p-1 text-[#5c6b84] hover:bg-[#f3f6fb] disabled:opacity-30">
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fff6d4] text-[#123f86]">
                <HelpCircle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-[#172033]">{faq.question}</h2>
                  <Pill tone={faq.isPublished ? 'green' : 'slate'}>{faq.isPublished ? 'Showing' : 'Hidden'}</Pill>
                </div>
                <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#5c6b84]">{faq.answer}</p>
                <p className="mt-2 text-xs font-medium text-[#123f86]">{targetLabel(faq.targetPage)}</p>
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <button type="button" aria-label={`Edit ${faq.question}`} onClick={() => { setErrors({}); setEditing(faq); }} className="rounded-lg p-1.5 text-[#123f86] hover:bg-[#e8f0ff]">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" aria-label={`Delete ${faq.question}`} onClick={() => setConfirmDelete(faq)} className="rounded-lg p-1.5 text-[#be123c] hover:bg-rose-50">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          title={editing.id ? 'Edit question' : 'Add a question'}
          description="Write it the way you would answer the phone."
          onClose={() => setEditing(null)}
          footer={<FormFooter formId="faq-form" onCancel={() => setEditing(null)} saving={saving} saveLabel="Save question" />}
        >
          <form id="faq-form" onSubmit={handleSave} className="space-y-4">
            <Field label="Question" required error={errors.question}>
              <TextInput value={editing.question} onChange={(event) => setEditing({ ...editing, question: event.target.value })} />
            </Field>
            <Field label="Answer" required error={errors.answer}>
              <TextArea rows={5} value={editing.answer} onChange={(event) => setEditing({ ...editing, answer: event.target.value })} />
            </Field>
            <Field label="Where it shows">
              <select className={inputClass} value={editing.targetPage} onChange={(event) => setEditing({ ...editing, targetPage: event.target.value as FaqItem['targetPage'] })}>
                {TARGETS.map((target) => (
                  <option key={target.value} value={target.value}>{target.label}</option>
                ))}
              </select>
            </Field>
            <Toggle checked={editing.isPublished} onChange={(isPublished) => setEditing({ ...editing, isPublished })} label="Show this answer on the website" />
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this question?"
          body={<>“{confirmDelete.question}” will be removed from the website.</>}
          confirmLabel="Delete question"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export function AdminPromotionsPage({ onContentChanged }: RefreshProps) {
  const [promotions, setPromotions] = useState<PromotionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<PromotionItem> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<PromotionItem | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    try {
      const res = await api.getPromotions();
      setPromotions(res.promotions);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to load offers.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const next: Record<string, string> = {};
    if (!editing.title?.trim()) next.title = 'Name the offer, such as a seasonal tune-up.';
    if (!editing.summary?.trim()) next.summary = 'Add one sentence customers will read.';
    setErrors(next);
    if (Object.keys(next).length) {
      pushToast('Please fill in the highlighted fields.', 'err');
      return;
    }
    setSaving(true);
    try {
      if (editing.id) await api.updatePromotion(editing.id, editing);
      else await api.createPromotion(editing);
      pushToast(editing.id ? 'Offer updated.' : 'Offer created. Turn it on when you want it on the site.');
      setEditing(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to save this offer.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(promo: PromotionItem) {
    try {
      await api.updatePromotion(promo.id, { isActive: !promo.isActive });
      await load();
      onContentChanged();
      pushToast(promo.isActive ? `${promo.title} is hidden.` : `${promo.title} is now showing on the website.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to update this offer.', 'err');
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    try {
      await api.deletePromotion(confirmDelete.id);
      pushToast('Offer removed.');
      setConfirmDelete(null);
      await load();
      onContentChanged();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to delete this offer.', 'err');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Special offers"
        description="One offer can show as a banner. When none is turned on, the banner stays hidden."
        actions={
          <PrimaryButton
            onClick={() => {
              setErrors({});
              setEditing({ title: '', summary: '', ctaLabel: 'Book a Service', ctaHref: '/contact-us#enquiry-form', imageUrl: '', isActive: false });
            }}
          >
            <Plus className="h-4 w-4" />
            New offer
          </PrimaryButton>
        }
      />

      {loading ? (
        <div className="h-36 animate-pulse rounded-3xl bg-white ring-1 ring-[#e6edf7]" />
      ) : promotions.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-6 w-6" />} title="No offers yet" body="Create a seasonal tune-up or a limited-time note, then turn it on when you want customers to see it." />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {promotions.map((promo) => (
            <article key={promo.id} className="overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ring-1 ring-[#e6edf7]">
              {promo.imageUrl ? <img src={promo.imageUrl} alt="" className="h-36 w-full object-cover" /> : <div className="h-2 bg-gradient-to-r from-[#123f86] to-[#f6c945]" />}
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-[#172033]">{promo.title}</h2>
                  <Pill tone={promo.isActive ? 'yellow' : 'slate'}>{promo.isActive ? 'Showing' : 'Off'}</Pill>
                </div>
                <p className="text-sm leading-relaxed text-[#5c6b84]">{promo.summary}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <SecondaryButton onClick={() => handleToggle(promo)}>{promo.isActive ? 'Hide banner' : 'Show on website'}</SecondaryButton>
                  <SecondaryButton onClick={() => { setErrors({}); setEditing(promo); }}>Edit</SecondaryButton>
                  <button type="button" onClick={() => setConfirmDelete(promo)} className="rounded-xl px-3 py-2 text-sm font-semibold text-[#be123c] hover:bg-rose-50">
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          title={editing.id ? 'Edit offer' : 'New offer'}
          description="Keep it short. The banner only has room for a headline and one sentence."
          onClose={() => setEditing(null)}
          footer={<FormFooter formId="promo-form" onCancel={() => setEditing(null)} saving={saving} saveLabel="Save offer" />}
        >
          <form id="promo-form" onSubmit={handleSave} className="space-y-4">
            <Field label="Offer name" required error={errors.title}>
              <TextInput value={editing.title || ''} onChange={(event) => setEditing({ ...editing, title: event.target.value })} />
            </Field>
            <Field label="What customers should know" required error={errors.summary}>
              <TextInput value={editing.summary || ''} onChange={(event) => setEditing({ ...editing, summary: event.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Button label">
                <TextInput value={editing.ctaLabel || ''} onChange={(event) => setEditing({ ...editing, ctaLabel: event.target.value })} />
              </Field>
              <Field label="Button link">
                <TextInput value={editing.ctaHref || ''} onChange={(event) => setEditing({ ...editing, ctaHref: event.target.value })} />
              </Field>
            </div>
            <ImageUpload label="Photo" value={editing.imageUrl || ''} />
            <Toggle checked={Boolean(editing.isActive)} onChange={(isActive) => setEditing({ ...editing, isActive })} label="Show this banner on the website" hint="Turning one on hides the idea that no offer is running. Only one should be active." />
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this offer?"
          body={<>“{confirmDelete.title}” will be removed. If it is showing, the banner will disappear.</>}
          confirmLabel="Delete offer"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

export function AdminStoriesPage({
  tab,
  onContentChanged,
}: {
  tab: 'posts' | 'questions';
  onContentChanged: () => void;
}) {
  const navigate = useNavigate();
  const user = useAdminUser();
  const canPosts = hasPermission(user, 'blog');
  const canQuestions = hasPermission(user, 'faqs');
  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {canPosts && (
          <button
            type="button"
            onClick={() => navigate('/admin/blog')}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${tab === 'posts' ? 'bg-[#123f86] text-white' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec]'}`}
          >
            Articles
          </button>
        )}
        {canQuestions && (
          <button
            type="button"
            onClick={() => navigate('/admin/faqs')}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${tab === 'questions' ? 'bg-[#123f86] text-white' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec]'}`}
          >
            Questions
          </button>
        )}
      </div>
      {tab === 'posts' ? <AdminBlogPage onContentChanged={onContentChanged} /> : <AdminFaqsPage onContentChanged={onContentChanged} />}
    </div>
  );
}
