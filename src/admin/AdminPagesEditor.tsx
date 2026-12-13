import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowUp,
  ArrowDown,
  ExternalLink,
  GripVertical,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Quote,
  Sparkles,
  Star,
  Trash2,
  Type,
  Video,
} from 'lucide-react';
import type { ContentPage, SiteSettings } from '../shared/types';
import { api } from '../lib/api';
import { AdminPromotionsPage } from './AdminBlogFaqsPromos';
import { ImageUpload } from './ui/ImageUpload';
import {
  ConfirmDialog,
  EmptyState,
  Field,
  LoadingBlock,
  PageHeader,
  Pill,
  SaveBar,
  SecondaryButton,
  TextArea,
  TextInput,
  Toggle,
  pushToast,
} from './ui/kit';
import { reorderById, useDragReorder } from './ui/reorder';

interface EditableSection {
  key: string;
  heading: string;
  paragraphsText: string;
  bulletsText: string;
}

function sectionsFrom(page: ContentPage): EditableSection[] {
  return page.bodySections.map((section, index) => ({
    key: `${page.id}-section-${index}`,
    heading: section.heading,
    paragraphsText: section.paragraphs.join('\n\n'),
    bulletsText: (section.bullets ?? []).join('\n'),
  }));
}

function mergeFirstSection(
  original: ContentPage['bodySections'],
  edited: EditableSection[],
): ContentPage['bodySections'] {
  if (!original[0] || !edited[0]) return original;
  const paragraphs = edited[0].paragraphsText
    .split(/\n{2,}/)
    .map((line) => line.trim())
    .filter(Boolean);
  return [
    {
      ...original[0],
      heading: edited[0].heading.trim() || original[0].heading,
      paragraphs: paragraphs.length ? paragraphs : original[0].paragraphs,
    },
    ...original.slice(1),
  ];
}

function sectionsToPayload(sections: EditableSection[]) {
  return sections
    .map((section) => {
      const bullets = section.bulletsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      return {
        heading: section.heading.trim(),
        paragraphs: section.paragraphsText
          .split(/\n{2,}/)
          .map((line) => line.trim())
          .filter(Boolean),
        ...(bullets.length ? { bullets } : {}),
      };
    })
    .filter((section) => section.heading || section.paragraphs.length || section.bullets?.length);
}

function phoneHrefFrom(display: string, current: string) {
  const digits = display.replace(/\D/g, '');
  return digits.length >= 10 ? `tel:${digits}` : current;
}

function youtubeIdFrom(value: string) {
  const trimmed = value.trim();
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  return match?.[1] || trimmed;
}

function EditorCard({
  id,
  kicker,
  title,
  description,
  icon,
  children,
  toolbar,
}: {
  id?: string;
  kicker: string;
  title: string;
  description?: string;
  icon: ReactNode;
  children: ReactNode;
  toolbar?: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.65)] ring-1 ring-[#e6edf7]">
      <div className="flex items-start gap-3 border-b border-[#eef2f8] px-4 py-4 sm:px-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f0ff] text-[#123f86]">{icon}</div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a37b08]">{kicker}</p>
          <h2 className="text-base font-semibold text-[#172033]">{title}</h2>
          {description ? <p className="mt-0.5 text-sm leading-relaxed text-[#5c6b84]">{description}</p> : null}
        </div>
        {toolbar}
      </div>
      <div className="space-y-4 px-4 py-5 sm:px-5">{children}</div>
    </section>
  );
}

function ImageField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <ImageUpload label={label} value={value} hint={hint} />;
}

const PAGE_TABS: Array<{ label: string; slug?: string; offer?: boolean; areas?: boolean }> = [
  { label: 'Homepage', slug: '/' },
  { label: 'About', slug: '/about-us' },
  { label: 'Contact', slug: '/contact-us' },
  { label: 'Careers', slug: '/careers' },
  { label: 'Blog', slug: '/blog' },
  { label: 'Products', slug: '/recommended-products' },
  { label: 'Service areas', slug: '/service-areas', areas: true },
  { label: 'Offer', offer: true },
];

export function AdminPagesEditor({ onContentChanged }: { onContentChanged: () => void }) {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [pages, setPages] = useState<ContentPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getContent()
      .then((res) => {
        setSettings(res.settings);
        setPages(res.pages);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load pages.'))
      .finally(() => setLoading(false));
  }, []);

  const page = pages.find((item) => item.id === pageId) ?? null;
  const towns = pages.filter((item) => item.pageType === 'location');
  const areasPage = pages.find((item) => item.slug === '/service-areas');
  const onAreas = page?.slug === '/service-areas' || page?.pageType === 'location';

  useEffect(() => {
    if (loading || pageId || pages.length === 0) return;
    const home = pages.find((item) => item.slug === '/' || item.pageType === 'home') ?? pages[0];
    navigate(`/admin/pages/${home.id}`, { replace: true });
  }, [loading, pageId, pages, navigate]);

  if (loading) return <LoadingBlock label="Loading page editor" />;
  if (error || !settings) {
    return <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">{error || 'Pages could not be loaded.'}</div>;
  }

  function openTab(tab: (typeof PAGE_TABS)[number]) {
    if (tab.offer) {
      navigate('/admin/pages/offer');
      return;
    }
    const match = pages.find((item) => item.slug === tab.slug);
    if (match) navigate(`/admin/pages/${match.id}`);
  }

  const tabs = (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {PAGE_TABS.map((tab) => {
        const active = tab.offer ? pageId === 'offer' : tab.areas ? onAreas : page?.slug === tab.slug;
        return (
          <button
            key={tab.label}
            type="button"
            onClick={() => openTab(tab)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
              active ? 'bg-[#123f86] text-white' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec] hover:bg-[#f6f8fc]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  if (pageId === 'offer') {
    return (
      <div className="space-y-5">
        {tabs}
        <AdminPromotionsPage onContentChanged={onContentChanged} />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="space-y-5">
        {tabs}
        <EmptyState icon={<Type className="h-6 w-6" />} title="Choose a page" body="Use the tabs above. Homepage opens first." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {tabs}
      {onAreas && (
        <div className="flex gap-2 overflow-x-auto">
          {areasPage && (
            <button
              type="button"
              onClick={() => navigate(`/admin/pages/${areasPage.id}`)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                page.slug === '/service-areas' ? 'bg-[#fff6d4] text-[#8a6200] ring-1 ring-[#f6c945]' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec]'
              }`}
            >
              All areas
            </button>
          )}
          {towns.map((town) => {
            const name = town.title.match(/\bin\s+([^,]+)/i)?.[1] || town.title;
            return (
              <button
                key={town.id}
                type="button"
                onClick={() => navigate(`/admin/pages/${town.id}`)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  town.id === page.id ? 'bg-[#fff6d4] text-[#8a6200] ring-1 ring-[#f6c945]' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec]'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
      <PageForm
        key={page.id}
        page={page}
        initialSettings={settings}
        onContentChanged={onContentChanged}
        onSaved={(nextSettings, nextPage) => {
          setSettings(nextSettings);
          setPages((current) => current.map((item) => (item.id === nextPage.id ? nextPage : item)));
        }}
      />
    </div>
  );
}

function PageForm({
  page: initialPage,
  initialSettings,
  onContentChanged,
  onSaved,
}: {
  page: ContentPage;
  initialSettings: SiteSettings;
  onContentChanged: () => void;
  onSaved: (settings: SiteSettings, page: ContentPage) => void;
}) {
  const [page, setPage] = useState(initialPage);
  const [settings, setSettings] = useState(initialSettings);
  const [sections, setSections] = useState<EditableSection[]>(() => sectionsFrom(initialPage));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removeKey, setRemoveKey] = useState<string | null>(null);
  const drag = useDragReorder();

  const isHome = page.slug === '/' || page.pageType === 'home';
  const isContact = page.pageType === 'contact';
  const isAbout = page.pageType === 'about';
  const isAreas = page.slug === '/service-areas';
  const isBlog = page.pageType === 'blog_index';

  useEffect(() => {
    if (!dirty) return;
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  function touchSettings(patch: Partial<SiteSettings>) {
    setSettings((current) => ({ ...current, ...patch }));
    setDirty(true);
  }

  function touchPage(patch: Partial<ContentPage>) {
    setPage((current) => ({ ...current, ...patch }));
    setDirty(true);
  }

  function updateSection(key: string, patch: Partial<EditableSection>) {
    setSections((current) => current.map((section) => (section.key === key ? { ...section, ...patch } : section)));
    setDirty(true);
  }

  function validate() {
    const next: Record<string, string> = {};
    if (isHome) {
      if (!settings.heroHeadline.trim()) next.heroHeadline = 'Add the main headline visitors see first.';
      if (!settings.heroSupportingText.trim()) next.heroSupportingText = 'Add a sentence that explains what you do.';
    } else if (!page.h1.trim()) {
      next.h1 = 'Add the large heading at the top of this page.';
    }
    if ((isHome || isContact) && settings.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) {
      next.email = 'That email address does not look complete.';
    }
    if ((isHome || isContact) && !settings.phoneDisplay.trim()) next.phoneDisplay = 'Add the phone number customers should call.';
    return next;
  }

  async function save() {
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      pushToast('A few fields still need attention.', 'err');
      return;
    }
    setSaving(true);
    try {
      let savedSettings = settings;
      if (isHome || isContact || isAbout || isAreas) {
        const nextSettings = {
          ...settings,
          phoneHref: phoneHrefFrom(settings.phoneDisplay, settings.phoneHref),
          introYoutubeId: youtubeIdFrom(settings.introYoutubeId),
        };
        const res = await api.updateSettings(nextSettings);
        savedSettings = res.settings;
        setSettings(res.settings);
      }
      const pagePayload: ContentPage = {
        ...page,
        bodySections: mergeFirstSection(page.bodySections, sections),
      };
      const pageRes = await api.updatePage(page.id, pagePayload);
      setPage(pageRes.page);
      setSections(sectionsFrom(pageRes.page));
      setDirty(false);
      setErrors({});
      onSaved(savedSettings, pageRes.page);
      onContentChanged();
      pushToast(`${pageRes.page.title} is updated on the website.`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The page could not be saved.', 'err');
    } finally {
      setSaving(false);
    }
  }

  function moveSection(fromId: string, toId: string) {
    setSections((current) => reorderById(current, fromId, toId, (section) => section.key) ?? current);
    setDirty(true);
  }

  function moveSectionBy(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setDirty(true);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={page.title}
        description={
          isHome
            ? 'These are the pieces of the homepage. Change the words, then save. The layout stays the same.'
            : 'Edit the heading and each section on this page. Drag a section to change the order.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!dirty && <Pill tone="green">Saved</Pill>}
            <a
              href={page.slug}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#d5deec] bg-white px-3 py-2 text-sm font-semibold text-[#172033] shadow-sm hover:bg-[#f8fafc]"
            >
              Open live page
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        }
      />

      {isHome ? (
        <HomeFields settings={settings} errors={errors} onChange={touchSettings} />
      ) : (
        <>
          <EditorCard kicker="Page" title="What visitors read" description="The heading, a short introduction, and the photo. The rest of the layout stays put." icon={<Sparkles className="h-5 w-5" />}>
            <Field label="Headline" required error={errors.h1}>
              <TextInput value={page.h1} onChange={(event) => touchPage({ h1: event.target.value })} />
            </Field>
            <Field label="Short introduction">
              <TextArea rows={3} value={page.heroSubtitle} onChange={(event) => touchPage({ heroSubtitle: event.target.value })} />
            </Field>
            <ImageField label="Photo" value={page.featuredImage} hint="The picture at the top of this page." />
          </EditorCard>
          {isContact && <ContactFields settings={settings} errors={errors} onChange={touchSettings} />}
          {isAbout && <AboutFields settings={settings} onChange={touchSettings} />}
          {isAreas && (
            <EditorCard kicker="Homepage banner" title="Where you work" description="This line and photo also appear on the homepage." icon={<MapPin className="h-5 w-5" />}>
              <Field label="Headline">
                <TextInput value={settings.serviceAreasHeadline} onChange={(event) => touchSettings({ serviceAreasHeadline: event.target.value })} />
              </Field>
              <Field label="Towns, in one line">
                <TextInput value={settings.serviceAreasSubheadline} onChange={(event) => touchSettings({ serviceAreasSubheadline: event.target.value })} />
              </Field>
              <ImageField label="Banner photo" value={settings.serviceAreasImageUrl} />
            </EditorCard>
          )}
          {isBlog && (
            <EditorCard kicker="Articles" title="Stories on this page" description="Change the introduction here. Write each article under Blog & FAQs." icon={<Type className="h-5 w-5" />}>
              <Link to="/admin/blog" className="text-sm font-semibold text-[#123f86] hover:underline">Go to articles</Link>
            </EditorCard>
          )}
          {sections[0] && (
            <EditorCard kicker="Page text" title={sections[0].heading.trim() || 'More on this page'} description="The main paragraph under the introduction." icon={<Type className="h-5 w-5" />}>
              <Field label="Section heading">
                <TextInput value={sections[0].heading} onChange={(event) => updateSection(sections[0].key, { heading: event.target.value })} />
              </Field>
              <Field label="Short text" hint="Leave a blank line between paragraphs.">
                <TextArea rows={5} value={sections[0].paragraphsText} onChange={(event) => updateSection(sections[0].key, { paragraphsText: event.target.value })} />
              </Field>
            </EditorCard>
          )}
        </>
      )}

      {dirty && <SaveBar dirty={dirty} saving={saving} onSave={save} />}

      {removeKey && (
        <ConfirmDialog
          title="Remove this section?"
          body="The section will disappear from the page after you save. You can add a new one later."
          confirmLabel="Remove section"
          onCancel={() => setRemoveKey(null)}
          onConfirm={() => {
            setSections((current) => current.filter((section) => section.key !== removeKey));
            setDirty(true);
            setRemoveKey(null);
          }}
        />
      )}
    </div>
  );
}

function HomeFields({
  settings,
  errors,
  onChange,
}: {
  settings: SiteSettings;
  errors: Record<string, string>;
  onChange: (patch: Partial<SiteSettings>) => void;
}) {
  return (
    <div className="space-y-4">
      <EditorCard id="hero" kicker="Hero section" title="The first thing people see" description="The big headline over the team photo on the homepage." icon={<Sparkles className="h-5 w-5" />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Headline" required error={errors.heroHeadline}>
            <TextInput value={settings.heroHeadline} onChange={(event) => onChange({ heroHeadline: event.target.value })} />
          </Field>
          <Field label="Second line" hint="Shown under the headline, in an accent color.">
            <TextInput value={settings.heroHeadlineAccent} onChange={(event) => onChange({ heroHeadlineAccent: event.target.value })} />
          </Field>
        </div>
        <Field label="Supporting sentence" required error={errors.heroSupportingText}>
          <TextArea rows={3} value={settings.heroSupportingText} onChange={(event) => onChange({ heroSupportingText: event.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Call button">
            <TextInput value={settings.heroPrimaryCtaLabel} onChange={(event) => onChange({ heroPrimaryCtaLabel: event.target.value })} />
          </Field>
          <Field label="Second button">
            <TextInput value={settings.heroSecondaryCtaLabel} onChange={(event) => onChange({ heroSecondaryCtaLabel: event.target.value })} />
          </Field>
        </div>
        <ImageField label="Photo" value={settings.heroImageUrl} hint="Shown behind the opening of the homepage." />
      </EditorCard>

      <EditorCard id="about" kicker="Introduction" title="A short hello" description="The heading and sentence under the main photo." icon={<Type className="h-5 w-5" />}>
        <Field label="Heading">
          <TextInput value={settings.introHeading} onChange={(event) => onChange({ introHeading: event.target.value })} />
        </Field>
        <Field label="Short text">
          <TextArea rows={3} value={settings.introBody} onChange={(event) => onChange({ introBody: event.target.value })} />
        </Field>
      </EditorCard>

      <EditorCard id="close" kicker="Call to action" title="Bottom of the homepage" description="The last invitation to call or book." icon={<Megaphone className="h-5 w-5" />}>
        <Field label="Headline">
          <TextInput value={settings.finalCtaHeadline} onChange={(event) => onChange({ finalCtaHeadline: event.target.value })} />
        </Field>
        <Field label="Supporting line">
          <TextInput value={settings.finalCtaSubheadline} onChange={(event) => onChange({ finalCtaSubheadline: event.target.value })} />
        </Field>
      </EditorCard>

      <EditorCard id="contact-strip" kicker="Header & footer" title="Phone, email, and address" description="These show in the header, footer, and contact page." icon={<Phone className="h-5 w-5" />}>
        <BusinessContact settings={settings} errors={errors} onChange={onChange} />
      </EditorCard>
    </div>
  );
}

function BusinessContact({
  settings,
  errors,
  onChange,
}: {
  settings: SiteSettings;
  errors: Record<string, string>;
  onChange: (patch: Partial<SiteSettings>) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone number" required error={errors.phoneDisplay}>
          <TextInput value={settings.phoneDisplay} onChange={(event) => onChange({ phoneDisplay: event.target.value })} />
        </Field>
        <Field label="Email" required error={errors.email}>
          <TextInput type="email" value={settings.email} onChange={(event) => onChange({ email: event.target.value })} />
        </Field>
      </div>
      <Field label="Address">
        <TextInput value={settings.address} onChange={(event) => onChange({ address: event.target.value })} />
      </Field>
      <Field label="Short trust line" hint="Example: Family-owned and operated since 2002">
        <TextInput value={settings.foundedStatement} onChange={(event) => onChange({ foundedStatement: event.target.value })} />
      </Field>
    </div>
  );
}

function ContactFields({
  settings,
  errors,
  onChange,
}: {
  settings: SiteSettings;
  errors: Record<string, string>;
  onChange: (patch: Partial<SiteSettings>) => void;
}) {
  return (
    <EditorCard id="reach" kicker="Contact section" title="How customers reach you" description="The phone, email, and address used across the website." icon={<Phone className="h-5 w-5" />}>
      <BusinessContact settings={settings} errors={errors} onChange={onChange} />
    </EditorCard>
  );
}

function AboutFields({
  settings,
  onChange,
}: {
  settings: SiteSettings;
  onChange: (patch: Partial<SiteSettings>) => void;
}) {
  return (
    <EditorCard id="story-meta" kicker="About" title="A line people remember" description="Shown with your story on this page." icon={<Type className="h-5 w-5" />}>
      <Field label="Short line">
        <TextInput value={settings.foundedStatement} onChange={(event) => onChange({ foundedStatement: event.target.value })} />
      </Field>
    </EditorCard>
  );
}
