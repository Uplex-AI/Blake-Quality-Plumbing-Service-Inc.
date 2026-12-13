import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Phone, X } from 'lucide-react';
import type { SiteSettings } from '../shared/types';
import { sanitizeHref } from '../shared/validators';
import { trackCtaClick, trackPhoneClick } from '../lib/analytics';
import { ContactEnquiryForm } from './ContactEnquiryForm';

interface OpenBookingOptions {
  defaultService?: string;
  source?: string;
}

interface BookingModalContextValue {
  openBookingModal: (options?: OpenBookingOptions) => void;
  closeBookingModal: () => void;
  isOpen: boolean;
}

const BookingModalContext = createContext<BookingModalContextValue>({
  openBookingModal: () => {},
  closeBookingModal: () => {},
  isOpen: false,
});

export function useBookingModal() {
  return useContext(BookingModalContext);
}

export function BookingModalProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [defaultService, setDefaultService] = useState('');
  const [sessionKey, setSessionKey] = useState(0);

  const openBookingModal = useCallback((options?: OpenBookingOptions) => {
    setDefaultService(options?.defaultService ?? '');
    setSessionKey((prev) => prev + 1);
    setIsOpen(true);
    trackCtaClick('Book a Service', options?.source || 'booking_modal');
  }, []);

  const closeBookingModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <BookingModalContext.Provider value={{ openBookingModal, closeBookingModal, isOpen }}>
      {children}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              onClick={closeBookingModal}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[3px]"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="booking-modal-title"
              data-testid="booking-modal"
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 w-full max-w-2xl max-h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="bg-gradient-to-r from-[#1B3147] via-[#1B3147] to-[#1B3147] text-white px-5 sm:px-7 py-4 flex items-center justify-between gap-4 shrink-0">
                <div>
                  <h2 id="booking-modal-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                    Book a Service
                  </h2>
                  <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                    Tell us what you need and we will call you back.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={sanitizeHref(settings.phoneHref, 'tel:2154957443')}
                    onClick={() => trackPhoneClick('booking_modal')}
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-semibold transition-colors tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{settings.phoneDisplay}</span>
                  </a>
                  <button
                    type="button"
                    onClick={closeBookingModal}
                    aria-label="Close Book a Service popup"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/12 hover:bg-white/22 text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-7 overflow-y-auto">
                <ContactEnquiryForm
                  key={sessionKey}
                  defaultService={defaultService}
                  phoneDisplay={settings.phoneDisplay}
                  phoneHref={settings.phoneHref}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </BookingModalContext.Provider>
  );
}
