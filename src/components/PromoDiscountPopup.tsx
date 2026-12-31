import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PromoPopupConfig } from '../types/store';
import {
  DEFAULT_PROMO_POPUP_IMAGE,
  PROMO_POPUP_SESSION_KEY,
  isPromoPopupEligibleNow,
} from '../data/defaultPromoPopup';
import { SmartImage } from './SmartImage';
import { ATELIER_EASE } from './AtelierMotion';

interface PromoDiscountPopupProps {
  config: PromoPopupConfig;
  onNavigate: (path: string) => void;
  /** Used inside Admin Preview to open immediately ignoring sessionStorage & schedule */
  forceOpen?: boolean;
  onForceClose?: () => void;
}

function readDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(PROMO_POPUP_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(): void {
  try {
    window.sessionStorage.setItem(PROMO_POPUP_SESSION_KEY, '1');
  } catch {
    // Ignore storage quota/privacy restrictions
  }
}

export const PromoDiscountPopup: React.FC<PromoDiscountPopupProps> = ({
  config,
  onNavigate,
  forceOpen = false,
  onForceClose,
}) => {
  const [open, setOpen] = useState(forceOpen);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    if (!isPromoPopupEligibleNow(config) || readDismissed()) {
      setOpen(false);
      return;
    }
    const delayMs = Math.max(0, Math.min(30, Number(config.delaySeconds ?? 2))) * 1000;
    const timer = window.setTimeout(() => {
      if (!readDismissed() && isPromoPopupEligibleNow(config)) {
        setOpen(true);
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [config, forceOpen]);

  const dismiss = useCallback(() => {
    if (!forceOpen) {
      writeDismissed();
    }
    setOpen(false);
    onForceClose?.();
  }, [forceOpen, onForceClose]);

  // Focus management, Escape key handler & body scroll lock
  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open, dismiss]);

  const handleCtaClick = () => {
    const rawTarget = (config.ctaUrl || '/shop').trim();
    dismiss();
    if (/^https?:\/\//i.test(rawTarget)) {
      window.location.assign(rawTarget);
      return;
    }
    const normalized = rawTarget.replace(/^#/, '');
    onNavigate(normalized.startsWith('/') ? normalized : `/${normalized}`);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-popup-heading"
          aria-describedby="promo-popup-desc"
        >
          {/* Dark translucent overlay — clicking outside closes the popup */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: ATELIER_EASE }}
            onClick={dismiss}
            aria-hidden="true"
            className="absolute inset-0 bg-[#120D0A]/65 backdrop-blur-[3px]"
          />

          {/* Luxury Fashion Campaign Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.36, ease: ATELIER_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[780px] rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#B89352]/45 shadow-[0_32px_80px_-20px_rgba(12,8,6,0.65)] grid grid-cols-1 md:grid-cols-12 max-h-[90vh]"
          >
            {/* Close Button */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={dismiss}
              aria-label="Close promotional offer"
              className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-[#FAF7F2]/92 text-[#1B1411] border border-[#B89352]/40 shadow-md flex items-center justify-center hover:bg-[#1B1411] hover:text-[#FAF7F2] hover:border-[#1B1411] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left Editorial Fashion Photography */}
            <div className="relative md:col-span-6 h-56 sm:h-64 md:h-auto md:min-h-[460px] bg-[#2C1E18] overflow-hidden">
              <SmartImage
                src={config.imageUrl || DEFAULT_PROMO_POPUP_IMAGE}
                alt="StylesIndia festive couture campaign portrait featuring an Indian fashion model in ivory and gold embroidered ethnic wear"
                fallbackTitle="StylesIndia Festive Offer"
                className="w-full h-full object-cover object-[50%_18%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#140E0B]/55 via-transparent to-[#140E0B]/15"
              />
              <div className="hidden md:block absolute bottom-4 left-5 right-5 text-[#FAF7F2]/95">
                <p className="font-serif text-lg tracking-wide leading-tight">StylesIndia</p>
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#E6DCCE]/85 mt-0.5">
                  Heritage Couture Atelier
                </p>
              </div>
            </div>

            {/* Right Promotional Copy & CTA */}
            <div className="md:col-span-6 px-6 py-7 sm:px-9 sm:py-10 flex flex-col justify-center items-center text-center bg-gradient-to-b from-[#FAF7F2] via-[#F6F0E6] to-[#EFE6D8] overflow-y-auto">
              <p className="text-[11px] tracking-[0.26em] uppercase font-medium text-[#8C6A2E]">
                {config.eyebrow}
              </p>

              <span
                aria-hidden="true"
                className="w-12 h-px bg-[#B89352]/70 my-4"
              />

              <h2
                id="promo-popup-heading"
                className="font-serif text-3xl sm:text-[34px] leading-[1.12] font-medium text-[#1A1310] text-balance"
              >
                {config.heading}
              </h2>

              <div className="mt-5 mb-4 px-5 py-2.5 border-y border-[#B89352]/55 bg-[#1B1411] text-[#FAF7F2] rounded-sm w-full max-w-[300px]">
                <p className="font-serif text-xl sm:text-2xl tracking-[0.06em] font-semibold text-[#E8C98A]">
                  {config.discountText}
                </p>
              </div>

              <p
                id="promo-popup-desc"
                className="text-xs sm:text-[13px] leading-relaxed text-[#4F4037] max-w-[300px]"
              >
                {config.description}
              </p>

              <button
                type="button"
                onClick={handleCtaClick}
                className="group atelier-cta-sheen mt-6 w-full max-w-[260px] h-12 rounded-full bg-[#1B1411] text-[#FAF7F2] border border-[#B89352]/70 text-xs tracking-[0.2em] font-semibold uppercase inline-flex items-center justify-center gap-2.5 hover:bg-[#7A2331] hover:border-[#7A2331] transition-colors cursor-pointer shadow-[0_10px_24px_-10px_rgba(27,20,17,0.6)]"
              >
                <span>{config.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              {config.footnote && (
                <p className="mt-4 text-[11px] tracking-wide text-[#6B584C]">
                  {config.footnote}
                </p>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
