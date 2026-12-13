import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  Facebook,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import type { PromotionItem, ServiceItem, SiteSettings } from '../shared/types';
import { isBookingCtaHref, sanitizeHref } from '../shared/validators';
import { trackCtaClick, trackEmailClick, trackPhoneClick, trackWhatsappClick } from '../lib/analytics';
import { ArtisanLogo } from './ArtisanLogo';
import { BookingModalProvider, useBookingModal } from './BookingModalContext';

interface PublicLayoutProps {
  settings: SiteSettings;
  services: ServiceItem[];
  activePromotion: PromotionItem | null;
  children: ReactNode;
}

export function PublicLayout(props: PublicLayoutProps) {
  return (
    <BookingModalProvider settings={props.settings}>
      <PublicLayoutInner {...props} />
    </BookingModalProvider>
  );
}

function PublicLayoutInner({ settings, services, activePromotion, children }: PublicLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const location = useLocation();
  const { openBookingModal } = useBookingModal();

  useEffect(() => {
    setMobileOpen(false);
    setServicesOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const coreCategories = [
    { label: 'Residential & commercial', to: '/plumbing', category: 'plumbing' as const },
    { label: 'Water heaters', to: '/water-heaters', category: 'heating' as const },
    { label: 'Sewer & drains', to: '/sewer-drain', category: 'cooling' as const },
    { label: 'Gas, backflow & remodels', to: '/gas-lines', category: 'electrical' as const },
  ];

  const isActive = (path: string) => location.pathname === path;

  const whatsappDigits = settings.whatsappNumber.replace(/\D/g, '');
  const whatsappUrl = whatsappDigits ? `https://wa.me/${whatsappDigits}` : '';

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#24282E]">
      {/* Sticky Contact & Navigation Bars */}
      <div className="sticky top-0 z-40 shadow-sm">
        {/* Top Contact Strip: Email Left, Phone Right */}
        <div className="bg-[#24282E] text-white text-xs sm:text-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-4">
            <a
              href={`mailto:${settings.email}`}
              onClick={() => trackEmailClick('top_strip')}
              className="inline-flex items-center gap-2 text-slate-200 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B3147]"
            >
              <Mail className="w-3.5 h-3.5 text-[#1B3147] shrink-0" aria-hidden="true" />
              <span>{settings.email}</span>
            </a>

            <div className="flex items-center gap-4 shrink-0">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsappClick('top_strip')}
                  className="hidden sm:inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#1B3147]" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              )}
              <a
                href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                onClick={() => trackPhoneClick('top_strip')}
                className="inline-flex items-center gap-2 font-semibold text-white hover:text-[#B45309] transition-colors whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B45309]"
              >
                <Phone className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                <span>{settings.phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>

        {/* Main Navigation Bar */}
        <header className="bg-gradient-to-r from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white border-b border-blue-950/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 lg:h-[72px] flex items-center justify-between gap-4 sm:gap-6">
            <Link
              to="/"
              className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              aria-label="Blake Quality Plumbing Service, home"
            >
              <ArtisanLogo variant="dark" />
            </Link>

            <nav className="hidden lg:flex items-center gap-1.5 xl:gap-2 text-[14px] xl:text-[15px] font-medium text-blue-50" aria-label="Main navigation">
              <Link
                to="/"
                className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/') ? 'bg-white/18 text-white font-semibold' : 'text-blue-50 hover:text-white hover:bg-white/12'
                }`}
              >
                Home
              </Link>

              <div
                className="relative"
                onMouseEnter={() => setServicesOpen(true)}
                onMouseLeave={() => setServicesOpen(false)}
              >
                <button
                  type="button"
                  aria-expanded={servicesOpen}
                  onClick={() => setServicesOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    services.some((s) => isActive(s.slug))
                      ? 'bg-white/18 text-white font-semibold'
                      : 'text-blue-50 hover:text-white hover:bg-white/12'
                  }`}
                >
                  <span>Services</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${servicesOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence>
                  {servicesOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute left-0 top-full pt-2 w-64 z-50"
                    >
                      <div className="bg-white rounded-xl border border-slate-200 shadow-lg py-2">
                        {coreCategories.map((cat) => (
                          <Link
                            key={cat.to}
                            to={cat.to}
                            onClick={() => setServicesOpen(false)}
                            className="block px-4 py-2.5 text-sm font-medium text-[#24282E] hover:bg-[#F8F6F1] hover:text-[#B45309] transition-colors"
                          >
                            {cat.label}
                          </Link>
                        ))}
                        <div className="my-1 border-t border-slate-100" />
                        <Link
                          to="/blog"
                          onClick={() => setServicesOpen(false)}
                          className="block px-4 py-2 text-xs font-medium text-[#43464d] hover:bg-[#F8F6F1]"
                        >
                          Money-saving tips
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                to="/service-areas"
                className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/service-areas')
                    ? 'bg-white/18 text-white font-semibold'
                    : 'text-blue-50 hover:text-white hover:bg-white/12'
                }`}
              >
                Service Areas
              </Link>

              <Link
                to="/about-us"
                className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/about-us')
                    ? 'bg-white/18 text-white font-semibold'
                    : 'text-blue-50 hover:text-white hover:bg-white/12'
                }`}
              >
                About Us
              </Link>

              <Link
                to="/blog"
                className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/blog') || location.pathname.startsWith('/post/')
                    ? 'bg-white/18 text-white font-semibold'
                    : 'text-blue-50 hover:text-white hover:bg-white/12'
                }`}
              >
                Tips
              </Link>

              <Link
                to="/contact-us"
                className={`px-3 py-2 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive('/contact-us')
                    ? 'bg-white/18 text-white font-semibold'
                    : 'text-blue-50 hover:text-white hover:bg-white/12'
                }`}
              >
                Contact
              </Link>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <a
                href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                onClick={() => trackPhoneClick('header_cta')}
                className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#B45309] hover:bg-white text-white hover:text-[#1B3147] text-sm font-semibold shadow-sm transition-all duration-200 whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Call Now</span>
              </a>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileOpen}
                className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/30 text-white hover:bg-white/15 transition-colors cursor-pointer"
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

        {/* Right-Side Half-Screen Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.button
                type="button"
                aria-label="Close navigation overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
              />

              <motion.nav
                data-testid="mobile-nav-drawer"
                aria-label="Mobile navigation"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 0.9 }}
                className="fixed top-0 right-0 bottom-0 w-[56vw] min-w-[225px] max-w-[340px] bg-white border-l border-slate-200 shadow-2xl flex flex-col"
              >
                <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between shrink-0">
                  <span className="font-display text-sm font-bold text-[#24282E] tracking-tight">Menu</span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation drawer"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-[#24282E] hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/') ? 'bg-orange-50 text-[#B45309] font-semibold' : 'text-[#24282E] hover:bg-slate-50'
                    }`}
                  >
                    Home
                  </Link>
                  <div className="px-3 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#43464d]">
                    Services
                  </div>
                  {coreCategories.map((cat) => (
                    <Link
                      key={cat.to}
                      to={cat.to}
                      onClick={() => setMobileOpen(false)}
                      className={`block pl-5 pr-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive(cat.to)
                          ? 'bg-orange-50 text-[#B45309] font-semibold'
                          : 'text-[#32343a] hover:bg-slate-50'
                      }`}
                    >
                      {cat.label}
                    </Link>
                  ))}
                  <Link
                    to="/service-areas"
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/service-areas')
                        ? 'bg-orange-50 text-[#B45309] font-semibold'
                        : 'text-[#24282E] hover:bg-slate-50'
                    }`}
                  >
                    Service Areas
                  </Link>
                  <Link
                    to="/about-us"
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/about-us')
                        ? 'bg-orange-50 text-[#B45309] font-semibold'
                        : 'text-[#24282E] hover:bg-slate-50'
                    }`}
                  >
                    About Us
                  </Link>
                  <Link
                    to="/blog"
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/blog') || location.pathname.startsWith('/post/')
                        ? 'bg-orange-50 text-[#B45309] font-semibold'
                        : 'text-[#24282E] hover:bg-slate-50'
                    }`}
                  >
                    Tips
                  </Link>
                  <Link
                    to="/contact-us"
                    onClick={() => setMobileOpen(false)}
                    className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive('/contact-us')
                        ? 'bg-orange-50 text-[#B45309] font-semibold'
                        : 'text-[#24282E] hover:bg-slate-50'
                    }`}
                  >
                    Contact
                  </Link>
                </div>

                <div className="p-3.5 border-t border-slate-200 bg-slate-50/70 flex flex-col gap-2 shrink-0">
                  <a
                    href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                    onClick={() => trackPhoneClick('mobile_menu')}
                    className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#B45309] border border-transparent hover:bg-white hover:text-[#1B3147] hover:border-[#1B3147]/25 text-white text-sm font-semibold transition-all duration-200"
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Call {settings.phoneDisplay}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openBookingModal({ source: 'mobile_drawer' });
                    }}
                    className="group inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-transparent border-2 border-[#F8F6F1] hover:border-[#B45309] hover:bg-[#B45309]/10 text-[#1B3147] hover:text-[#24282E] text-sm font-semibold transition-all duration-200 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#1B3147] group-hover:text-[#B45309] transition-colors duration-200 shrink-0" aria-hidden="true" />
                    <span>Book a Service</span>
                  </button>
                </div>
              </motion.nav>
            </div>
          )}
        </AnimatePresence>
        </header>
      </div>

      <main className="flex-1">
        <AnimatePresence>
          {activePromotion && activePromotion.isActive && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.28 }}
              className="bg-[#1B3147] text-[#0f172a] border-b border-[#1B3147] overflow-hidden"
            >
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2 font-medium">
                  <span className="font-bold">{activePromotion.title}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePromotion.summary}</span>
                </div>
                {isBookingCtaHref(activePromotion.ctaHref) ? (
                  <button
                    type="button"
                    onClick={() => openBookingModal({ source: 'promotion_banner' })}
                    className="inline-flex items-center px-3.5 py-1.5 rounded-md bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {activePromotion.ctaLabel}
                  </button>
                ) : (
                  <Link
                    to={sanitizeHref(activePromotion.ctaHref, '/contact-us#enquiry-form')}
                    onClick={() => trackCtaClick(activePromotion.ctaLabel, activePromotion.ctaHref)}
                    className="inline-flex items-center px-3.5 py-1.5 rounded-md bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {activePromotion.ctaLabel}
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {children}
      </main>

      {/* Compact Minimal Footer */}
      <footer className="bg-gradient-to-r from-[#1B3147] via-[#1B3147] to-[#1B3147] text-blue-100 border-t border-blue-400/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ArtisanLogo variant="dark" compact />
              <span className="hidden sm:inline text-xs text-blue-200/90 border-l border-white/20 pl-3">
                Durham, NC · {settings.foundedStatement}
              </span>
            </div>

            <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs sm:text-sm font-medium text-blue-50">
              <Link to="/plumbing" className="hover:text-white transition-colors">
                Services
              </Link>
              <Link to="/service-areas" className="hover:text-white transition-colors">
                Service Areas
              </Link>
              <Link to="/about-us" className="hover:text-white transition-colors">
                About
              </Link>
              <Link to="/blog" className="hover:text-white transition-colors">
                Tips
              </Link>
              <Link to="/contact-us" className="hover:text-white transition-colors">
                Contact
              </Link>
            </nav>

            <div className="flex flex-wrap items-center justify-center gap-3.5 text-xs sm:text-sm">
              <a
                href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                onClick={() => trackPhoneClick('footer')}
                className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#B45309] transition-colors tabular-nums"
              >
                <Phone className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                <span>{settings.phoneDisplay}</span>
              </a>
              <a
                href={`mailto:${settings.email}`}
                onClick={() => trackEmailClick('footer')}
                className="hidden sm:inline-flex items-center gap-1.5 text-blue-100 hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-[#F8F6F1]" aria-hidden="true" />
                <span>{settings.email}</span>
              </a>
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackWhatsappClick('footer')}
                  aria-label="Message on WhatsApp"
                  className="p-1.5 rounded-md bg-white/12 hover:bg-[#B45309] text-sky-200 hover:text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              {settings.facebookUrl ? (
                <a
                  href={sanitizeHref(settings.facebookUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Blake Quality Plumbing on Facebook"
                  className="p-1.5 rounded-md bg-white/12 hover:bg-[#B45309] text-white transition-colors"
                >
                  <Facebook className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-blue-200/85">
            <p>
              &copy; {new Date().getFullYear()} {settings.legalName}. All rights reserved.
            </p>
            <div className="flex items-center gap-3">
              <Link to="/admin" className="hover:text-white transition-colors">
                Staff &amp; Owner Login
              </Link>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
