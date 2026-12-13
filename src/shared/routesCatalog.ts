import type {
  BlogPost,
  ContentPage,
  FaqItem,
  PromotionItem,
  ServiceAreasData,
  ServiceItem,
  SiteSettings,
} from './types';

const POSTER = '/assets/blake-quality-plumbing/hero-poster.jpg';
const STAMP = '2026-12-11T00:00:00.000Z';

export const IMAGE_ASSETS = {
  heroTeam: POSTER,
  plumbing: POSTER,
  heating: POSTER,
  cooling: POSTER,
  electrical: POSTER,
  serviceAreas: POSTER,
  teamVan: POSTER,
} as const;

export const ALL_CAPTURED_ROUTES: readonly string[] = [
  '/about-us',
  '/contact-us',
  '/blog',
  '/service-areas',
  '/plumbing',
  '/water-heaters',
  '/sewer-drain',
  '/gas-lines',
  '/repiping',
  '/backflow',
  '/kitchen-bath',
];

export const INITIAL_SITE_SETTINGS: SiteSettings = {
  brandName: 'Blake Quality Plumbing',
  legalName: 'Blake Quality Plumbing Service, Inc.',
  phoneDisplay: '(919) 383-2483',
  phoneHref: 'tel:+19193832483',
  email: 'blakequalityplumbing@yahoo.com',
  address: 'PO Box 72279, Durham, NC 27722',
  foundedYear: 0,
  founderName: 'Steve Blake',
  foundedStatement: '50 years of combined experience',
  googleRating: '',
  googleReviewCount: 0,
  googleReviewsUrl: '',
  reviewsVerificationNote: 'Customer notes are quoted from the company site. No star rating is published.',
  openingHoursNote: 'Monday – Friday, 8:00 AM – 5:00 PM. 24-hour emergency service is available for existing customers.',
  facebookUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  yelpUrl: '',
  heroHeadline: 'Your home, treated with respect.',
  heroHeadlineAccent: 'Durham master plumbers.',
  heroSupportingText:
    'Blake Quality Plumbing Service, Inc. is Steve Blake and Justin Blake, master plumbers, with Tia Blake running the office. Licensed and insured, for Durham homes, small businesses, and the surrounding Triangle.',
  heroImageUrl: POSTER,
  heroPrimaryCtaLabel: 'Call Now',
  heroSecondaryCtaLabel: 'Book a Service',
  introHeading: 'A family team in the field and in the office.',
  introBody:
    'We are a full-service plumbing contractor with a combined 50 years of experience. Trust, respect, responsibility, and reliability are what most meet a customer’s needs. We are licensed and insured.',
  introYoutubeId: '',
  introVideoTitle: 'Residential water heater service',
  serviceAreasHeadline: 'Serving Durham and surrounding Triangle communities',
  serviceAreasSubheadline: 'Mailing address: PO Box 72279, Durham, NC 27722. Call to confirm we cover your address.',
  serviceAreasImageUrl: POSTER,
  serviceAreasVerificationNote: 'The company publishes Durham and the surrounding Triangle, not a town-by-town guarantee.',
  finalCtaHeadline: 'Tell us what the house is doing.',
  finalCtaSubheadline: 'Call the office or send a request. A request is not a scheduled visit until we confirm it.',
  whatsappNumber: '',
  paviorTeamId: '',
  paviorEnabled: false,
  ga4MeasurementId: '',
};

export const SERVICE_AREAS_DATA: ServiceAreasData = {
  bucks: ['Durham'],
  montgomery: ['Surrounding Triangle communities — call to confirm your address'],
  southernLehigh: ['Existing customers: 24-hour emergency service'],
};

function service(partial: Omit<ServiceItem, 'updatedAt' | 'updatedBy' | 'imageUrl' | 'ctaLabel' | 'ctaHref'> & Partial<ServiceItem>): ServiceItem {
  return {
    imageUrl: POSTER,
    ctaLabel: 'Request service',
    ctaHref: '/contact-us#enquiry-form',
    updatedAt: STAMP,
    updatedBy: 'Tia Blake',
    ...partial,
  };
}

export const INITIAL_SERVICES: ServiceItem[] = [
  service({
    id: 'svc-plumbing',
    slug: '/plumbing',
    category: 'plumbing',
    name: 'Residential & Commercial Plumbing',
    shortDescription: 'Installation, repair, and maintenance for homes and commercial properties.',
    heroSubtitle: 'Commercial and residential plumbing installation, repair, and maintenance.',
    highlights: ['Homes and commercial properties', 'Installation, repair, and maintenance', 'Office hours Monday–Friday'],
    bodyParagraphs: [
      'Commercial and residential plumbing installation, repair, and maintenance.',
      'Describe the fixture, the line, or what the building is doing. Steve or Justin can look at the work, and Tia will help you get a time during office hours.',
    ],
    sortOrder: 1,
    isFeatured: true,
    isPublished: true,
    metaTitle: 'Residential & Commercial Plumbing | Blake Quality Plumbing',
    metaDescription: 'Plumbing installation, repair, and maintenance for Durham homes and small businesses. Call (919) 383-2483.',
  }),
  service({
    id: 'svc-heaters',
    slug: '/water-heaters',
    category: 'heating',
    name: 'Electric, Gas & Tankless Water Heaters',
    shortDescription: 'Installation, repair, and replacement of electric, gas, and tankless water heaters.',
    heroSubtitle: 'Electric, gas, and tankless water heater installation, repair, and replacement.',
    highlights: ['Electric, gas, and tankless', 'Installation, repair, and replacement'],
    bodyParagraphs: [
      'Electric, gas, and tankless water heater installation, repair, and replacement.',
      'Tell us the fuel type if you know it, what the water is doing, and any code on a tankless unit.',
    ],
    sortOrder: 2,
    isFeatured: true,
    isPublished: true,
    metaTitle: 'Water Heaters | Blake Quality Plumbing',
    metaDescription: 'Electric, gas, and tankless water heater installation, repair, and replacement in Durham, NC.',
  }),
  service({
    id: 'svc-drains',
    slug: '/sewer-drain',
    category: 'cooling',
    name: 'Sewer & Drain Cleaning',
    shortDescription: 'Sewer cleaning and drain cleaning.',
    heroSubtitle: 'Sewer cleaning and drain cleaning for homes and commercial properties.',
    highlights: ['Sewer cleaning', 'Drain cleaning'],
    bodyParagraphs: [
      'Sewer cleaning and drain cleaning.',
      'If one fixture is slow, say which one. If several fixtures are backing up, stop running more water and call. Vinegar and baking soda tips are on the tips page. They do not clear a clog that has already formed.',
    ],
    sortOrder: 3,
    isFeatured: true,
    isPublished: true,
    metaTitle: 'Sewer & Drain Cleaning | Blake Quality Plumbing',
    metaDescription: 'Sewer and drain cleaning for Durham and surrounding Triangle communities.',
  }),
  service({
    id: 'svc-gas',
    slug: '/gas-lines',
    category: 'electrical',
    name: 'Gas Lines, Backflow & Remodeling',
    shortDescription: 'Gas line installation and repair, backflow preventers, and kitchen and bath remodeling.',
    heroSubtitle: 'Gas lines, backflow preventer work, and kitchen and bath remodeling.',
    highlights: ['Gas line installation and repair', 'Backflow installation, testing, repair, and replacement', 'Kitchen and bath remodeling'],
    bodyParagraphs: [
      'Gas line installation and repair. If you smell gas, leave the building and contact your gas utility before calling a plumber.',
      'Backflow preventer installation, testing, repair, and replacement. In October, remove an above-ground preventer so it does not freeze.',
      'Kitchen and bath remodeling. Settle the plumbing layout before fixtures are purchased.',
    ],
    sortOrder: 4,
    isFeatured: true,
    isPublished: true,
    metaTitle: 'Gas Lines, Backflow & Remodeling | Blake Quality Plumbing',
    metaDescription: 'Gas lines, backflow preventers, and kitchen and bath remodeling from Blake Quality Plumbing in Durham, NC.',
  }),
  service({
    id: 'svc-repipe',
    slug: '/repiping',
    category: 'plumbing',
    name: 'Repiping',
    shortDescription: 'Repiping when supply lines are failing or a repair is no longer the right scope.',
    heroSubtitle: 'Repiping for homes where the supply lines are failing.',
    highlights: ['Ask which portions are included before work begins'],
    bodyParagraphs: ['Repiping for homes where the supply lines are failing, restricted, or past a sensible repair.'],
    sortOrder: 5,
    isFeatured: false,
    isPublished: true,
    metaTitle: 'Repiping | Blake Quality Plumbing',
    metaDescription: 'Repiping for Durham homes. Ask which portions of the piping are included before work begins.',
  }),
  service({
    id: 'svc-backflow',
    slug: '/backflow',
    category: 'plumbing',
    name: 'Backflow Preventers',
    shortDescription: 'Installation, testing, repair, and replacement.',
    heroSubtitle: 'Backflow preventer installation, testing, repair, and replacement.',
    highlights: ['October removal for above-ground devices'],
    bodyParagraphs: [
      'Backflow preventer installation, testing, repair, and replacement.',
      'In October, an above-ground backflow preventer should be removed so it does not freeze and break. Store it in the garage or a closet until spring.',
    ],
    sortOrder: 6,
    isFeatured: false,
    isPublished: true,
    metaTitle: 'Backflow Preventers | Blake Quality Plumbing',
    metaDescription: 'Backflow preventer installation, testing, repair, and replacement in Durham, NC.',
  }),
  service({
    id: 'svc-remodel',
    slug: '/kitchen-bath',
    category: 'plumbing',
    name: 'Kitchen & Bath Remodeling',
    shortDescription: 'Plumbing for kitchen and bath remodeling.',
    heroSubtitle: 'Kitchen and bath remodeling.',
    highlights: ['Confirm the layout before you buy fixtures'],
    bodyParagraphs: ['Kitchen and bath remodeling. The plumbing layout should be settled before fixtures are purchased.'],
    sortOrder: 7,
    isFeatured: false,
    isPublished: true,
    metaTitle: 'Kitchen & Bath Remodeling | Blake Quality Plumbing',
    metaDescription: 'Kitchen and bath remodeling plumbing from Blake Quality Plumbing Service, Inc.',
  }),
];

function page(partial: Omit<ContentPage, 'updatedAt' | 'updatedBy' | 'featuredImage' | 'isPublished'> & Partial<ContentPage>): ContentPage {
  return {
    featuredImage: POSTER,
    isPublished: true,
    updatedAt: STAMP,
    updatedBy: 'Tia Blake',
    ...partial,
  };
}

export const INITIAL_CONTENT_PAGES: ContentPage[] = [
  page({
    id: 'page-about',
    slug: '/about-us',
    pageType: 'about',
    title: 'About',
    h1: 'A family team in the field and in the office.',
    heroSubtitle: 'Steve Blake and Justin Blake, master plumbers. Tia Blake, president and office manager.',
    bodySections: [
      {
        heading: 'Who we are',
        paragraphs: [
          'We are a full-service plumbing contractor with a combined 50 years of experience.',
          'Our experiences in the field and in the office have taught us that trust, respect, responsibility and reliability are what most meet a customer’s needs. We are licensed and insured.',
          'Our company is based on the belief that our customers’ needs are of the utmost importance. As a result, a high percentage of our business is from repeat customers and referrals.',
          'We would welcome the opportunity to earn your trust and deliver quality service.',
        ],
      },
    ],
    metaTitle: 'About | Blake Quality Plumbing Service, Inc.',
    metaDescription: 'Steve Blake and Justin Blake are master plumbers. Tia Blake is president and office manager. Durham, NC.',
  }),
  page({
    id: 'page-contact',
    slug: '/contact-us',
    pageType: 'contact',
    title: 'Contact',
    h1: 'Call, or write the office.',
    heroSubtitle: 'Monday – Friday, 8:00 AM – 5:00 PM. Emergency service for existing customers.',
    bodySections: [
      {
        heading: 'Office',
        paragraphs: [
          'Phone: (919) 383-2483',
          'Email: blakequalityplumbing@yahoo.com',
          'Mailing address: PO Box 72279, Durham, NC 27722',
          'A website request confirms that the office received your message. It becomes a scheduled visit only after the office confirms it.',
        ],
      },
    ],
    metaTitle: 'Contact | Blake Quality Plumbing',
    metaDescription: 'Call Blake Quality Plumbing at (919) 383-2483 or send a service request. Durham, NC.',
  }),
  page({
    id: 'page-areas',
    slug: '/service-areas',
    pageType: 'service_areas',
    title: 'Service area',
    h1: 'Durham and the surrounding Triangle',
    heroSubtitle: 'Based in Durham, North Carolina. Call if you want your address confirmed before you schedule.',
    bodySections: [
      {
        heading: 'Where the work is',
        paragraphs: [
          'Blake Quality Plumbing Service, Inc. serves Durham and surrounding Triangle communities.',
          'The published mailing address is PO Box 72279, Durham, NC 27722. That is a post office box, not a showroom.',
        ],
      },
    ],
    metaTitle: 'Service Area | Blake Quality Plumbing',
    metaDescription: 'Plumbing service for Durham and surrounding Triangle communities.',
  }),
  page({
    id: 'page-blog',
    slug: '/blog',
    pageType: 'blog_index',
    title: 'Money-saving plumbing tips',
    h1: 'Money-saving plumbing tips',
    heroSubtitle: 'Practical notes the company already gives its customers.',
    bodySections: [],
    metaTitle: 'Money-saving plumbing tips | Blake Quality Plumbing',
    metaDescription: 'Freeze protection, backflow winterizing, baking soda, and vinegar tips from Blake Quality Plumbing.',
  }),
];

function tip(id: string, slug: string, title: string, body: string): BlogPost {
  return {
    id,
    slug,
    title,
    excerpt: body.slice(0, 140),
    body: [body],
    category: 'Money-saving tips',
    featuredImage: POSTER,
    imageAlt: title,
    seoTitle: `${title} | Blake Quality Plumbing`,
    seoDescription: body.slice(0, 150),
    publishedAt: STAMP,
    isPublished: true,
    updatedAt: STAMP,
    updatedBy: 'Tia Blake',
  };
}

export const INITIAL_BLOG_POSTS: BlogPost[] = [
  tip('tip-freeze', '/post/keep-pipes-from-freezing', 'Keep pipes from freezing', 'Opening the cabinet doors on exterior walls and closing the crawlspace vents can keep your pipes from freezing during the Winter.'),
  tip('tip-backflow', '/post/winterize-a-backflow-preventer', 'Winterize an above-ground backflow preventer', 'In October, your above-ground backflow (cross-connection) preventer should be removed to prevent the possibility of it freezing and breaking during the Winter months. Just store it in the garage or in a closet until the Spring. If you prefer to remove it yourself, we can send instructions to you via email or you can schedule a time for us to remove it for you.'),
  tip('tip-soda', '/post/freshen-drains-with-baking-soda', 'Freshen drains with old baking soda', 'Replacing the baking soda in your refrigerator? Pour the old baking soda down your kitchen and bathroom drains to help them smell fresher.'),
  tip('tip-vinegar', '/post/use-vinegar-before-a-clog', 'Use vinegar before a clog starts', 'Vinegar is a mild acid and is a safer way to help keep drains clear. It won\'t clear clogs, but it is a very good preventive measure before a clog starts. A cup per month in each drain will usually get the job done.'),
];

export const INITIAL_FAQS: FaqItem[] = [
  { id: 'faq-hours', question: 'What are your hours?', answer: 'Monday – Friday, 8:00 AM – 5:00 PM. 24-hour emergency service is available for existing customers.', targetPage: 'home', sortOrder: 1, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
  { id: 'faq-who', question: 'Who is on the team?', answer: 'Steve Blake and Justin Blake are master plumbers. Tia Blake is president and office manager. The company has a combined 50 years of experience and is licensed and insured.', targetPage: 'home', sortOrder: 2, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
  { id: 'faq-where', question: 'Where are you located?', answer: 'The mailing address is PO Box 72279, Durham, NC 27722. The company serves Durham and surrounding Triangle communities.', targetPage: 'home', sortOrder: 3, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
  { id: 'faq-request', question: 'Does a website request schedule the visit?', answer: 'No. Sending a request confirms that the office received your message. The visit is scheduled when the office confirms it.', targetPage: 'home', sortOrder: 4, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
  { id: 'faq-services', question: 'What work do you take on?', answer: 'Residential and commercial plumbing; repiping; sewer and drain cleaning; electric, gas, and tankless water heaters; gas lines; backflow preventers; and kitchen and bath remodeling.', targetPage: 'all', sortOrder: 5, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
  { id: 'faq-backflow', question: 'What should I do with an above-ground backflow preventer in the fall?', answer: 'In October, remove it so it does not freeze, and store it until spring. The office can email instructions or schedule the removal.', targetPage: 'home', sortOrder: 6, isPublished: true, updatedAt: STAMP, updatedBy: 'Tia Blake' },
];

export const INITIAL_PROMOTION: PromotionItem = {
  id: 'promo-none',
  title: '',
  summary: '',
  ctaLabel: 'Book a Service',
  ctaHref: '/contact-us',
  imageUrl: '',
  isActive: false,
  updatedAt: STAMP,
  updatedBy: 'Tia Blake',
};
