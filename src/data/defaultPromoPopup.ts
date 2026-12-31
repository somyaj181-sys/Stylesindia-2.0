import { PromoPopupConfig } from '../types/store';

export const DEFAULT_PROMO_POPUP_IMAGE =
  '/src/assets/images/promo_campaign_portrait_1798691086066.jpg';

const RETIRED_PROMO_POPUP_IMAGES = new Set([
  '/src/assets/images/promo_festive_popup_1798690853526.jpg',
]);

export const PROMO_POPUP_SESSION_KEY = 'stylesindia_promo_popup_dismissed_v1';

export const DEFAULT_PROMO_POPUP: PromoPopupConfig = {
  enabled: true,
  eyebrow: 'SPECIAL FESTIVE OFFER',
  heading: 'Upgrade Your Style, Save More!',
  discountText: 'GET UP TO 50% OFF',
  description:
    'Discover the latest fashion trends and elevate your wardrobe with exclusive deals at StylesIndia.',
  ctaLabel: 'EXPLORE NOW',
  ctaUrl: '/shop',
  footnote: "Limited Time Offer. Don't Miss Out!",
  imageUrl: DEFAULT_PROMO_POPUP_IMAGE,
  startDate: '',
  endDate: '',
  delaySeconds: 2,
};

export function mergePromoPopupConfig(raw?: Partial<PromoPopupConfig> | null): PromoPopupConfig {
  if (!raw) return DEFAULT_PROMO_POPUP;
  const delayNum = Number(raw.delaySeconds);
  const rawImage = (raw.imageUrl || '').trim();
  const imageUrl =
    !rawImage || RETIRED_PROMO_POPUP_IMAGES.has(rawImage)
      ? DEFAULT_PROMO_POPUP_IMAGE
      : rawImage;
  return {
    ...DEFAULT_PROMO_POPUP,
    ...raw,
    enabled: raw.enabled ?? DEFAULT_PROMO_POPUP.enabled,
    eyebrow: (raw.eyebrow || DEFAULT_PROMO_POPUP.eyebrow).trim(),
    heading: (raw.heading || DEFAULT_PROMO_POPUP.heading).trim(),
    discountText: (raw.discountText || DEFAULT_PROMO_POPUP.discountText).trim(),
    description: (raw.description || DEFAULT_PROMO_POPUP.description).trim(),
    ctaLabel: (raw.ctaLabel || DEFAULT_PROMO_POPUP.ctaLabel).trim(),
    ctaUrl: (raw.ctaUrl || DEFAULT_PROMO_POPUP.ctaUrl).trim(),
    footnote: (raw.footnote ?? DEFAULT_PROMO_POPUP.footnote).trim(),
    imageUrl,
    startDate: (raw.startDate || '').trim(),
    endDate: (raw.endDate || '').trim(),
    delaySeconds: Number.isFinite(delayNum) ? Math.max(0, Math.min(30, delayNum)) : 2,
  };
}

export function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPromoScheduleStatus(
  config: PromoPopupConfig
): 'disabled' | 'scheduled' | 'active' | 'ended' {
  if (!config.enabled) return 'disabled';
  const today = getLocalTodayIso();
  if (config.startDate && today < config.startDate) return 'scheduled';
  if (config.endDate && today > config.endDate) return 'ended';
  return 'active';
}

export function isPromoPopupEligibleNow(config: PromoPopupConfig): boolean {
  return getPromoScheduleStatus(config) === 'active';
}
