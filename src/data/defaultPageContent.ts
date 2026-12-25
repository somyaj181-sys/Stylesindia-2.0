import { FAQ_ITEMS, HERO_BANNER_IMAGE, IMG_WOMEN_IVORY } from './seedCatalog';
import { PageContentDoc, PageContentKey, PageContentMap } from '../types/store';

export const PAGE_CONTENT_KEYS: PageContentKey[] = [
  'wholesale',
  'about',
  'contact',
  'home',
  'faqs',
  'policies',
];

export const DEFAULT_POLICY_SECTIONS = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'We collect account details (name, verified email), shipping addresses, order history, and optional style preferences when you complete our Style Quiz or place an order.',
      },
      {
        heading: '2. Consent-Based Optional Measurements',
        body: 'Height and weight fields in the Style Quiz are strictly optional and stored only when you grant explicit consent. They are kept in an owner-isolated private database subcollection solely to improve drape and fit recommendations, and you may edit or erase them at any time.',
      },
      {
        heading: '3. Data Protection & Account Deletion',
        body: 'All personal records are protected by strict owner-only access rules. You may permanently delete your profile, measurements, saved addresses, wishlist, and cart data directly from My Account → Data & Privacy.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Artisanal Handcraft Variations',
        body: 'Because our Ladies’ Unstitched Suits and Kids’ Jodhpuri ensembles feature handloom weaves, zardozi, and hand-embroidered chikankari, subtle variations in thread luster and weave texture are natural hallmarks of authenticity.',
      },
      {
        heading: '2. Pricing, Coupons & Order Confirmation',
        body: 'All prices are listed in Indian Rupees (INR) inclusive of applicable GST. Orders paid via Razorpay are confirmed upon cryptographic signature verification; Cash on Delivery orders are confirmed prior to atelier dispatch.',
      },
      {
        heading: '3. Cancellations',
        body: 'Customers may cancel orders directly from My Orders while the status is Order Placed or Confirmed before shipment dispatch.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. 7-Day Easy Return Window',
        body: 'Unused, unwashed, and unstitched garments with original tags, muslin wrap, and invoice intact may be returned or exchanged within 7 calendar days of delivery.',
      },
      {
        heading: '2. Non-Returnable Conditions',
        body: 'Unstitched suit fabric that has been cut, washed, altered, or tailored cannot be returned unless a manufacturing defect was reported within 48 hours of delivery.',
      },
      {
        heading: '3. Refund Timelines',
        body: 'Once our Jaipur quality team inspects the returned parcel, refunds for Razorpay payments are credited to the original payment source within 5–7 business days; COD refunds are issued via NEFT/UPI transfer.',
      },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Dispatch & Transit Times',
        body: 'In-stock ensembles dispatch within 24–48 business hours from our Jaipur Atelier. Made-to-Order Kids’ Jodhpuri suits dispatch within 3–4 business days. Insured pan-India courier delivery typically completes in 4–6 business days.',
      },
      {
        heading: '2. Shipping Charges',
        body: 'Orders of ₹4,999 and above enjoy complimentary insured shipping across India. Orders below ₹4,999 carry a flat ₹199 insured courier fee.',
      },
      {
        heading: '3. Live Order Tracking',
        body: 'Track every milestone—from Order Placed and Processing to Shipped, Out for Delivery, and Delivered—inside Track Order or My Orders.',
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Essential Storage',
        body: 'StylesIndia uses essential browser storage strictly to maintain your guest shopping bag, guest wishlist, recently viewed ensembles for recommendations, and secure Firebase authentication state.',
      },
      {
        heading: '2. Zero Third-Party Ad Trackers',
        body: 'We do not sell your browsing behavior or style measurements to third-party advertising networks.',
      },
    ],
  },
} as const;

export const DEFAULT_PAGE_CONTENT: PageContentMap = {
  wholesale: {
    pageKey: 'wholesale',
    eyebrow: 'B2B & Trade Partnerships',
    headline: 'Wholesale & Bulk Order Partnerships',
    subheadline:
      "Bring authentic Jaipur zardozi, Banarasi katan silk, Lucknowi chikankari unstitched suits, and tailored Kids' Royal Jodhpuri sets to your boutique, multi-brand store, wedding clientele, or international market.",
    primaryCtaLabel: 'Request Wholesale Rate Card',
    secondaryCtaLabel: 'WhatsApp Trade Desk',
    images: [
      '/assets/blog/blog_embroidery_craft.jpg',
      '/assets/blog/blog_kids_jodhpuri.jpg',
    ],
    highlights: [
      'Low MOQ starting at 10 sets',
      'Proper GST invoicing for B2B',
      'Tiered wholesale rate cards',
      'Pan-India & global dispatch',
    ],
    tiers: [
      {
        id: 'tier-starter',
        name: 'Boutique Starter',
        moq: '10 – 24 Sets',
        description:
          'Ideal for emerging boutiques, Instagram curators, and seasonal trunk shows testing our signature weaves.',
        perks: [
          'Mixed designs & color assortments',
          'High-resolution lookbook imagery access',
          'Priority quality inspection before dispatch',
          'Dedicated account contact',
        ],
        ctaLabel: 'Inquire for Boutique Starter',
        highlight: false,
      },
      {
        id: 'tier-partner',
        name: 'Retail Partner',
        moq: '25 – 99 Sets',
        description:
          'Built for multi-brand showrooms, bridal studios, and wedding planners requiring reliable festive restocks.',
        perks: [
          'Preferred wholesale slab pricing',
          'Fabric swatch cards on request',
          'Custom size-run allocation for Kids’ Jodhpuri',
          'Scheduled batch dispatch & GST billing',
        ],
        ctaLabel: 'Inquire for Retail Partner',
        highlight: true,
      },
      {
        id: 'tier-distributor',
        name: 'Distributor & Custom',
        moq: '100+ Sets',
        description:
          'Designed for regional distributors, export buyers, and private-label collections needing bespoke production.',
        perks: [
          'Best factory-direct B2B quote',
          'Custom dye palettes & motif adjustments',
          'Co-branded or neutral boutique packaging',
          'Dedicated logistics coordination worldwide',
        ],
        ctaLabel: 'Inquire for Distributor & Custom',
        highlight: false,
      },
    ],
    items: [
      {
        id: 'step-01',
        eyebrow: '01',
        title: 'Share Requirements',
        body: 'Submit your boutique details, preferred categories, and approximate order quantity below.',
      },
      {
        id: 'step-02',
        eyebrow: '02',
        title: 'Receive Rate Card',
        body: 'Our wholesale desk shares the latest lookbook, tiered prices, and fabric/dispatch lead times within 1 business day.',
      },
      {
        id: 'step-03',
        eyebrow: '03',
        title: 'Approve & Invoice',
        body: 'Confirm designs, optional color customization, or swatch samples. Receive a formal GST-compliant invoice.',
      },
      {
        id: 'step-04',
        eyebrow: '04',
        title: 'Quality Check & Ship',
        body: 'Every suit is individually checked, neatly packed, and dispatched via insured courier or transport.',
      },
    ],
    extras: {
      tiersEyebrow: 'Flexible Volume Structure',
      tiersHeadline: 'Tailored Terms for Every Stage of Business',
      stepsEyebrow: 'Simple Process',
      stepsHeadline: 'How Bulk Ordering Works',
      inquiryEyebrow: 'Bulk Order Inquiry',
      inquiryHeadline: 'Start a Business Conversation With Us',
      inquirySubheadline:
        "Tell us about your store and order requirements. You'll receive a unique inquiry reference ID right away.",
      submitButtonLabel: 'Submit Bulk Order Inquiry',
      privacyNote: 'Your details are shared only with the StylesIndia wholesale team.',
      tradeDeskEyebrow: 'Direct Trade Desk',
      tradeDeskHeadline: 'Speak With Our B2B Team',
      catalogCardTitle: 'Want to Inspect Our Catalog First?',
      catalogCardBody:
        "Browse our retail collection to explore embroidery detailing, Chanderi and Banarasi fabric finishes, and Kids' Jodhpuri silhouettes before placing a bulk request.",
      thankYouBody:
        'Your wholesale inquiry has been logged for our Jaipur B2B desk. We typically respond with our catalog and tiered rate card within 1 business day.',
      image1Alt: "Women's unstitched embroidered Chanderi and Banarasi suits for wholesale orders",
      image2Alt: "Kids' tailored royal Jodhpuri suits available in bulk sets",
    },
  },
  about: {
    pageKey: 'about',
    eyebrow: 'Our Heritage',
    headline: 'Weaving India’s Living Craft Into Family Heirloom Wear',
    body: "Founded with a singular devotion to authentic Indian textiles, StylesIndia partners directly with master karigars across Jaipur, Varanasi, and Lucknow to bring heirloom-grade unstitched embroidered suits and royal Kids’ Jodhpuri ensembles to families across India and worldwide.",
    primaryCtaLabel: 'Explore Our Collections',
    images: [HERO_BANNER_IMAGE],
    items: [
      {
        id: 'pillar-1',
        eyebrow: '01',
        title: '01. Jaipur Zardozi & Gota Patti',
        body: 'Hand-knotted metallic dabka, resham florals, and fine gota patti borders crafted in small batches on breathable Chanderi and raw silk.',
      },
      {
        id: 'pillar-2',
        eyebrow: '02',
        title: '02. Banarasi & Lucknowi Looms',
        body: 'Authentic katan silk floral jaals from Varanasi and shadow-work chikankari on pure georgette and mulmul from Lucknow.',
      },
      {
        id: 'pillar-3',
        eyebrow: '03',
        title: '03. Child-First Royal Tailoring',
        body: 'Every Kids’ Jodhpuri bandhgala features zero-itch cotton mulmul lining, rounded collar edges, and adjustable waist trousers.',
      },
    ],
    extras: {
      heroImageAlt: 'StylesIndia Heritage Atelier',
    },
  },
  contact: {
    pageKey: 'contact',
    eyebrow: 'Atelier Concierge',
    headline: 'Contact Us',
    subheadline:
      'Questions about unstitched fabric lengths, family wedding color coordination, or an existing order? Reach our studio team directly or submit a tracked support ticket.',
    images: [IMG_WOMEN_IVORY],
    extras: {
      formHeadline: 'Send Us a Message',
      sideImageAlt: 'StylesIndia Jaipur Flagship Atelier',
    },
  },
  home: {
    pageKey: 'home',
    images: [HERO_BANNER_IMAGE],
    primaryCtaLabel: 'Shop Now',
    secondaryCtaLabel: 'Take the Style Quiz',
    extras: {
      heroImageAlt:
        'StylesIndia heritage ethnic wear campaign featuring ivory Chanderi silk unstitched suit and royal maroon kids Jodhpuri suit',
      categoriesEyebrow: 'Signature Collections',
      categoriesHeadline: 'Crafted for Every Family Celebration',
      categoriesCta: 'Explore Full Catalog',
      showcaseEyebrow: 'Atelier Edit',
      showcaseHeadline: 'Most Sought-After Pieces',
      recsEyebrow: 'Tailored Curation',
      recsHeadline: 'Picked for Your Style',
      recsSubheadline:
        'Take our two-minute Style Quiz to receive personalized unstitched fabric, color palette, budget, and family-coordination recommendations.',
      testimonialsEyebrow: 'Verified Patrons',
      testimonialsHeadline: 'Stories from Our Community',
      newsletterEyebrow: 'The StylesIndia Journal',
      newsletterHeadline: 'Receive Seasonal Loom Previews & Private Invitations',
      newsletterSubheadline:
        'Be the first to view limited-run Chanderi weaves, festive Kids’ Jodhpuri edits, and subscriber-only offers.',
      wholesaleTickerText: 'Wholesale & Bulk Orders Open — GST Invoicing Available',
    },
  },
  faqs: {
    pageKey: 'faqs',
    eyebrow: 'Help Center',
    headline: 'Frequently Asked Questions',
    subheadline: 'Everything you need to know about our fabrics, sizing, shipping, and returns.',
    primaryCtaLabel: 'Contact Customer Support',
    items: FAQ_ITEMS.map((item, idx) => ({
      id: `faq-${idx + 1}`,
      category: item.category,
      title: item.question,
      body: item.answer,
    })),
    extras: {
      footerPrompt: 'Still have a question about fabrics or sizing?',
    },
  },
  policies: {
    pageKey: 'policies',
    eyebrow: 'Legal & Store Policies',
    headline: 'Store Policies',
    items: (
      Object.entries(DEFAULT_POLICY_SECTIONS) as [
        keyof typeof DEFAULT_POLICY_SECTIONS,
        (typeof DEFAULT_POLICY_SECTIONS)[keyof typeof DEFAULT_POLICY_SECTIONS],
      ][]
    ).flatMap(([slug, doc]) =>
      doc.sections.map((sec, idx) => ({
        id: `${slug}-${idx + 1}`,
        category: slug,
        title: sec.heading,
        body: sec.body,
      }))
    ),
    extras: {
      privacyTitle: DEFAULT_POLICY_SECTIONS.privacy.title,
      privacyUpdated: DEFAULT_POLICY_SECTIONS.privacy.updated,
      termsTitle: DEFAULT_POLICY_SECTIONS.terms.title,
      termsUpdated: DEFAULT_POLICY_SECTIONS.terms.updated,
      returnsTitle: DEFAULT_POLICY_SECTIONS.returns.title,
      returnsUpdated: DEFAULT_POLICY_SECTIONS.returns.updated,
      shippingTitle: DEFAULT_POLICY_SECTIONS.shipping.title,
      shippingUpdated: DEFAULT_POLICY_SECTIONS.shipping.updated,
      cookiesTitle: DEFAULT_POLICY_SECTIONS.cookies.title,
      cookiesUpdated: DEFAULT_POLICY_SECTIONS.cookies.updated,
    },
  },
};

export function mergePageContent(
  key: PageContentKey,
  remote?: Partial<PageContentDoc> | null
): PageContentDoc {
  const base = DEFAULT_PAGE_CONTENT[key];
  if (!remote) return base;
  return {
    ...base,
    ...remote,
    pageKey: key,
    images:
      Array.isArray(remote.images) && remote.images.length > 0 ? remote.images : base.images,
    highlights:
      Array.isArray(remote.highlights) && remote.highlights.length > 0
        ? remote.highlights
        : base.highlights,
    items: Array.isArray(remote.items) ? remote.items : base.items,
    tiers:
      Array.isArray(remote.tiers) && remote.tiers.length > 0 ? remote.tiers : base.tiers,
    extras: {
      ...(base.extras || {}),
      ...(remote.extras || {}),
    },
  };
}
