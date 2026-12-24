import React from 'react';
import { motion } from 'motion/react';

export const ATELIER_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  className,
  delay = 0,
  y = 22,
}) => (
  <motion.div
    initial={{ opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.12 }}
    transition={{ duration: 0.65, delay, ease: ATELIER_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);

interface StaggerGridProps {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}

export const StaggerGrid: React.FC<StaggerGridProps> = ({
  children,
  className,
  stagger = 0.08,
}) => (
  <motion.div
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.08 }}
    variants={{
      hidden: {},
      visible: {
        transition: {
          staggerChildren: stagger,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 20 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.58, ease: ATELIER_EASE },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

const MARQUEE_ITEMS = [
  'Hand-Knotted Jaipur Zardozi',
  'Varanasi Banarasi Katan Silk',
  'Lucknowi Chikankari Georgette',
  "Tailored Kids' Royal Jodhpuri Suits",
  'Pan-India Insured & Global Dispatch',
  'Wholesale & Boutique Partnerships',
];

const TRUST_ITEMS = [
  '100% Authentic Handloom Textiles',
  'Breathable Cotton Mulmul Linings',
  'Shiprocket Tracked Delivery',
  'Easy Returns & Size Exchanges',
  'GST Invoicing for Wholesale Buyers',
  'Cash on Delivery & Secure Razorpay',
];

export interface PromoTickerItem {
  id: string;
  text: string;
  code?: string;
}

export const PromoMarquee: React.FC<{
  items: PromoTickerItem[];
  onCopyCode?: (code: string) => void;
}> = ({ items, onCopyCode }) => {
  if (items.length === 0) return null;
  const trackItems = [...items, ...items];

  const renderTrack = (trackKey: string, ariaHidden?: boolean) => (
    <div
      key={trackKey}
      aria-hidden={ariaHidden || undefined}
      className="atelier-ticker-track atelier-ticker-left-fast"
    >
      {trackItems.map((item, idx) => (
        <span key={`${trackKey}-${item.id}-${idx}`} className="inline-flex items-center shrink-0">
          {item.code && onCopyCode ? (
            <button
              type="button"
              tabIndex={ariaHidden ? -1 : 0}
              onClick={() => onCopyCode(item.code!)}
              className="px-6 text-[11px] sm:text-xs tracking-wide text-[#FAF7F2] hover:text-[#B89352] transition-colors inline-flex items-center gap-1.5"
              title={`Click to copy code ${item.code}`}
            >
              <span>{item.text}</span>
              <span className="border border-[#B89352]/70 px-1.5 py-0.5 font-mono text-[10px] text-[#E6DCCE] bg-[#B89352]/15">
                {item.code}
              </span>
            </button>
          ) : (
            <span className="px-6 text-[11px] sm:text-xs tracking-wide text-[#FAF7F2]">
              {item.text}
            </span>
          )}
          <span aria-hidden="true" className="text-[#B89352] text-[9px]">
            ✦
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      aria-label="Promotions and announcements"
      className="flex-1 min-w-0 flex overflow-hidden pr-9 select-none"
    >
      {renderTrack('promo-a', false)}
      {renderTrack('promo-b', true)}
    </div>
  );
};

export const CraftMarquee: React.FC = () => {
  const renderTrack = (trackKey: string, ariaHidden?: boolean) => (
    <div
      key={trackKey}
      aria-hidden={ariaHidden || undefined}
      className="atelier-ticker-track atelier-ticker-left"
    >
      {MARQUEE_ITEMS.map((item, idx) => (
        <span key={`${trackKey}-${idx}`} className="inline-flex items-center shrink-0">
          <span className="font-serif italic text-[16px] tracking-wide px-8 text-[#FAF7F2]/95">
            {item}
          </span>
          <span aria-hidden="true" className="text-[#B89352] text-[10px]">
            ◆
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      aria-label="StylesIndia craftsmanship highlights"
      className="w-full flex bg-[#2C1E18] text-[#E6DCCE] border-y border-[#B89352]/40 overflow-hidden py-3.5 select-none"
    >
      {renderTrack('craft-a', false)}
      {renderTrack('craft-b', true)}
    </div>
  );
};

export const TrustMarquee: React.FC = () => {
  const renderTrack = (trackKey: string, ariaHidden?: boolean) => (
    <div
      key={trackKey}
      aria-hidden={ariaHidden || undefined}
      className="atelier-ticker-track atelier-ticker-right"
    >
      {TRUST_ITEMS.map((item, idx) => (
        <span key={`${trackKey}-${idx}`} className="inline-flex items-center shrink-0">
          <span className="text-xs uppercase tracking-[0.2em] px-8 text-[#FAF7F2]/95 font-medium">
            {item}
          </span>
          <span aria-hidden="true" className="text-[#E6DCCE] text-[10px]">
            ◆
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      aria-label="StylesIndia service guarantees"
      className="w-full flex bg-[#7A2331] text-[#FAF7F2] border-y border-[#B89352]/35 overflow-hidden py-3 select-none"
    >
      {renderTrack('trust-a', false)}
      {renderTrack('trust-b', true)}
    </div>
  );
};
