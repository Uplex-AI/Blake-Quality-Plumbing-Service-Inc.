import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Droplets,
  Flame,
  Home,
  Pause,
  Phone,
  Play,
  ShieldCheck,
  Snowflake,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import type { FaqItem, ServiceItem, SiteSettings } from '../shared/types';
import { IMAGE_ASSETS } from '../shared/routesCatalog';
import { sanitizeHref } from '../shared/validators';
import { trackPhoneClick } from '../lib/analytics';
import { useBookingModal } from '../components/BookingModalContext';
import { GoogleReviewsSection } from '../components/GoogleReviewsSection';
import { IntroVideoEmbed } from '../components/IntroVideoEmbed';
import { InViewAmbientVideo } from '../components/InViewAmbientVideo';
import { HeroEntrance, ScrollReveal, StaggerGroup, StaggerItem } from '../components/MotionPrimitives';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';
import { HOME_MEDIA } from '../media/homeMedia';

const HERO_CLIPS = [HOME_MEDIA.heroArrive];
const COMPANY_CLIPS = [HOME_MEDIA.companyWork];

interface HomePageProps {
  settings: SiteSettings;
  services: ServiceItem[];
  faqs: FaqItem[];
}

const CATEGORY_META = {
  plumbing: {
    icon: Droplets,
    iconBg: 'bg-sky-50 text-[#1B3147]',
    fallbackTitle: 'Residential',
  },
  heating: {
    icon: Flame,
    iconBg: 'bg-orange-50 text-[#B45309]',
    fallbackTitle: 'Water heaters',
  },
  cooling: {
    icon: Snowflake,
    iconBg: 'bg-cyan-50 text-[#1B3147]',
    fallbackTitle: 'Drains',
  },
  electrical: {
    icon: Zap,
    iconBg: 'bg-amber-50 text-[#B45309]',
    fallbackTitle: 'Gas & remodels',
  },
} as const;

export function HomePage({ settings, services, faqs }: HomePageProps) {
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoToggleSignal, setVideoToggleSignal] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const { openBookingModal } = useBookingModal();

  const coreServices = ['plumbing', 'heating', 'cooling', 'electrical']
    .map(
      (cat) =>
        services.find((s) => s.category === cat && s.isFeatured) ||
        services.find((s) => s.category === cat),
    )
    .filter((s): s is ServiceItem => Boolean(s));

  const homeFaqs = faqs.filter((f) => f.targetPage === 'home' || f.targetPage === 'all').slice(0, 6);

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    name: settings.legalName,
    url: typeof window !== 'undefined' ? window.location.origin : 'https://www.artisanhomeservices.com',
    telephone: settings.phoneDisplay,
    email: settings.email,
    foundingDate: String(settings.foundedYear),
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'PO Box 72279',
      addressLocality: 'Durham',
      addressRegion: 'NC',
      postalCode: '27722',
      addressCountry: 'US',
    },
    areaServed: 'Durham, NC and surrounding Triangle communities',
    sameAs: [settings.facebookUrl, settings.instagramUrl, settings.youtubeUrl, settings.yelpUrl].filter(Boolean),
  };

  return (
    <>
      <SeoHead
        title={`${settings.legalName} | Durham, NC`}
        description={`${settings.foundedStatement}. ${settings.heroSupportingText} Call ${settings.phoneDisplay}.`}
        path="/"
        jsonLd={homeJsonLd}
      />

      {/* Section 1: Hero */}
      <section className="relative bg-[#1B3147] text-white overflow-hidden">
        <InViewAmbientVideo
          clips={HERO_CLIPS}
          fallbackSrc={settings.heroImageUrl || IMAGE_ASSETS.heroTeam}
          fallbackAlt="A master plumber servicing a residential water heater and copper piping."
          objectClassName="object-cover object-[center_40%] sm:object-[56%_46%]"
          overlapSec={1.45}
          playbackRate={1}
        />
        <div className="absolute inset-0 home-hero-scrim" aria-hidden="true" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <HeroEntrance className="max-w-2xl space-y-6">
            <h1
              className="font-display font-bold tracking-tight leading-[1.08] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.6rem)' }}
            >
              <span className="block text-white">{settings.heroHeadline}</span>
              <span className="block text-[#F8F6F1] mt-1">{settings.heroHeadlineAccent}</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              {settings.heroSupportingText}
            </p>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-4 pt-2 max-w-md sm:max-w-none">
              <a
                href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                onClick={() => trackPhoneClick('hero_primary_cta')}
                className="inline-flex items-center justify-center gap-1.5 sm:gap-2.5 min-h-[42px] px-3 sm:px-7 py-2.5 sm:py-3.5 rounded-lg bg-[#B45309] hover:bg-white text-white hover:text-[#1B3147] font-semibold text-xs sm:text-base shadow-md transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                <span>{settings.heroPrimaryCtaLabel}</span>
              </a>

              <button
                type="button"
                onClick={() => openBookingModal({ source: 'hero_secondary_cta' })}
                className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-7 py-2.5 sm:py-3.5 rounded-lg bg-transparent border-2 border-[#F8F6F1] hover:border-[#B45309] hover:bg-[#B45309]/10 text-white font-semibold text-xs sm:text-base transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F8F6F1] group-hover:text-[#B45309] transition-colors duration-200 shrink-0" aria-hidden="true" />
                <span>{settings.heroSecondaryCtaLabel}</span>
              </button>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-200">
              <span className="inline-flex items-center gap-2">
                <Home className="w-4 h-4 text-[#F8F6F1]" aria-hidden="true" />
                <span>{settings.foundedStatement}</span>
              </span>
              <span className="hidden sm:inline text-slate-500" aria-hidden="true">|</span>
              <span>Licensed and insured master plumbers</span>
            </div>
          </HeroEntrance>
        </div>
      </section>

      {/* Section 2: Company Introduction Video (Directly below Hero) */}
      <section className="py-14 sm:py-18 bg-white border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <ScrollReveal className="lg:col-span-6">
              <IntroVideoEmbed
                videoId={settings.introYoutubeId}
                title={settings.introVideoTitle}
                toggleSignal={videoToggleSignal}
                onPlayingChange={setVideoPlaying}
              />
            </ScrollReveal>

            <ScrollReveal delay={0.08} className="lg:col-span-6">
              <div className="rounded-2xl bg-[#F8F6F1] border border-slate-200/90 p-7 sm:p-9 space-y-5 shadow-xs">
                <div className="space-y-3">
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#24282E] tracking-tight leading-[1.15]">
                    {settings.introHeading}
                  </h2>
                  <p className="text-base sm:text-lg text-[#43464d] leading-relaxed">{settings.introBody}</p>
                </div>

                <ul className="space-y-3 pt-1">
                  <li className="flex items-center gap-3 text-base font-medium text-[#24282E]">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>Licensed &amp; Insured</span>
                  </li>
                  <li className="flex items-center gap-3 text-base font-medium text-[#24282E]">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>{settings.foundedStatement}</span>
                  </li>
                  <li className="flex items-center gap-3 text-base font-medium text-[#24282E]">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>Available 24/7</span>
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-6 pt-2">
                  <Link
                    to="/about-us"
                    className="inline-flex items-center gap-1.5 text-base font-semibold text-[#1B3147] hover:text-[#0369a1] transition-colors group"
                  >
                    <span>Learn More</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => setVideoToggleSignal((n) => n + 1)}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#43464d] hover:text-[#B45309] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white border border-slate-200 text-[#1B3147]">
                      {videoPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                      )}
                    </span>
                    <span>{videoPlaying ? 'Pause video' : 'Watch intro video'}</span>
                  </button>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Section 3: Core Services */}
      <section className="py-16 sm:py-20 bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              The plumbing work, said plainly
            </h2>
            <div className="mt-3 w-16 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
            <p className="mt-4 text-base text-blue-100">
              Residential and commercial plumbing, water heaters, drains, gas lines, backflow, and kitchen and bath remodeling.
            </p>
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {coreServices.map((svc) => {
              const meta = CATEGORY_META[svc.category];
              const Icon = meta.icon;
              return (
                <StaggerItem key={svc.id} className="h-full">
                  <Link
                    to={svc.slug}
                    className="group h-full flex flex-col bg-white rounded-xl border border-white/15 shadow-lg overflow-hidden hover:border-[#B45309]/55 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                      <ResilientImage
                        src={svc.imageUrl}
                        alt={svc.name}
                        fallbackTitle={svc.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-3">
                          <span className={`inline-flex items-center justify-center w-9 h-9 rounded-lg ${meta.iconBg}`}>
                            <Icon className="w-5 h-5" aria-hidden="true" />
                          </span>
                          <h3 className="font-display text-xl font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                            {meta.fallbackTitle}
                          </h3>
                        </div>
                        <p className="text-sm text-[#43464d] leading-relaxed">{svc.shortDescription}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B3147] group-hover:text-[#1B3147] transition-colors">
                        <span>Explore {meta.fallbackTitle}</span>
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </div>
      </section>

      {/* Mid-page work footage: framed video with the four service links */}
      <section
        data-home-work-strip
        className="py-14 sm:py-18 bg-[#F8F6F1] border-y border-slate-200/80"
        aria-label="A master plumber at a residential water heater"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
            <ScrollReveal className="lg:col-span-7">
              <div className="home-work-frame relative overflow-hidden rounded-[1.35rem] border border-[#1B3147]/12 shadow-[0_22px_44px_-28px_rgba(27,49,71,0.55)] aspect-[16/10] sm:aspect-[16/9] min-h-[13.5rem]">
                <InViewAmbientVideo
                  clips={COMPANY_CLIPS}
                  fallbackSrc={HOME_MEDIA.companyWork.poster}
                  fallbackAlt="A master plumber servicing a residential water heater and copper piping."
                  objectClassName="object-cover object-center"
                  playbackRate={1}
                  rootMargin="40% 0px"
                />
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.08} className="lg:col-span-5 flex">
              <nav aria-label="Plumbing services" className="flex flex-col justify-center gap-3 w-full">
                {coreServices.map((svc) => {
                  const meta = CATEGORY_META[svc.category];
                  const Icon = meta.icon;
                  return (
                    <Link
                      key={svc.id}
                      to={svc.slug}
                      className="group flex items-start gap-3.5 rounded-xl bg-white border border-slate-200/90 px-4 py-3.5 sm:px-5 sm:py-4 shadow-xs hover:border-[#B45309]/55 hover:shadow-md transition-all duration-200"
                    >
                      <span className={`mt-0.5 inline-flex items-center justify-center w-10 h-10 rounded-lg shrink-0 ${meta.iconBg}`}>
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-lg font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                          {meta.fallbackTitle}
                        </span>
                        <span className="mt-1 block text-sm text-[#43464d] leading-relaxed">
                          {svc.shortDescription}
                        </span>
                        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B3147]">
                          <span>Explore {meta.fallbackTitle}</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Section 4: Customer Trust & Google Reviews */}
      <GoogleReviewsSection settings={settings} />

      {/* Section 5: Featured Home Comfort Solutions */}
      <section className="py-16 sm:py-20 bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Featured Home Comfort Solutions
            </h2>
            <div className="mt-3 w-16 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
            <p className="mt-4 text-base text-blue-100">
              Repiping, backflow preventers, and kitchen and bath remodeling.
            </p>
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <StaggerItem>
              <Link
                to="/repiping"
                className="group h-full block relative rounded-xl overflow-hidden border border-white/15 bg-white shadow-lg hover:border-[#B45309]/55 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.cooling}
                    alt="Repiping"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <h3 className="font-display text-xl font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                    Repiping
                  </h3>
                  <p className="text-sm text-[#43464d]">
                    Supply lines that are failing, restricted, or past a sensible repair. Ask which portions are included before work begins.
                  </p>
                </div>
              </Link>
            </StaggerItem>

            <StaggerItem>
              <Link
                to="/backflow"
                className="group h-full block relative rounded-xl overflow-hidden border border-white/15 bg-white shadow-lg hover:border-[#B45309]/55 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.heroTeam}
                    alt="Backflow preventer service"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <h3 className="font-display text-xl font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                    Backflow preventers
                  </h3>
                  <p className="text-sm text-[#43464d]">
                    Installation, testing, repair, and replacement. In October, remove an above-ground device so it does not freeze.
                  </p>
                </div>
              </Link>
            </StaggerItem>

            <StaggerItem>
              <Link
                to="/kitchen-bath"
                className="group h-full block relative rounded-xl overflow-hidden border border-white/15 bg-white shadow-lg hover:border-[#B45309]/55 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 ease-out"
              >
                <div className="aspect-[16/10] overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.heating}
                    alt="Kitchen and bath remodeling"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-6 space-y-2">
                  <h3 className="font-display text-xl font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                    Kitchen &amp; bath remodeling
                  </h3>
                  <p className="text-sm text-[#43464d]">
                    Settle the plumbing layout before fixtures are purchased. Moving a drain costs more than keeping it where it is.
                  </p>
                </div>
              </Link>
            </StaggerItem>
          </StaggerGroup>
        </div>
      </section>

      {/* Section 6: Why people call the Blakes again */}
      <section className="py-16 sm:py-20 bg-[#F8F6F1] border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#24282E] tracking-tight">
              Why people call the Blakes again
            </h2>
            <div className="mt-3 w-16 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
          </ScrollReveal>

          <ScrollReveal className="mb-10 overflow-hidden rounded-[1.35rem] border border-slate-200">
            <ResilientImage
              src={IMAGE_ASSETS.teamVan}
              alt="A master plumber servicing a residential water heater and copper piping."
              className="w-full h-44 sm:h-56 lg:h-64 object-cover object-[center_42%]"
            />
          </ScrollReveal>

          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            <StaggerItem className="h-full">
              <div className="h-full rounded-xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-[#B45309]/45 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B3147] flex items-center justify-center">
                      <Users className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-400">01</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#24282E]">The Blake family</h3>
                    <p className="text-sm text-[#43464d] leading-relaxed">
                      Steve Blake and Justin Blake are the master plumbers. Tia Blake is president and office manager.
                    </p>
                  </div>
                </div>
                <p className="pt-3.5 border-t border-slate-100 text-xs font-semibold text-[#1B3147]">
                  Durham, North Carolina
                </p>
              </div>
            </StaggerItem>

            <StaggerItem className="h-full">
              <div className="h-full rounded-xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-[#B45309]/45 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B3147] flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-400">02</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#24282E]">Licensed &amp; insured</h3>
                    <p className="text-sm text-[#43464d] leading-relaxed">
                      Steve and Justin are licensed and insured master plumbers, with 50 years of combined experience.
                    </p>
                  </div>
                </div>
                <p className="pt-3.5 border-t border-slate-100 text-xs font-semibold text-[#1B3147]">
                  Licensed &amp; Insured
                </p>
              </div>
            </StaggerItem>

            <StaggerItem className="h-full">
              <div className="h-full rounded-xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-[#B45309]/45 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B3147] flex items-center justify-center">
                      <Award className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-400">03</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#24282E]">Trust and respect</h3>
                    <p className="text-sm text-[#43464d] leading-relaxed">
                      The office says trust, respect, responsibility, and reliability are what most meet a customer’s needs.
                    </p>
                  </div>
                </div>
                <p className="pt-3.5 border-t border-slate-100 text-xs font-semibold text-[#1B3147]">
                  How the work is done
                </p>
              </div>
            </StaggerItem>

            <StaggerItem className="h-full">
              <div className="h-full rounded-xl bg-white border border-slate-200 p-6 sm:p-7 flex flex-col justify-between gap-5 hover:border-[#B45309]/45 hover:-translate-y-1 hover:shadow-md transition-all duration-300 ease-out">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#1B3147] flex items-center justify-center">
                      <Zap className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-slate-400">04</span>
                  </div>
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#24282E]">Office hours, and emergencies</h3>
                    <p className="text-sm text-[#43464d] leading-relaxed">
                      Monday – Friday, 8:00 AM – 5:00 PM. 24-hour emergency service is for existing customers.
                    </p>
                  </div>
                </div>
                <p className="pt-3.5 border-t border-slate-100 text-xs font-semibold text-[#1B3147]">
                  Existing customers after hours
                </p>
              </div>
            </StaggerItem>
          </StaggerGroup>
        </div>
      </section>

      {/* Section 7: Service Areas Banner */}
      <section className="relative bg-[#1B3147] text-white overflow-hidden">
        <ResilientImage
          src={settings.serviceAreasImageUrl || IMAGE_ASSETS.serviceAreas}
          alt="Durham, North Carolina"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#1B3147]/92 via-[#1B3147]/80 to-[#1B3147]/65"
          aria-hidden="true"
        />
        <ScrollReveal className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-2 max-w-3xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {settings.serviceAreasHeadline}
            </h2>
            <p className="text-sm sm:text-base text-slate-200">{settings.serviceAreasSubheadline}</p>
          </div>
          <Link
            to="/service-areas"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white font-semibold text-sm shadow-md transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
          >
            <span>Explore all service areas</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </ScrollReveal>
      </section>

      {/* Section 8: Frequently Asked Questions */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#24282E] tracking-tight">
              Frequently Asked Questions
            </h2>
            <div className="mt-3 w-16 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
          </ScrollReveal>

          <ScrollReveal delay={0.05}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {homeFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="rounded-xl border border-slate-200 bg-[#F8F6F1] overflow-hidden border-l-[3px] border-l-[#B45309]/70">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-[#24282E] hover:bg-slate-100/70 transition-colors cursor-pointer"
                    >
                      <span className="text-base">{faq.question}</span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#43464d] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden border-t border-slate-200/70 bg-white"
                        >
                          <div className="px-6 pb-5 pt-3 text-sm text-[#43464d] leading-relaxed">
                            {faq.answer}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Section 9: Final Call to Action */}
      <section className="relative bg-[#1B3147] text-white overflow-hidden border-t border-slate-800">
        <ResilientImage
          src={IMAGE_ASSETS.cooling}
          alt="Call Blake Quality Plumbing"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#1B3147]/95 via-[#1B3147]/85 to-[#1B3147]/90"
          aria-hidden="true"
        />
        <ScrollReveal className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {settings.finalCtaHeadline}
            </h2>
            <p className="text-lg font-semibold text-[#B45309]">{settings.finalCtaSubheadline}</p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-4 w-full md:w-auto shrink-0">
            <a
              href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
              onClick={() => trackPhoneClick('bottom_cta')}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-7 py-2.5 sm:py-3.5 rounded-lg bg-[#B45309] hover:bg-white text-white hover:text-[#1B3147] font-semibold text-xs sm:text-base transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>Call {settings.phoneDisplay}</span>
            </a>
            <button
              type="button"
              onClick={() => openBookingModal({ source: 'bottom_cta' })}
              className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-6 py-2.5 sm:py-3.5 rounded-lg bg-transparent border-2 border-[#F8F6F1] hover:border-[#B45309] hover:bg-[#B45309]/10 text-white font-semibold text-xs sm:text-base transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F8F6F1] group-hover:text-[#B45309] transition-colors duration-200 shrink-0" aria-hidden="true" />
              <span>Book a Service</span>
            </button>
          </div>
        </ScrollReveal>
      </section>
    </>
  );
}
