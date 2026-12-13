import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import type {
  BlogPost,
  ContentPage,
  FaqItem,
  ServiceAreasData,
  ServiceItem,
  SiteSettings,
} from '../shared/types';
import {
  formatConciseHeroSubtitle,
  sanitizeHref,
} from '../shared/validators';
import { trackEmailClick, trackPhoneClick } from '../lib/analytics';
import { useBookingModal } from '../components/BookingModalContext';
import { ContactEnquiryForm } from '../components/ContactEnquiryForm';
import { ContactMessageForm } from '../components/ContactMessageForm';
import { HeroEntrance, ScrollReveal, StaggerGroup, StaggerItem } from '../components/MotionPrimitives';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';

function Breadcrumbs({ items }: { items: Array<{ label: string; to?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-blue-100/90 mb-2.5 sm:mb-3.5">
      <Link to="/" className="hover:text-white transition-colors">
        Home
      </Link>
      {items.map((item, idx) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <ChevronRight className="w-3.5 h-3.5 text-blue-200/70" aria-hidden="true" />
          {item.to && idx < items.length - 1 ? (
            <Link to={item.to} className="hover:text-white transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-white font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function PageHero({
  h1,
  subtitle,
  breadcrumbs,
  imageUrl,
  settings,
  defaultService,
}: {
  h1: string;
  subtitle: string;
  breadcrumbs: Array<{ label: string; to?: string }>;
  imageUrl: string;
  settings: SiteSettings;
  defaultService?: string;
}) {
  const { openBookingModal } = useBookingModal();
  const conciseSubtitle = formatConciseHeroSubtitle(subtitle);

  return (
    <section className="relative bg-[#111b7a] text-white overflow-hidden">
      <ResilientImage
        src={imageUrl}
        alt={h1}
        loading="eager"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-60 sm:opacity-70"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#1B3147]/78 via-[#1B3147]/52 to-[#1B3147]/28"
        aria-hidden="true"
      />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-14">
        <Breadcrumbs items={breadcrumbs} />
        <HeroEntrance className="max-w-3xl space-y-3">
          <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance">
            {h1}
          </h1>
          {conciseSubtitle && (
            <p className="text-sm sm:text-base text-blue-50/95 leading-snug max-w-2xl">
              {conciseSubtitle}
            </p>
          )}
          <div className="pt-2 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 max-w-md sm:max-w-none">
            <a
              href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
              onClick={() => trackPhoneClick('interior_hero')}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[#B45309] hover:bg-white text-white hover:text-[#1B3147] text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Call {settings.phoneDisplay}</span>
            </a>
            <button
              type="button"
              onClick={() => openBookingModal({ defaultService, source: 'interior_hero' })}
              className="group inline-flex items-center justify-center gap-1.5 sm:gap-2 min-h-[42px] px-3 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/15 text-white text-xs sm:text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#B45309] shrink-0" aria-hidden="true" />
              <span>Book a Service</span>
            </button>
          </div>
        </HeroEntrance>
      </div>
    </section>
  );
}

const OVERVIEW_SLUGS = ['/plumbing', '/heating-home', '/air-conditioning', '/electrical-home'];

export function ServicePageTemplate({
  service,
  allServices,
  faqs,
  settings,
}: {
  service: ServiceItem;
  allServices: ServiceItem[];
  faqs: FaqItem[];
  settings: SiteSettings;
}) {
  const { openBookingModal } = useBookingModal();
  const isOverview = OVERVIEW_SLUGS.includes(service.slug);
  const categoryLabel =
    service.category === 'plumbing'
      ? 'Plumbing'
      : service.category === 'heating'
        ? 'Heating'
        : service.category === 'cooling'
          ? 'Cooling'
          : 'Electrical';

  const categoryOverviewSlug =
    service.category === 'plumbing'
      ? '/plumbing'
      : service.category === 'heating'
        ? '/heating-home'
        : service.category === 'cooling'
          ? '/air-conditioning'
          : '/electrical-home';

  const siblingServices = allServices.filter(
    (s) => s.category === service.category && s.id !== service.id,
  );
  const relevantFaqs = faqs.filter(
    (f) => f.targetPage === service.category || f.targetPage === 'all',
  );

  const breadcrumbs = isOverview
    ? [{ label: service.name }]
    : [
        { label: categoryLabel, to: categoryOverviewSlug },
        { label: service.name },
      ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.metaDescription || service.shortDescription,
    provider: {
      '@type': 'HomeAndConstructionBusiness',
      name: settings.legalName,
      telephone: settings.phoneDisplay,
    },
    areaServed: ['Bucks County, PA', 'Montgomery County, PA', 'Southern Lehigh County, PA'],
  };

  const hasBlueSection = service.highlights.length > 0 || siblingServices.length > 0;

  return (
    <>
      <SeoHead
        title={service.metaTitle || `${service.name} | ${settings.brandName}`}
        description={service.metaDescription || service.shortDescription}
        path={service.slug}
        jsonLd={jsonLd}
      />

      <PageHero
        h1={service.name}
        subtitle={service.heroSubtitle || service.shortDescription}
        breadcrumbs={breadcrumbs}
        imageUrl={service.imageUrl}
        settings={settings}
        defaultService={service.name}
      />

      {/* White Band 1: Service Overview + Booking Sidebar */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-8 space-y-8">
            <ScrollReveal className="rounded-2xl overflow-hidden border border-slate-200 aspect-[16/9]">
              <ResilientImage
                src={service.imageUrl}
                alt={service.name}
                className="w-full h-full object-cover"
              />
            </ScrollReveal>

            <ScrollReveal delay={0.05} className="space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">
                How we help with {service.name}
              </h2>
              {service.bodyParagraphs.map((para, idx) => (
                <p key={idx} className="text-base text-[#43464d] leading-relaxed">
                  {para}
                </p>
              ))}
            </ScrollReveal>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 space-y-5">
              <h3 className="font-display text-xl font-bold text-[#24282E]">
                Book {service.name}
              </h3>
              <p className="text-sm text-[#43464d]">
                Call the office or complete the booking form. Durham requests are confirmed by the office before a visit is scheduled.
              </p>
              <a
                href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                onClick={() => trackPhoneClick('service_sidebar')}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#B45309] border border-transparent hover:bg-white hover:text-[#1B3147] hover:border-[#1B3147]/25 text-white font-semibold text-sm transition-all duration-200"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Call {settings.phoneDisplay}</span>
              </a>
              <ContactEnquiryForm
                defaultService={service.name}
                phoneDisplay={settings.phoneDisplay}
                phoneHref={settings.phoneHref}
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-[#24282E] font-semibold text-sm">
                <ShieldCheck className="w-5 h-5 text-[#1B3147]" aria-hidden="true" />
                <span>{settings.foundedStatement}</span>
              </div>
              <p className="text-xs text-[#43464d] leading-relaxed">
                Serving Durham and surrounding Triangle communities. Mailing address: PO Box 72279, Durham, NC 27722.
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* Royal Blue Band: What Is Included & Related Services */}
      {hasBlueSection && (
        <section className="py-12 sm:py-16 bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            {service.highlights.length > 0 && (
              <ScrollReveal className="rounded-2xl bg-white text-[#24282E] p-6 sm:p-8 shadow-lg space-y-5">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#24282E]">What Is Included</h2>
                  <div className="mt-2 w-12 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {service.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-[#32343a]">
                      <CheckCircle2 className="w-4 h-4 text-[#1B3147] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </ScrollReveal>
            )}

            {siblingServices.length > 0 && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      {isOverview ? `${categoryLabel} Services We Offer` : `More ${categoryLabel} Services`}
                    </h2>
                    <div className="mt-2 w-12 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
                  </div>
                  <button
                    type="button"
                    onClick={() => openBookingModal({ defaultService: service.name, source: 'service_blue_band' })}
                    className="group inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/15 text-white text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 self-start sm:self-auto cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                    <span>Book {categoryLabel} Service</span>
                  </button>
                </div>

                <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {siblingServices.map((sib) => (
                    <StaggerItem key={sib.id}>
                      <Link
                        to={sib.slug}
                        className="group h-full p-5 sm:p-6 rounded-xl bg-white text-[#24282E] border border-white/20 shadow-md hover:shadow-xl hover:-translate-y-1 hover:scale-[1.02] transition-all duration-300 ease-out flex flex-col justify-between gap-3"
                      >
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors">
                            {sib.name}
                          </h3>
                          <p className="mt-1.5 text-sm text-[#43464d]">{sib.shortDescription}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3147] group-hover:text-[#B45309] transition-colors">
                          <span>View service details</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                        </span>
                      </Link>
                    </StaggerItem>
                  ))}
                </StaggerGroup>
              </div>
            )}
          </div>
        </section>
      )}

      {/* White Band 2: Common Questions or Local Assurance Strip before Footer */}
      <section className="py-12 sm:py-14 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {relevantFaqs.length > 0 ? (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">Common Questions</h2>
                <div className="mt-2 w-12 h-1 bg-[#B45309] rounded-full" aria-hidden="true" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {relevantFaqs.map((faq) => (
                  <div key={faq.id} className="rounded-xl border border-slate-200 p-5 sm:p-6 bg-[#F8F6F1]">
                    <h3 className="font-semibold text-[#24282E]">{faq.question}</h3>
                    <p className="mt-2 text-sm text-[#43464d] leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#24282E]">
                  Ready to Schedule {service.name}?
                </h2>
                <p className="text-sm text-[#43464d]">
                  Call {settings.phoneDisplay} or request an appointment online with our local team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openBookingModal({ defaultService: service.name, source: 'service_bottom_cta' })}
                className="group inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/10 text-[#24282E] text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                <span>Book a Service</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export function StandardContentPageTemplate({
  page,
  settings,
  serviceAreas,
}: {
  page: ContentPage;
  settings: SiteSettings;
  serviceAreas: ServiceAreasData;
}) {
  const { openBookingModal } = useBookingModal();

  const primarySections =
    page.pageType === 'service_areas' ? page.bodySections : page.bodySections.slice(0, 1);
  const secondarySections =
    page.pageType === 'service_areas' ? [] : page.bodySections.slice(1);
  const hasLocationTowns = page.pageType === 'location' && Boolean(page.towns && page.towns.length > 0);
  const hasSecondaryBlueBand =
    page.pageType !== 'contact' &&
    page.pageType !== 'service_areas' &&
    (secondarySections.length > 0 || hasLocationTowns);

  return (
    <>
      <SeoHead
        title={page.metaTitle || `${page.title} | ${settings.brandName}`}
        description={page.metaDescription || page.heroSubtitle}
        path={page.slug}
      />

      <PageHero
        h1={page.h1}
        subtitle={page.heroSubtitle}
        breadcrumbs={[{ label: page.title }]}
        imageUrl={page.featuredImage}
        settings={settings}
      />

      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {page.pageType === 'contact' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <ScrollReveal className="lg:col-span-7">
                <div id="enquiry-form" className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-7 sm:p-9 shadow-xs">
                  <h2 className="font-display text-2xl font-bold text-[#24282E] mb-2">
                    Send Us an Email
                  </h2>
                  <p className="text-sm text-[#43464d] mb-6">
                    Have a question? Email the Durham office below, or call{' '}
                    <a
                      href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                      className="font-semibold text-[#B45309] hover:underline"
                    >
                      {settings.phoneDisplay}
                    </a>
                    .
                  </p>
                  <ContactMessageForm phoneDisplay={settings.phoneDisplay} phoneHref={settings.phoneHref} />
                </div>
              </ScrollReveal>

              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white p-7 space-y-5 shadow-md">
                  <h2 className="font-display text-2xl font-bold text-white">Direct Contact</h2>
                  <div className="space-y-4 text-sm text-blue-50">
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-white">Phone (Primary)</p>
                        <a
                          href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                          onClick={() => trackPhoneClick('contact_page_card')}
                          className="text-base font-bold text-[#B45309] hover:underline tabular-nums"
                        >
                          {settings.phoneDisplay}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Mail className="w-5 h-5 text-[#F8F6F1] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-white">Email</p>
                        <a
                          href={`mailto:${settings.email}`}
                          onClick={() => trackEmailClick('contact_page_card')}
                          className="text-sky-200 font-medium hover:text-white hover:underline"
                        >
                          {settings.email}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-white">Office Address</p>
                        <p className="text-blue-100">{settings.address}</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/15">
                    <button
                      type="button"
                      onClick={() => openBookingModal({ source: 'contact_page_card' })}
                      className="group w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/15 text-white text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Calendar className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
                      <span>Book a Service</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 space-y-2 text-sm text-[#43464d]">
                  <p className="font-semibold text-[#24282E]">{settings.foundedStatement}</p>
                  <p>
                    Serving residential and light commercial properties across Bucks, Montgomery, and Southern Lehigh Counties, PA.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
              <div className="lg:col-span-8 space-y-10">
                {primarySections.map((section, idx) => (
                  <div key={idx} className="space-y-4">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#24282E]">
                      {section.heading}
                    </h2>
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-base text-[#43464d] leading-relaxed">
                        {p}
                      </p>
                    ))}
                    {section.bullets && section.bullets.length > 0 && (
                      <ul className="space-y-2.5 pt-2">
                        {section.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2.5 text-sm text-[#32343a]">
                            <CheckCircle2 className="w-4 h-4 text-[#1B3147] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}

                {page.pageType === 'service_areas' && (
                  <div className="space-y-7">
                    {/* Two Royal Blue Service Area Cards */}
                    <div
                      data-testid="service-area-blue-card-1"
                      className="rounded-2xl bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white p-6 sm:p-8 shadow-md space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
                        <h2 className="font-display text-2xl font-bold text-white">Durham</h2>
                        <span className="text-xs font-semibold text-blue-100 tabular-nums">
                          {serviceAreas.bucks.length} communities
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-2.5 text-sm text-blue-50">
                        {serviceAreas.bucks.map((t) => (
                          <span key={t}>{t}</span>
                        ))}
                      </div>
                    </div>

                    <div
                      data-testid="service-area-blue-card-2"
                      className="rounded-2xl bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white p-6 sm:p-8 shadow-md space-y-6"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
                          <h2 className="font-display text-2xl font-bold text-white">
                            The surrounding Triangle
                          </h2>
                          <span className="text-xs font-semibold text-blue-100 tabular-nums">
                            {serviceAreas.montgomery.length + serviceAreas.southernLehigh.length} communities
                          </span>
                        </div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                          How to confirm an address
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-2.5 text-sm text-blue-50">
                          {serviceAreas.montgomery.map((t) => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-white/15 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                          Existing customers
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-2.5 text-sm text-blue-50">
                          {serviceAreas.southernLehigh.map((t) => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8F6F1] border border-slate-200 p-5 sm:p-6 space-y-2.5">
                      <h3 className="text-sm font-semibold text-[#24282E]">Services</h3>
                      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                        <Link to="/plumbing" className="text-[#1B3147] hover:text-[#B45309] hover:underline font-semibold transition-colors">Residential & commercial</Link>
                        <Link to="/water-heaters" className="text-[#1B3147] hover:text-[#B45309] hover:underline font-semibold transition-colors">Water heaters</Link>
                        <Link to="/sewer-drain" className="text-[#1B3147] hover:text-[#B45309] hover:underline font-semibold transition-colors">Sewer & drains</Link>
                        <Link to="/blog" className="text-[#1B3147] hover:text-[#B45309] hover:underline font-semibold transition-colors">Money-saving tips</Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <aside className="lg:col-span-4 space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 space-y-4">
                  <h3 className="font-display text-xl font-bold text-[#24282E]">Need Service Today?</h3>
                  <p className="text-sm text-[#43464d]">
                    Speak directly with our local office or schedule service online in two quick steps.
                  </p>
                  <a
                    href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                    onClick={() => trackPhoneClick('content_sidebar')}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#B45309] border border-transparent hover:bg-white hover:text-[#1B3147] hover:border-[#1B3147]/25 text-white font-semibold text-sm transition-all duration-200"
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>Call {settings.phoneDisplay}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openBookingModal({ defaultService: page.h1, source: 'content_sidebar' })}
                    className="group w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-transparent border-2 border-[#F8F6F1] hover:border-[#B45309] hover:bg-[#B45309]/10 text-[#1B3147] hover:text-[#24282E] font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#1B3147] group-hover:text-[#B45309] transition-colors duration-200" aria-hidden="true" />
                    <span>Book a Service</span>
                  </button>
                </div>
              </aside>
            </div>
          )}
        </div>
      </section>

      {/* Balanced Royal Blue Band + White Spacer Band for Multi-Section & Location Pages */}
      {hasSecondaryBlueBand && (
        <>
          <section className="py-12 sm:py-16 bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              {secondarySections.length > 0 && (
                <div
                  className={`grid grid-cols-1 gap-6 ${
                    secondarySections.length > 1 ? 'md:grid-cols-2' : ''
                  }`}
                >
                  {secondarySections.map((section, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl bg-white text-[#24282E] p-6 sm:p-7 shadow-lg space-y-3"
                    >
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#24282E]">
                        {section.heading}
                      </h2>
                      {section.paragraphs.map((p, pIdx) => (
                        <p key={pIdx} className="text-sm sm:text-base text-[#43464d] leading-relaxed">
                          {p}
                        </p>
                      ))}
                      {section.bullets && section.bullets.length > 0 && (
                        <ul className="space-y-2 pt-1">
                          {section.bullets.map((b) => (
                            <li key={b} className="flex items-start gap-2.5 text-sm text-[#32343a]">
                              <CheckCircle2 className="w-4 h-4 text-[#1B3147] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {hasLocationTowns && page.towns && (
                <div className="rounded-2xl bg-white/12 border border-white/20 p-6 sm:p-8 space-y-4">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Nearby {page.county || 'Local'} Communities Served
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {page.towns.map((town) => (
                      <span
                        key={town}
                        className="text-sm font-medium text-[#24282E] bg-white rounded-lg px-3 py-1.5 shadow-xs"
                      >
                        {town}, PA
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="py-10 sm:py-12 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                <div className="space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#24282E]">
                    Trusted Local Care Since {settings.foundedYear}
                  </h2>
                  <p className="text-sm text-[#43464d]">
                    Call {settings.phoneDisplay} or book service online across Bucks, Montgomery, and Southern Lehigh Counties.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3 w-full md:w-auto shrink-0">
                  <a
                    href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                    onClick={() => trackPhoneClick('content_bottom_cta')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-[#B45309] border border-transparent hover:bg-white hover:text-[#1B3147] hover:border-[#1B3147]/25 text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200"
                  >
                    <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>Call Now</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => openBookingModal({ defaultService: page.h1, source: 'content_bottom_cta' })}
                    className="group inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-transparent border-2 border-[#F8F6F1] hover:border-[#B45309] hover:bg-[#B45309]/10 text-[#1B3147] hover:text-[#24282E] text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#1B3147] group-hover:text-[#B45309] transition-colors duration-200 shrink-0" aria-hidden="true" />
                    <span>Book a Service</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export function BlogIndexTemplate({
  posts,
  settings,
  page,
}: {
  posts: BlogPost[];
  settings: SiteSettings;
  page?: ContentPage | null;
}) {
  const { openBookingModal } = useBookingModal();
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const categories = ['All', ...Array.from(new Set(posts.map((p) => p.category)))];
  const filtered = categoryFilter === 'All' ? posts : posts.filter((p) => p.category === categoryFilter);

  return (
    <>
      <SeoHead
        title={page?.metaTitle || `Home Care Blog & Tips | ${settings.brandName}`}
        description={
          page?.metaDescription ||
          'Money-saving plumbing tips from Blake Quality Plumbing Service, Inc. in Durham, NC.'
        }
        path="/blog"
      />

      <PageHero
        h1={page?.h1 || 'Home Care Tips & Advice'}
        subtitle={page?.heroSubtitle || 'Practical money-saving notes from the Durham office.'}
        breadcrumbs={[{ label: 'Blog' }]}
        imageUrl={page?.featuredImage || settings.serviceAreasImageUrl}
        settings={settings}
      />

      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#1B3147] text-white'
                    : 'bg-slate-100 text-[#32343a] hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filtered.map((post) => (
              <StaggerItem key={post.id}>
                <Link
                  to={post.slug}
                  className="group h-full rounded-2xl border border-slate-200 overflow-hidden bg-white hover:border-[#1B3147] hover:shadow-md hover:-translate-y-1 hover:scale-[1.02] transition-all duration-300 ease-out flex flex-col"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    <ResilientImage
                      src={post.featuredImage}
                      alt={post.imageAlt || post.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-[#43464d]">
                        <span className="font-semibold text-[#1B3147]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{post.publishedAt}</span>
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#24282E] group-hover:text-[#B45309] transition-colors leading-snug">
                        {post.title}
                      </h2>
                      <p className="text-sm text-[#43464d] leading-relaxed">{post.excerpt}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B3147] group-hover:text-[#B45309] transition-colors">
                      <span>Read article</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>

          <div className="rounded-2xl bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white p-7 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Need a Technician for a Home Repair or Tune-Up?
              </h2>
              <p className="text-sm text-blue-100 mt-1">
                Book online in two steps or call {settings.phoneDisplay}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openBookingModal({ source: 'blog_index_cta' })}
              className="group inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/15 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>Book a Service</span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

export function BlogPostTemplate({
  post,
  allPosts,
  settings,
}: {
  post: BlogPost;
  allPosts: BlogPost[];
  settings: SiteSettings;
}) {
  const { openBookingModal } = useBookingModal();
  const related = allPosts.filter((p) => p.id !== post.id).slice(0, 3);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.seoDescription || post.excerpt,
    datePublished: post.publishedAt,
    author: {
      '@type': 'Organization',
      name: settings.brandName,
    },
  };

  return (
    <>
      <SeoHead
        title={post.seoTitle || `${post.title} | ${settings.brandName}`}
        description={post.seoDescription || post.excerpt}
        path={post.slug}
        jsonLd={jsonLd}
      />

      <PageHero
        h1={post.title}
        subtitle={`${post.category} · Published ${post.publishedAt}`}
        breadcrumbs={[{ label: 'Blog', to: '/blog' }, { label: post.title }]}
        imageUrl={post.featuredImage}
        settings={settings}
      />

      <article className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 aspect-[16/9]">
              <ResilientImage
                src={post.featuredImage}
                alt={post.imageAlt || post.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="space-y-5">
              {post.body.map((paragraph, idx) => (
                <p key={idx} className="text-base sm:text-lg text-[#32343a] leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="mt-10 rounded-2xl bg-gradient-to-br from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Need Help With This Issue at Home?
                </h2>
                <p className="text-sm text-blue-100 mt-1">
                  Call {settings.phoneDisplay} or request service with our local team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openBookingModal({ defaultService: post.category, source: 'blog_post_cta' })}
                className="group inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-transparent border-2 border-[#B45309] hover:bg-[#B45309]/15 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                <span>Book a Service</span>
              </button>
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-[#F8F6F1] p-6 space-y-4">
              <h3 className="font-display text-lg font-bold text-[#24282E]">More Home Care Articles</h3>
              <div className="divide-y divide-slate-200">
                {related.map((item) => (
                  <Link key={item.id} to={item.slug} className="block py-3 group">
                    <p className="text-xs text-[#1B3147] font-semibold">{item.category}</p>
                    <p className="text-sm font-semibold text-[#24282E] group-hover:text-[#B45309] mt-0.5">
                      {item.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </article>
    </>
  );
}
