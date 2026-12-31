import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PromoPopupConfig } from '../types/store';
import {
  DEFAULT_PROMO_POPUP_IMAGE,
  PROMO_POPUP_SESSION_KEY,
  isPromoPopupEligibleNow,
} from '../data/defaultPromoPopup';
import { resolveMediaUrl } from '../lib/api';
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

    // Warm the popup image before the delay finishes so mobile/tablet opens with zero flash
    const preloadSrc = resolveMediaUrl(config.imageUrl || DEFAULT_PROMO_POPUP_IMAGE);
    if (preloadSrc) {
      const preloadImg = new Image();
      preloadImg.decoding = 'async';
      preloadImg.src = preloadSrc;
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
      closeBtnRef.current?.focus({ preventScroll: true });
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
      previouslyFocusedRef.current?.focus?.({ preventScroll: true });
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
          className="fixed inset-0 z-[70] flex items-center justify-center pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(0.875rem,env(safe-area-inset-left))] pr-[max(0.875rem,env(safe-area-inset-right))] sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="promo-popup-heading"
          aria-describedby="promo-popup-desc"
        >
          {/* Scrim overlay — avoids expensive full-screen blur on mobile GPUs */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: ATELIER_EASE }}
            onClick={dismiss}
            aria-hidden="true"
            className="absolute inset-0 bg-[#120D0A]/74 md:bg-[#120D0A]/65 md:backdrop-blur-[2px] transform-gpu"
          />

          {/* Luxury Fashion Campaign Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.3, ease: ATELIER_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[420px] sm:max-w-[700px] lg:max-w-[780px] rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#B89352]/45 shadow-[0_24px_64px_-18px_rgba(12,8,6,0.62)] grid grid-cols-1 sm:grid-cols-12 max-h-[90dvh] transform-gpu"
          >
            {/* Close Button — generous 44px touch target */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={dismiss}
              aria-label="Close promotional offer"
              className="absolute top-3 right-3 z-20 w-11 h-11 rounded-full bg-[#FAF7F2]/95 text-[#1B1411] border border-[#B89352]/45 shadow-md flex items-center justify-center hover:bg-[#1B1411] hover:text-[#FAF7F2] hover:border-[#1B1411] active:scale-95 transition-colors cursor-pointer touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Left Editorial Fashion Photography */}
            <div className="relative sm:col-span-5 md:col-span-6 h-48 sm:h-auto sm:min-h-[380px] md:min-h-[460px] bg-[#2C1E18] overflow-hidden">
              <SmartImage
                src={config.imageUrl || DEFAULT_PROMO_POPUP_IMAGE}
                alt="StylesIndia festive couture campaign portrait featuring an Indian fashion model in ivory and gold embroidered ethnic wear"
                fallbackTitle="StylesIndia Festive Offer"
                className="w-full h-full object-cover object-[50%_18%]"
                loading="eager"
                decoding="async"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#140E0B]/55 via-transparent to-[#140E0B]/15 pointer-events-none"
              />
              <div className="hidden sm:block absolute bottom-4 left-5 right-5 text-[#FAF7F2]/95 pointer-events-none">
                <p className="font-serif text-lg tracking-wide leading-tight">StylesIndia</p>
                <p className="text-[10px] tracking-[0.22em] uppercase text-[#E6DCCE]/85 mt-0.5">
                  Heritage Couture Atelier
                </p>
              </div>
            </div>

            {/* Right Promotional Copy & CTA */}
            <div className="sm:col-span-7 md:col-span-6 px-5 py-6 sm:px-7 sm:py-8 md:px-9 md:py-10 flex flex-col justify-center items-center text-center bg-gradient-to-b from-[#FAF7F2] via-[#F6F0E6] to-[#EFE6D8] overflow-y-auto overscroll-contain">
              <p className="text-[10px] sm:text-[11px] tracking-[0.24em] uppercase font-medium text-[#8C6A2E]">
                {config.eyebrow}
              </p>

              <span
                aria-hidden="true"
                className="w-10 sm:w-12 h-px bg-[#B89352]/70 my-3 sm:my-4"
              />

              <h2
                id="promo-popup-heading"
                className="font-serif text-[26px] sm:text-[30px] lg:text-[34px] leading-[1.12] font-medium text-[#1A1310] text-balance"
              >
                {config.heading}
              </h2>

              <div className="mt-4 mb-3.5 sm:mt-5 sm:mb-4 px-4 sm:px-5 py-2 sm:py-2.5 border-y border-[#B89352]/55 bg-[#1B1411] text-[#FAF7F2] rounded-sm w-full max-w-[290px]">
                <p className="font-serif text-lg sm:text-xl lg:text-2xl tracking-[0.06em] font-semibold text-[#E8C98A]">
                  {config.discountText}
                </p>
              </div>

              <p
                id="promo-popup-desc"
                className="text-xs sm:text-[13px] leading-relaxed text-[#4F4037] max-w-[295px]"
              >
                {config.description}
              </p>

              <button
                type="button"
                onClick={handleCtaClick}
                className="group atelier-cta-sheen mt-5 sm:mt-6 w-full max-w-[260px] min-h-[46px] h-12 rounded-full bg-[#1B1411] text-[#FAF7F2] border border-[#B89352]/70 text-xs tracking-[0.2em] font-semibold uppercase inline-flex items-center justify-center gap-2.5 hover:bg-[#7A2331] hover:border-[#7A2331] active:scale-[0.98] transition-[background-color,border-color,transform] duration-200 cursor-pointer shadow-[0_10px_24px_-10px_rgba(27,20,17,0.55)] touch-manipulation"
              >
                <span>{config.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              {config.footnote && (
                <p className="mt-3.5 sm:mt-4 text-[11px] tracking-wide text-[#6B584C]">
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
