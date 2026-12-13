import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  FilePenLine,
  HelpCircle,
  Inbox,
  Megaphone,
  Plus,
  Wrench,
} from 'lucide-react';
import type { AnalyticsOverview, Enquiry, EnquiryStatus, IntegrationStatus } from '../shared/types';
import { api } from '../lib/api';
import { AddLeadModal } from './AddLeadModal';
import { friendlyDay, leadName } from './leadUtils';
import { useAdminUser } from './session';
import { EmptyState, LoadingBlock, Panel, Pill, PrimaryButton, enquiryTone } from './ui/kit';

interface OverviewPayload {
  integrations: IntegrationStatus;
  counts: {
    enquiriesTotal: number;
    enquiriesByStatus: Record<EnquiryStatus, number>;
    servicesPublished: number;
    servicesTotal: number;
    blogPostsPublished: number;
    faqsPublished: number;
    activePromotions: number;
  };
  recentEnquiries: Enquiry[];
  analytics: AnalyticsOverview;
}

function greeting(name: string) {
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return `${hello}, ${name.split(' ')[0] || 'there'}`;
}

function shortDate(value: string) {
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function AdminOverviewPage() {
  const user = useAdminUser();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [bookings, setBookings] = useState<Enquiry[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  function load() {
    return Promise.all([api.getAdminOverview(), api.getInquiries().catch(() => ({ enquiries: [] as Enquiry[] }))]).then(
      ([overview, inquiryRes]) => {
        setData(overview);
        setBookings(inquiryRes.enquiries);
      },
    );
  }

  useEffect(() => {
    let active = true;
    load()
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load the dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const bookingStats = useMemo(() => buildBookingStats(bookings), [bookings]);

  if (loading) return <LoadingBlock label="Loading dashboard" />;
  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
        {error || 'The dashboard could not be loaded.'}
      </div>
    );
  }

  const { integrations, counts, recentEnquiries, analytics } = data;
  const newCount = counts.enquiriesByStatus.New;
  const openCount = counts.enquiriesByStatus.Contacted + counts.enquiriesByStatus.Scheduled;

  const stats = [
    {
      label: 'New requests',
      value: newCount,
      detail: newCount === 1 ? 'Waiting for a first reply' : 'Waiting for a first reply',
      className: 'bg-gradient-to-br from-[#184a9e] to-[#0e326e] text-white',
      valueClass: 'text-[#f6c945]',
      detailClass: 'text-white/75',
    },
    {
      label: 'Open bookings',
      value: openCount,
      detail: `${counts.enquiriesTotal} total service requests`,
      className: 'bg-gradient-to-br from-[#ffe9a3] to-[#f6c945] text-[#12356b]',
      valueClass: 'text-[#12356b]',
      detailClass: 'text-[#12356b]/75',
    },
    {
      label: 'Services on the site',
      value: counts.servicesPublished,
      detail: `${counts.servicesTotal} in your catalog`,
      className: 'bg-white text-[#172033] ring-1 ring-[#e6edf7]',
      valueClass: 'text-[#123f86]',
      detailClass: 'text-[#5c6b84]',
    },
    {
      label: 'Guides & questions',
      value: counts.blogPostsPublished + counts.faqsPublished,
      detail: `${counts.blogPostsPublished} articles · ${counts.faqsPublished} FAQs`,
      className: 'bg-[#fffaf0] text-[#172033] ring-1 ring-[#f3e2a8]',
      valueClass: 'text-[#8a6200]',
      detailClass: 'text-[#6d5a2a]',
    },
  ];

  const actions = [
    { to: '/admin/pages/page-home', icon: FilePenLine, title: 'Edit the homepage', detail: 'Headline, photos, and the intro video' },
    { to: '/admin/services?new=1', icon: Plus, title: 'Add a service', detail: 'A new page for something you offer' },
    { to: '/admin/inquiries', icon: Inbox, title: 'Review requests', detail: 'See who asked for a visit' },
    { to: '/admin/faqs?new=1', icon: HelpCircle, title: 'Answer a question', detail: 'Add something homeowners ask' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[#1a56c4]">{greeting(user.displayName)}</p>
          <h1 className="mt-1 text-[1.7rem] font-semibold text-[#172033] sm:text-[2rem]">Your website at a glance</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#5c6b84]">
            See new bookings, update the pages customers read, and keep your services easy to find.
          </p>
        </div>
        <PrimaryButton onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4" />
          Add new lead
        </PrimaryButton>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className={`rounded-3xl p-5 shadow-[0_16px_40px_-28px_rgba(18,63,134,0.7)] ${stat.className}`}>
            <p className="text-sm font-medium">{stat.label}</p>
            <p className={`mt-2 text-4xl font-semibold tabular-nums tracking-tight ${stat.valueClass}`}>{stat.value}</p>
            <p className={`mt-2 text-xs ${stat.detailClass}`}>{stat.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-[#172033]">Booking requests by month</h2>
          <p className="mt-1 text-xs text-[#6d7b92]">{bookingStats.chartNote}</p>
          <div className="mt-5 flex h-44 items-end gap-2">
            {bookingStats.months.map((month) => (
              <div key={month.label} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-[#123f86]">{month.count}</span>
                <div className="flex h-28 w-full items-end rounded-t-lg bg-[#eef3ff]">
                  <div
                    className="w-full rounded-t-lg bg-[#123f86]"
                    style={{ height: `${Math.max(8, (month.count / bookingStats.max) * 100)}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-[#6d7b92]">{month.label}</span>
              </div>
            ))}
          </div>
        </Panel>
        <div className="grid gap-4">
          <Panel className="p-5">
            <p className="text-sm font-medium text-[#5c6b84]">This month vs last month</p>
            <p className="mt-2 text-3xl font-semibold text-[#172033]">{bookingStats.thisMonth}</p>
            <p className="mt-1 text-sm text-[#123f86]">{bookingStats.compareLabel}</p>
          </Panel>
          <Panel className="bg-[#fff8e0] p-5 ring-1 ring-[#f3e2a8]">
            <p className="text-sm font-medium text-[#6d5a2a]">New leads this week</p>
            <p className="mt-2 text-3xl font-semibold text-[#8a6200]">{bookingStats.newThisWeek}</p>
            <p className="mt-1 text-sm text-[#6d5a2a]">Still marked New</p>
          </Panel>
        </div>
      </div>

      <Panel className="p-5">
        <h2 className="text-base font-semibold text-[#172033]">Needs follow up</h2>
        <p className="mt-1 text-xs text-[#6d7b92]">Leads still marked New after 2 days.</p>
        {bookingStats.followUp.length === 0 ? (
          <p className="mt-4 text-sm text-[#5c6b84]">No one has been waiting that long.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#eef2f8]">
            {bookingStats.followUp.map((item) => (
              <li key={item.id}>
                <Link to={`/admin/inquiries?id=${encodeURIComponent(item.id)}`} className="flex items-center justify-between gap-3 py-3">
                  <span>
                    <span className="block text-sm font-semibold text-[#172033]">{leadName(item)}</span>
                    <span className="block text-xs text-[#6d7b92]">{item.serviceCategory || item.serviceRequested}, received {friendlyDay(item.createdAt)}</span>
                  </span>
                  <Pill tone="yellow">New</Pill>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3 overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-[#eef2f8] px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-[#172033]">Recent service requests</h2>
              <p className="text-xs text-[#6d7b92]">Newest bookings from the website</p>
            </div>
            <Link to="/admin/inquiries" className="inline-flex items-center gap-1 text-sm font-semibold text-[#123f86] hover:underline">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {recentEnquiries.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Inbox className="h-6 w-6" />}
                title="No requests yet"
                body="When a homeowner books a service on the website, their name and the job will show up here."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#eef2f8]">
              {recentEnquiries.map((enquiry) => (
                <Link
                  key={enquiry.id}
                  to={`/admin/inquiries?id=${encodeURIComponent(enquiry.id)}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-[#f8fafc]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#172033]">
                      {enquiry.firstName} {enquiry.lastName}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#6d7b92]">
                      {enquiry.serviceCategory || enquiry.serviceRequested}
                      {enquiry.preferredDate ? ` · Prefers ${shortDate(enquiry.preferredDate)}` : ''}
                    </p>
                  </div>
                  <Pill tone={enquiryTone(enquiry.status)}>{enquiry.status}</Pill>
                </Link>
              ))}
            </div>
          )}
        </Panel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_12px_30px_-24px_rgba(18,63,134,0.8)] ring-1 ring-[#e6edf7] transition hover:-translate-y-0.5 hover:ring-[#123f86]/30"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f0ff] text-[#123f86] group-hover:bg-[#123f86] group-hover:text-[#f6c945]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#172033]">{action.title}</span>
                  <span className="block truncate text-xs text-[#6d7b92]">{action.detail}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#172033]">Visitors, last 30 days</h2>
            <Link to="/admin/analytics" className="text-sm font-semibold text-[#123f86] hover:underline">
              Open report
            </Link>
          </div>
          {analytics.configured ? (
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                ['People', analytics.totals.activeUsers],
                ['Page views', analytics.totals.pageViews],
                ['Phone taps', analytics.totals.phoneClicks],
                ['Form leads', analytics.totals.leadSubmissions],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-2xl bg-[#f6f8fc] px-4 py-3">
                  <p className="text-xs text-[#6d7b92]">{label}</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums text-[#172033]">{value ?? 0}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-[#5c6b84]">
              Visitor numbers will appear here after Google Analytics is connected. Bookings and page edits work without it.
            </p>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#172033]">Connections</h2>
            <Link to="/admin/settings" className="text-sm font-semibold text-[#123f86] hover:underline">
              Details
            </Link>
          </div>
          <ul className="mt-4 space-y-3 text-sm">
            <ConnectionRow ok={integrations.databaseConnected} label="Website database" detail={integrations.databaseConnected ? 'Changes are being saved' : 'Saving on this computer for now'} />
            <ConnectionRow ok={integrations.resendConfigured} label="Customer emails" detail={integrations.resendConfigured ? 'Booking emails can send' : 'Not set up yet'} />
            <ConnectionRow ok={integrations.ga4DataApiConfigured} label="Visitor reports" detail={integrations.ga4DataApiConfigured ? 'Google Analytics connected' : 'Not connected'} />
          </ul>
          <div className="mt-4 flex items-center gap-2 text-xs text-[#6d7b92]">
            <CalendarClock className="h-3.5 w-3.5" />
            <span>Completed jobs: {counts.enquiriesByStatus.Completed}</span>
            <BookOpen className="ml-2 h-3.5 w-3.5" />
            <span>{counts.blogPostsPublished} published articles</span>
            <Wrench className="ml-2 h-3.5 w-3.5" />
            <span>{counts.servicesPublished} services</span>
          </div>
        </Panel>
      </div>
      {showAdd && (
        <AddLeadModal
          onClose={() => setShowAdd(false)}
          onCreated={() => {
            void load();
          }}
        />
      )}
    </div>
  );
}

function ConnectionRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <div>
        <p className="font-medium text-[#172033]">{label}</p>
        <p className="text-xs text-[#6d7b92]">{detail}</p>
      </div>
      <Pill tone={ok ? 'green' : 'yellow'}>{ok ? 'Ready' : 'Needs setup'}</Pill>
    </li>
  );
}

function buildBookingStats(bookings: Enquiry[]) {
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1);
    const count = bookings.filter((item) => {
      const created = new Date(item.createdAt);
      return created.getFullYear() === date.getFullYear() && created.getMonth() === date.getMonth();
    }).length;
    return { label: date.toLocaleDateString('en-US', { month: 'short' }), count, real: true };
  });
  const monthsWithData = months.filter((month) => month.count > 0).length;
  const sample = [3, 4, 5, 4, 6, 7, 5, 8, 6, 9, 7, Math.max(bookings.length, 4)];
  const usingSample = monthsWithData < 2;
  const chartMonths = usingSample
    ? months.map((month, index) => ({ ...month, count: sample[index] ?? 0 }))
    : months;
  const max = Math.max(1, ...chartMonths.map((month) => month.count));
  const thisMonth = months[11]?.count ?? 0;
  const lastMonth = months[10]?.count ?? 0;
  let compareLabel = 'Same as last month';
  if (lastMonth === 0 && thisMonth > 0) compareLabel = 'None last month';
  else if (lastMonth > 0) {
    const change = Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
    compareLabel = change >= 0 ? `${change}% more than last month` : `${Math.abs(change)}% less than last month`;
  }
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
  return {
    months: chartMonths,
    max,
    chartNote: usingSample
      ? 'Sample chart. Your real monthly totals appear here after bookings arrive in more than one month.'
      : 'Counts from the bookings you have saved.',
    thisMonth,
    compareLabel,
    newThisWeek: bookings.filter((item) => item.status === 'New' && new Date(item.createdAt).getTime() >= weekAgo).length,
    followUp: bookings.filter((item) => item.status === 'New' && new Date(item.createdAt).getTime() <= twoDaysAgo),
  };
}
