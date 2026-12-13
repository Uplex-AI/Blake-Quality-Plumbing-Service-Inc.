export interface GoogleReview {
  id: string;
  reviewerName: string;
  initials: string;
  rating: number;
  relativeTime: string;
  quote: string;
  serviceLabel: string;
}

/** Quotes published on blakequalityplumbing.com. No names were published with them. */
export const GOOGLE_REVIEWS: GoogleReview[] = [
  {
    id: 'quote-home',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'Respect',
    quote: 'You are the only contractor that has respected my home...and me.',
  },
  {
    id: 'quote-smile',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'The office',
    quote: "It's so nice to hear a smile at the other end of the phone line.",
  },
  {
    id: 'quote-finances',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'The office',
    quote: 'Thank you for working with me and my disorganized finances.',
  },
  {
    id: 'quote-help',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'Service',
    quote: "I don't know what I'd do without you to help me.",
  },
  {
    id: 'quote-knowledge',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'Craft',
    quote: 'Very impressive and knowledgeable.',
  },
  {
    id: 'quote-thanks',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'Service',
    quote: 'Thank you for everything!',
  },
  {
    id: 'quote-new-year',
    reviewerName: 'Customer note',
    initials: '“',
    rating: 0,
    relativeTime: 'Published by the company',
    serviceLabel: 'Emergency',
    quote: "He showed up on New Year's Day to fix my problem!",
  },
];
