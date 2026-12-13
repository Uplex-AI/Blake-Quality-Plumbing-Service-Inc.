import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ExternalLink,
  Files,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AdminUser, IntegrationStatus } from '../shared/types';
import { hasPermission } from '../shared/validators';
import { ArtisanLogo } from '../components/ArtisanLogo';
import { api } from '../lib/api';
import { AdminSessionProvider } from './session';
import { ToastViewport } from './ui/kit';

interface AdminLayoutProps {
  user: AdminUser;
  integrations: IntegrationStatus | null;
  onLogout: () => void;
  children: ReactNode;
}

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  visible: boolean;
  active: (pathname: string) => boolean;
}

export function AdminLayout({ user, onLogout, children }: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newBookings, setNewBookings] = useState(0);
  const location = useLocation();

  useEffect(() => {
    if (!hasPermission(user, 'inquiries')) return;
    let active = true;
    const load = () => {
      api
        .getAdminOverview()
        .then((res) => {
          if (active) setNewBookings(res.counts.enquiriesByStatus.New || 0);
        })
        .catch(() => {});
    };
    load();
    window.addEventListener('artisan-bookings-changed', load);
    return () => {
      active = false;
      window.removeEventListener('artisan-bookings-changed', load);
    };
  }, [user]);

  const initials = user.displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const items: NavItem[] = [
    {
      label: 'Overview',
      to: '/admin',
      icon: LayoutDashboard,
      visible: true,
      active: (path) => path === '/admin',
    },
    {
      label: 'Service Requests',
      to: '/admin/inquiries',
      icon: CalendarCheck,
      badge: newBookings,
      visible: hasPermission(user, 'inquiries'),
      active: (path) => path.startsWith('/admin/inquiries') || path.startsWith('/admin/service-requests'),
    },
    {
      label: 'Website & Hero',
      to: '/admin/pages',
      icon: Files,
      visible: hasPermission(user, 'content'),
      active: (path) => path.startsWith('/admin/pages') || path.startsWith('/admin/promotions'),
    },
    {
      label: 'Services & Tips',
      to: '/admin/services',
      icon: Wrench,
      visible: hasPermission(user, 'services'),
      active: (path) => path.startsWith('/admin/services'),
    },
    {
      label: 'Reviews & FAQs',
      to: '/admin/blog',
      icon: BookOpen,
      visible: hasPermission(user, 'blog') || hasPermission(user, 'faqs'),
      active: (path) => path.startsWith('/admin/blog') || path.startsWith('/admin/faqs'),
    },
    {
      label: 'Email & Settings',
      to: '/admin/settings',
      icon: Settings,
      visible: true,
      active: (path) => path.startsWith('/admin/settings'),
    },
  ];

  const moreItems: NavItem[] = [
    {
      label: 'Analytics',
      to: '/admin/analytics',
      icon: BarChart3,
      visible: hasPermission(user, 'analytics'),
      active: (path) => path.startsWith('/admin/analytics'),
    },
    {
      label: 'Monitoring',
      to: '/admin/monitoring',
      icon: Activity,
      visible: true,
      active: (path) => path.startsWith('/admin/monitoring'),
    },
    {
      label: 'Team',
      to: '/admin/users',
      icon: Users,
      visible: user.role === 'admin',
      active: (path) => path.startsWith('/admin/users'),
    },
    {
      label: 'Promotions',
      to: '/admin/promotions',
      icon: Megaphone,
      visible: hasPermission(user, 'promotions'),
      active: (path) => path.startsWith('/admin/promotions'),
    },
    {
      label: 'Photos',
      to: '/admin/media',
      icon: ImageIcon,
      visible: hasPermission(user, 'content'),
      active: (path) => path.startsWith('/admin/media'),
    },
    {
      label: 'FAQs',
      to: '/admin/faqs',
      icon: HelpCircle,
      visible: hasPermission(user, 'faqs'),
      active: (path) => path.startsWith('/admin/faqs'),
    },
  ];

  function SidebarPanel() {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-[#123f86] text-white">
        <div className="flex h-16 items-center justify-between px-4">
          <Link to="/admin" onClick={() => setSidebarOpen(false)} className="rounded-xl bg-white px-2 py-1">
            <ArtisanLogo compact />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Admin navigation">
          {items.filter((item) => item.visible).map((item) => {
            const Icon = item.icon;
            const active = item.active(location.pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active ? 'bg-[#f6c945] text-[#12356b] shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badge ? (
                  <span
                    className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-bold ${
                      active ? 'bg-[#123f86] text-[#f6c945]' : 'bg-[#f6c945] text-[#12356b]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">More</p>
          {moreItems.filter((item) => item.visible).map((item) => {
            const Icon = item.icon;
            const active = item.active(location.pathname);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active ? 'bg-[#f6c945] text-[#12356b] shadow-sm' : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 bg-[#123f86] p-3">
          <div className="rounded-2xl bg-white/10 p-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f6c945] text-xs font-bold text-[#12356b]">
                {initials || 'AH'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.displayName}</p>
                <p className="text-xs text-white/65">{user.role === 'admin' ? 'Owner' : 'Team member'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/15"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AdminSessionProvider value={user}>
      <div className="admin-shell flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 lg:block">
          <SidebarPanel />
        </aside>

        <AnimatePresence>
          {sidebarOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 340, damping: 32 }}
                className="relative z-10 h-dvh w-[280px] shrink-0"
              >
                <SidebarPanel />
              </motion.div>
              <motion.button
                type="button"
                aria-label="Close navigation overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSidebarOpen(false)}
                className="flex-1 bg-[#0c2458]/50"
              />
            </div>
          )}
        </AnimatePresence>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e6edf7] bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open admin menu"
                className="rounded-xl border border-[#d5deec] p-2 text-[#172033] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <p className="truncate text-sm font-semibold text-[#172033]">Blake Quality Plumbing</p>
            </div>
            <Link
              to="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#d5deec] bg-white px-3 py-2 text-xs font-semibold text-[#172033] shadow-sm hover:bg-[#f6f8fc]"
            >
              View website
              <ExternalLink className="h-3.5 w-3.5 text-[#123f86]" aria-hidden="true" />
            </Link>
          </header>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        </div>
        <ToastViewport />
      </div>
    </AdminSessionProvider>
  );
}
