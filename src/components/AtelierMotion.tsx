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

export const CraftMarquee: React.FC = () => (
  <div
    aria-label="StylesIndia craftsmanship highlights"
    className="w-full bg-[#2C1E18] text-[#E6DCCE] border-y border-[#B89352]/30 overflow-hidden py-3 select-none"
  >
    <div className="atelier-marquee flex items-center whitespace-nowrap w-max">
      {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
        <span key={`${item}-${idx}`} className="inline-flex items-center">
          <span className="font-serif italic text-[15px] tracking-wide px-6 text-[#FAF7F2]/90">
            {item}
          </span>
          <span aria-hidden="true" className="text-[#B89352] text-[10px]">
            ◆
          </span>
        </span>
      ))}
    </div>
  </div>
);
