import { useEffect, useState, type FormEvent } from 'react';
import { Film, Image as ImageIcon, Pencil } from 'lucide-react';
import type { BlogPost, ContentPage, PromotionItem, ServiceItem, SiteSettings } from '../shared/types';
import { hasPermission } from '../shared/validators';
import { getYoutubeThumbnailCandidates } from '../lib/youtubeEmbed';
import { api } from '../lib/api';
import { useAdminUser } from './session';
import {
  EmptyState,
  Field,
  FormFooter,
  LoadingBlock,
  Modal,
  PageHeader,
  TextInput,
  pushToast,
} from './ui/kit';

type MediaKind = 'settings-image' | 'youtube' | 'service' | 'post' | 'page' | 'offer';

interface MediaCard {
  id: string;
  kind: MediaKind;
  title: string;
  where: string;
  value: string;
  preview: string;
  tab: 'home' | 'services' | 'articles' | 'pages' | 'offers';
  canEdit: boolean;
  entityId?: string;
  field?: 'heroImageUrl' | 'serviceAreasImageUrl' | 'introYoutubeId';
}

function youtubeIdFrom(value: string) {
  const trimmed = value.trim();
  const match = trimmed.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  return match?.[1] || trimmed;
}

export function AdminMediaPage() {
  const user = useAdminUser();
  const [cards, setCards] = useState<MediaCard[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<MediaCard['tab']>('home');
  const [editing, setEditing] = useState<MediaCard | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const canContent = hasPermission(user, 'content');
  const canServices = hasPermission(user, 'services');
  const canBlog = hasPermission(user, 'blog');
  const canPromos = hasPermission(user, 'promotions');

  async function load() {
    try {
      const next: MediaCard[] = [];
      let loadedSettings: SiteSettings | null = null;
      if (canContent) {
        const content = await api.getContent();
        loadedSettings = content.settings;
        setSettings(content.settings);
        next.push(
          {
            id: 'hero',
            kind: 'settings-image',
            title: 'Homepage photo',
            where: 'Shown behind the opening video',
            value: content.settings.heroImageUrl,
            preview: content.settings.heroImageUrl,
            tab: 'home',
            canEdit: true,
            field: 'heroImageUrl',
          },
          {
            id: 'areas',
            kind: 'settings-image',
            title: 'Service areas photo',
            where: 'The banner of towns you serve',
            value: content.settings.serviceAreasImageUrl,
            preview: content.settings.serviceAreasImageUrl,
            tab: 'home',
            canEdit: true,
            field: 'serviceAreasImageUrl',
          },
          {
            id: 'video',
            kind: 'youtube',
            title: 'Welcome video',
            where: content.settings.introVideoTitle || 'Homepage introduction',
            value: content.settings.introYoutubeId,
            preview: getYoutubeThumbnailCandidates(content.settings.introYoutubeId)[2],
            tab: 'home',
            canEdit: true,
            field: 'introYoutubeId',
          },
        );
        for (const page of content.pages) {
          if (!page.featuredImage || page.slug === '/') continue;
          next.push({
            id: page.id,
            kind: 'page',
            title: page.title,
            where: page.slug,
            value: page.featuredImage,
            preview: page.featuredImage,
            tab: 'pages',
            canEdit: true,
            entityId: page.id,
          });
        }
      }
      if (canServices) {
        const res = await api.getServices();
        for (const service of res.services) {
          next.push(serviceCard(service));
        }
      }
      if (canBlog) {
        const res = await api.getBlogPosts();
        for (const post of res.posts) {
          next.push(postCard(post));
        }
      }
      if (canPromos) {
        const res = await api.getPromotions();
        for (const promo of res.promotions) {
          next.push(offerCard(promo));
        }
      }
      if (!loadedSettings && canContent) {
        /* settings already stored */
      }
      setCards(next);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Photos could not be loaded.', 'err');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = cards.filter((card) => card.tab === tab);
  const tabs = (
    [
      { id: 'home', label: 'Homepage' },
      { id: 'services', label: 'Services' },
      { id: 'articles', label: 'Articles' },
      { id: 'pages', label: 'Pages' },
      { id: 'offers', label: 'Offers' },
    ] as const
  ).filter((item) => cards.some((card) => card.tab === item.id) || (loading && item.id === 'home'));

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    if (!draft.trim()) {
      pushToast(editing.kind === 'youtube' ? 'Paste a YouTube link or video ID.' : 'Paste a photo link.', 'err');
      return;
    }
    setSaving(true);
    try {
      if (editing.kind === 'settings-image' && settings && editing.field && editing.field !== 'introYoutubeId') {
        await api.updateSettings({ ...settings, [editing.field]: draft.trim() });
      } else if (editing.kind === 'youtube' && settings) {
        await api.updateSettings({ ...settings, introYoutubeId: youtubeIdFrom(draft) });
      } else if (editing.kind === 'service' && editing.entityId) {
        await api.updateService(editing.entityId, { imageUrl: draft.trim() });
      } else if (editing.kind === 'post' && editing.entityId) {
        await api.updateBlogPost(editing.entityId, { featuredImage: draft.trim() });
      } else if (editing.kind === 'page' && editing.entityId) {
        await api.updatePage(editing.entityId, { featuredImage: draft.trim() });
      } else if (editing.kind === 'offer' && editing.entityId) {
        await api.updatePromotion(editing.entityId, { imageUrl: draft.trim() });
      }
      pushToast('Photo updated.');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'That photo could not be saved.', 'err');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Photos & video"
        description="Every picture on the site is a link. Paste a new link to replace a photo, or a YouTube link for the welcome video. Nothing is uploaded from this computer."
      />

      <div className="flex gap-2 overflow-x-auto">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
              tab === item.id ? 'bg-[#123f86] text-white' : 'bg-white text-[#3d4c66] ring-1 ring-[#d5deec]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock label="Loading photos" />
      ) : visible.length === 0 ? (
        <EmptyState icon={<ImageIcon className="h-6 w-6" />} title="Nothing in this group" body="Photos appear here after services, articles, or pages have an image link." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((card) => (
            <article key={`${card.kind}-${card.id}`} className="overflow-hidden rounded-3xl bg-white shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ring-1 ring-[#e6edf7]">
              <div className="relative h-40 bg-[#e8f0ff]">
                {card.preview ? <img src={card.preview} alt="" className="h-full w-full object-cover" /> : null}
                {card.kind === 'youtube' && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#123f86] px-2 py-1 text-[11px] font-semibold text-white">
                    <Film className="h-3 w-3" /> YouTube
                  </span>
                )}
              </div>
              <div className="space-y-2 p-4">
                <h2 className="text-sm font-semibold text-[#172033]">{card.title}</h2>
                <p className="text-xs text-[#6d7b92]">{card.where}</p>
                <p className="truncate text-xs text-[#8b97ad]">{card.value || 'No link yet'}</p>
                {card.canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(card);
                      setDraft(card.value);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123f86] hover:underline"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Change link
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          title={editing.kind === 'youtube' ? 'Change the welcome video' : `Change photo for ${editing.title}`}
          description={
            editing.kind === 'youtube'
              ? 'Paste a YouTube link, or just the video ID from the address bar.'
              : 'Paste the address of the new photo. It can be a full https link or a path already on this site.'
          }
          onClose={() => setEditing(null)}
          footer={<FormFooter formId="media-form" onCancel={() => setEditing(null)} saving={saving} saveLabel="Save" />}
        >
          <form id="media-form" onSubmit={save} className="space-y-4">
            <Field label={editing.kind === 'youtube' ? 'YouTube link or ID' : 'Photo link'}>
              <TextInput value={draft} onChange={(event) => setDraft(event.target.value)} />
            </Field>
            {editing.kind !== 'youtube' && draft ? <img src={draft} alt="" className="h-40 w-full rounded-2xl object-cover" /> : null}
          </form>
        </Modal>
      )}
    </div>
  );
}

function serviceCard(service: ServiceItem): MediaCard {
  return {
    id: service.id,
    kind: 'service',
    title: service.name,
    where: service.slug,
    value: service.imageUrl,
    preview: service.imageUrl,
    tab: 'services',
    canEdit: true,
    entityId: service.id,
  };
}

function postCard(post: BlogPost): MediaCard {
  return {
    id: post.id,
    kind: 'post',
    title: post.title,
    where: post.slug,
    value: post.featuredImage,
    preview: post.featuredImage,
    tab: 'articles',
    canEdit: true,
    entityId: post.id,
  };
}

function offerCard(promo: PromotionItem): MediaCard {
  return {
    id: promo.id,
    kind: 'offer',
    title: promo.title,
    where: promo.isActive ? 'Showing on the site' : 'Not showing',
    value: promo.imageUrl,
    preview: promo.imageUrl,
    tab: 'offers',
    canEdit: true,
    entityId: promo.id,
  };
}
