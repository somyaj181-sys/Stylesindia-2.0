import { BlogCategory, BlogPost } from '../types/store';

export const BLOG_CATEGORIES: BlogCategory[] = [
  "Women's Fashion",
  'Ethnic Wear',
  'Unstitched Suits',
  'Kids Fashion',
  'Fashion Trends',
  'Styling Tips',
  'Fashion Guides',
];

export const BLOG_EDITORIAL_IMAGES: {
  url: string;
  label: string;
  alt: string;
  topics: string[];
}[] = [
  {
    url: '/assets/blog/blog_embroidery_craft.jpg',
    label: 'Embroidered Silk & Zardozi Flat-Lay',
    alt: 'Hand-embroidered maroon and ivory Chanderi and Banarasi unstitched suit fabrics with gold zardozi thread spools',
    topics: ['embroidery', 'zardozi', 'banarasi', 'chanderi', 'unstitched', 'fabric', 'craft', 'silk', 'care', 'women', 'suit'],
  },
  {
    url: '/assets/blog/blog_festive_styling.jpg',
    label: 'Heritage Courtyard Festive Styling',
    alt: 'Folded royal maroon and ivory embroidered silk dupattas with antique jhumkas and ethnic juttis in a Jaipur haveli courtyard',
    topics: ['wedding', 'festive', 'styling', 'trend', 'dupatta', 'guide', 'women', 'ethnic', 'jewelry', 'occasion', 'diwali', 'sangeet'],
  },
  {
    url: '/assets/blog/blog_kids_jodhpuri.jpg',
    label: 'Tailored Royal Jodhpuri Suits',
    alt: 'Tailored ivory and deep maroon bandhgala Jodhpuri suit jackets with antique gold buttons hanging in a sunlit heritage atelier',
    topics: ['kids', 'jodhpuri', 'boys', 'bandhgala', 'tailored', 'wedding', 'children', 'festive', 'size', 'fit', 'royal'],
  },
  {
    url: '/src/assets/images/women_ivory_zardozi_suit_1796206070340.jpg',
    label: 'Ivory Chanderi Zardozi Ensemble',
    alt: 'Ivory handloom Chanderi silk-cotton unstitched suit with champagne gold zardozi embroidery',
    topics: ['ivory', 'chanderi', 'zardozi', 'women', 'unstitched', 'suit', 'wedding', 'minimal'],
  },
  {
    url: '/src/assets/images/women_maroon_banarasi_suit_1796206070865.jpg',
    label: 'Royal Maroon Banarasi Katan Suit',
    alt: 'Deep royal maroon Banarasi katan silk unstitched suit woven with antique gold zari floral motifs',
    topics: ['maroon', 'banarasi', 'silk', 'bridal', 'festive', 'women', 'unstitched', 'ethnic'],
  },
  {
    url: '/src/assets/images/women_sage_chikankari_suit_1796206072915.jpg',
    label: 'Sage Green Lucknowi Chikankari Suit',
    alt: 'Pastel sage green Lucknowi chikankari unstitched georgette suit for daytime festivities',
    topics: ['sage', 'pastel', 'chikankari', 'summer', 'daytime', 'women', 'unstitched', 'guide'],
  },
  {
    url: '/src/assets/images/kids_ivory_jodhpuri_suit_1796206073222.jpg',
    label: "Kids' Ivory Royal Jodhpuri",
    alt: "Tailored ivory silk Kids' Jodhpuri bandhgala suit set lined in breathable cotton mulmul",
    topics: ['kids', 'boys', 'ivory', 'jodhpuri', 'wedding', 'ethnic', 'comfort'],
  },
  {
    url: '/src/assets/images/kids_maroon_jodhpuri_suit_1796206072513.jpg',
    label: "Kids' Maroon Velvet Jodhpuri",
    alt: "Deep maroon Kids' Jodhpuri suit with antique brass buttons for Indian weddings and receptions",
    topics: ['kids', 'boys', 'maroon', 'jodhpuri', 'reception', 'festive', 'royal'],
  },
];

export const SEED_BLOGS: BlogPost[] = [
  {
    id: 'blog-unstitched-embroidered-suit-trends-2026',
    title: "Latest Trends in Women's Unstitched Embroidered Suits for 2026",
    slug: 'latest-trends-womens-unstitched-embroidered-suits-2026',
    excerpt:
      'From heirloom Chanderi zardozi and breathable Lucknowi chikankari to deep wine Banarasi weaves, explore the silhouettes, palettes, and tailoring details defining Indian ethnic couture this season.',
    content: `Unstitched three-piece suits have quietly reclaimed center stage in modern Indian wardrobes. Rather than compromising on ready-made sleeve lengths or standard necklines, discerning shoppers are turning back to generous handloom yardage that allows every kurta, bottom, and dupatta to be tailored precisely to their posture and celebration style.

## Why Hand-Embroidered Unstitched Suits Lead 2026

Today's festive wardrobe favors longevity over fast trends. Women want textiles that breathe through long wedding ceremonies, photograph warmly under both daylight and evening lamps, and remain wearable years from now. Three-piece unstitched sets from Jaipur, Varanasi, and Lucknow deliver all three qualities effortlessly.

- **Custom silhouette freedom:** Tailor straight-cut kurtas, flared kalidars, or graceful Anarkalis from the exact same 2.5m cut.
- **Higher craft value:** Budgets go toward hand-knotted dabka, zari, and resham embroidery instead of mass-factory assembly.
- **Heirloom versatility:** Mix and match a handwoven Banarasi dupatta with solid ivory or champagne separates for multiple occasions.

![Hand-embroidered Chanderi and Banarasi silk suit fabrics with zardozi thread spools](/assets/blog/blog_embroidery_craft.jpg)

## The Top Color Palettes Defining the Season

### 1. Warm Ivory and Antique Champagne Gold
Ivory Chanderi silk-cotton accented with muted champagne-gold zardozi continues to dominate engagement ceremonies, daytime pheras, and intimate receptions. Unlike stark optical white, warm ivory flatters every Indian skin tone and catches candlelight gently.

### 2. Royal Maroon and Deep Wine Banarasi
Evening sangeets and winter weddings belong to saturated jewel tones. Royal maroon katan silk woven with continuous floral jaal motifs brings timeless grandeur without feeling heavy or overly embellished.

### 3. Soft Sage and Muted Pastel Chikankari
For summer mehendis, brunches, and festive pujas, sage green Lucknowi chikankari paired with sheer organza or georgette dupattas creates an airy, effortlessly refined silhouette.

## Tailoring Details to Ask Your Masterji For

Getting the fit right transforms a beautiful unstitched fabric into a couture statement. When taking your StylesIndia suit set to your tailor, consider these subtle updates:

1. **Line Chanderi and georgette with pure cotton mulmul:** Breathable natural lining prevents transparency and keeps you comfortable for six-hour celebrations.
2. **Keep necklines classic:** Boat necks, soft sweetheart cuts, and subtle keyhole bands showcase antique zardozi borders without crowding your jewelry.
3. **Add delicate fabric-covered potli buttons:** Small handmade details along sleeves and side slits elevate custom tailoring instantly.
4. **Preserve dupatta borders:** Ask your tailor to add fine silk finishing (kiran or picot) along raw edges to protect zari threads over decades of wear.

![Folded royal maroon and ivory embroidered silk dupattas with jhumkas and juttis](/assets/blog/blog_festive_styling.jpg)

## How to Care for Embroidered Suit Sets

Never hang heavy zardozi or Banarasi kurtas on thin wire hangers—the weight can gradually pull delicate seams. Always fold your garment cleanly inside unbleached cotton muslin cloth, keep perfume sprays away from metallic zari work, and dry clean gently after every few wears.

## Final Thoughts

Whether you are building a wedding trousseau or refreshing your festive wardrobe, an unstitched embroidered suit gives you the rare luxury of authentic heritage craftsmanship shaped solely around you. Explore our latest Jaipur zardozi, Banarasi katan, and Lucknowi chikankari three-piece sets to find the palette that speaks to your celebration.`,
    featuredImage: '/assets/blog/blog_embroidery_craft.jpg',
    featuredImageAlt:
      "Hand-embroidered Chanderi and Banarasi women's unstitched silk suit fabrics with gold zardozi threads",
    galleryImages: ['/assets/blog/blog_festive_styling.jpg'],
    galleryImageAlts: [
      'Royal maroon and ivory embroidered silk dupattas styled with antique jhumkas and embroidered juttis',
    ],
    category: 'Unstitched Suits',
    tags: ['Unstitched Suits', 'Embroidered Suits', 'Chanderi', 'Banarasi', 'Ethnic Trends 2026'],
    seoTitle: "Women's Unstitched Embroidered Suit Trends 2026 | StylesIndia",
    seoDescription:
      "Discover 2026's top women's unstitched embroidered suit trends: warm ivory Chanderi zardozi, royal maroon Banarasi silk, Lucknowi chikankari, and expert tailoring tips.",
    focusKeyword: "women's unstitched embroidered suits",
    secondaryKeywords: [
      'Chanderi zardozi suit trends',
      'Banarasi silk unstitched suit',
      'Indian ethnic wear trends 2026',
      'unstitched suit tailoring tips',
    ],
    faqs: [
      {
        question: 'How much fabric is included in a typical StylesIndia unstitched suit set?',
        answer:
          'Each 3-piece unstitched set includes generous yardage: approximately 2.5m kurta fabric, 2.5m bottom fabric, and a 2.4m–2.5m embroidered or zari-bordered dupatta.',
      },
      {
        question: 'Which fabric is best for daytime weddings versus evening receptions?',
        answer:
          'Chanderi silk-cotton and Lucknowi chikankari georgette excel for daytime events, while pure Banarasi katan silk and heavy zardozi maroon tones shine under evening lights.',
      },
      {
        question: 'How should I store zardozi and Banarasi unstitched suits?',
        answer:
          'Fold each piece with tissue paper between embroidery panels and store inside breathable unbleached muslin bags away from moisture and direct sunlight.',
      },
      {
        question: 'Can unstitched suits be stitched into Anarkali or palazzo styles?',
        answer:
          'Yes. Generous bottom and kurta lengths let your tailor craft straight kurtas, A-line silhouettes, cigarette pants, or relaxed palazzo pairings with ease.',
      },
    ],
    relatedProductIds: ['prod-mehrangarh-ivory-zardozi', 'prod-kashi-maroon-banarasi'],
    author: 'StylesIndia',
    readingTimeMinutes: 5,
    isFeatured: true,
    status: 'published',
    publishedAt: '2026-12-10T09:00:00.000Z',
  },
  {
    id: 'blog-kids-jodhpuri-suit-wedding-guide',
    title: "Complete Guide to Styling Kids' Jodhpuri Suits for Indian Weddings",
    slug: 'complete-guide-styling-kids-jodhpuri-suits-weddings',
    excerpt:
      'Choose breathable linings, age-appropriate proportions, antique brass button accents, and effortless footwear so young princes look regal and feel comfortable through every wedding ritual.',
    content: `Dressing children for Indian weddings means balancing timeless royal charm with all-day comfort. A well-tailored Kids' Jodhpuri bandhgala suit captures heirloom elegance in crisp photographs while still allowing kids to dance at the sangeet and run around joyfully during family celebrations.

## What Makes a Great Kids' Jodhpuri Suit?

Unlike stiff adult formalwear scaled down blindly, quality kidswear starts from the inside out:

- **Soft breathable lining:** Pure cotton mulmul lining prevents itching on warm dance floors and outdoor lawns.
- **Balanced collar height:** A slightly contoured mandarin bandhgala collar stays structured without pressing against the neck.
- **Easy-move trousers:** Tailored straight silk trousers or relaxed churidars with soft concealed elastic waistbands make sitting, eating, and playing effortless.

![Tailored ivory and deep maroon bandhgala Jodhpuri jackets hanging in a heritage atelier](/assets/blog/blog_kids_jodhpuri.jpg)

## Choosing the Right Color for Each Wedding Function

### Ivory & Champagne Gold for Daytime Ceremonies
Ivory Jodhpuri jackets accented with antique gold buttons pair beautifully with daytime weddings, pujas, and temple visits—and photograph effortlessly alongside family pastel and maroon outfits.

### Royal Maroon & Deep Wine for Receptions & Sangeets
Deep maroon velvet or raw silk bandhgalas make an unforgettable evening statement. Add a folded ivory pocket square for instant classic contrast.

## Sizing & Comfort Checklist for Parents

1. **Measure chest with two fingers of breathing room** so children can wear a light cotton vest underneath during winter evenings.
2. **Allow slight cuff ease** around the wrist and elbow so jackets never restrict arm movement during games or meals.
3. **Prioritize natural silk-blend or breathable lining** over synthetic polyester exteriors.
4. **Complete the look simply:** Pair with soft leather mojari juttis and skip heavy brooches for toddlers.

## Coordinating Family Wedding Looks

For cohesive family portraits, echo one accent tone across everyone's outfits—for instance, pairing a mother's ivory-and-champagne Chanderi suit with a child's deep maroon Jodhpuri finished with champagne buttons and pocket square.`,
    featuredImage: '/assets/blog/blog_kids_jodhpuri.jpg',
    featuredImageAlt:
      "Tailored ivory and maroon Kids' Jodhpuri bandhgala suit jackets on brass hangers",
    galleryImages: [],
    galleryImageAlts: [],
    category: 'Kids Fashion',
    tags: ['Kids Fashion', 'Jodhpuri Suits', 'Wedding Styling', 'Boys Ethnic Wear'],
    seoTitle: "Kids' Jodhpuri Suit Wedding Styling Guide | StylesIndia",
    seoDescription:
      "Learn how to pick the right fabric, size, color, and footwear for Kids' Jodhpuri suits so children stay comfortable and royal at Indian weddings.",
    focusKeyword: "kids' Jodhpuri suits",
    secondaryKeywords: [
      'boys wedding bandhgala guide',
      'kids ethnic wear sizing tips',
      'Indian wedding outfits for boys',
    ],
    faqs: [
      {
        question: "What lining is best inside a Kids' Jodhpuri suit?",
        answer:
          'Soft, breathable cotton mulmul lining is ideal because it keeps children cool and prevents irritation against delicate skin during long celebrations.',
      },
      {
        question: 'Should I size up when buying a Jodhpuri suit for a child?',
        answer:
          'Select the exact chest measurement with a comfortable two-finger ease so the shoulder line stays crisp rather than drooping, ensuring royal tailored proportions.',
      },
      {
        question: 'What footwear pairs best with a Jodhpuri suit?',
        answer:
          'Cushioned ivory, tan, or antique gold mojari juttis complete the traditional bandhgala silhouette while remaining comfortable for walking and dancing.',
      },
    ],
    relatedProductIds: ['prod-mehrangarh-ivory-zardozi', 'prod-kashi-maroon-banarasi'],
    author: 'StylesIndia',
    readingTimeMinutes: 4,
    isFeatured: false,
    status: 'published',
    publishedAt: '2026-12-14T10:30:00.000Z',
  },
  {
    id: 'blog-dupatta-draping-styling-tips-festive',
    title: '5 Effortless Dupatta Draping & Jewelry Styling Tips for Embroidered Suits',
    slug: 'dupatta-draping-jewelry-styling-tips-embroidered-suits',
    excerpt:
      'Elevate any three-piece unstitched suit set with graceful dupatta drapes, heirloom jhumka pairings, and smart color contrast techniques straight from our Jaipur atelier.',
    content: `A single hand-embroidered dupatta holds the power to redefine your entire silhouette. Whether you are attending an intimate family puja or a grand reception, mastering two or three flattering drapes lets your embroidered borders shine effortlessly.

## 1. The Open One-Shoulder Royal Fall
Ideal for Banarasi katan and heavy zari-bordered dupattas, let the embroidered pallu cascade smoothly over your left shoulder while anchoring the underside with a discreet pearl-head pin. This keeps your hands free while displaying the full floral border.

## 2. The Double-Pleased Front U-Drape
When wearing a delicate Chanderi or organza dupatta featuring scalloped gota patti edging, drape it evenly across both elbows from behind. The gentle curve frames your bangles and waist without obscuring your kurta's neckline embroidery.

![Royal maroon and ivory embroidered silk dupattas with jhumkas and juttis in a courtyard](/assets/blog/blog_festive_styling.jpg)

## 3. Pairing Jewelry Without Competing With Zardozi

- **Statement neckline work?** Skip a heavy choker and highlight the face with sculptural chandbalis or antique gold jhumkas.
- **Minimal resham kurta?** Layer a delicate polki pendant with slender glass or kundan bangles to add warm festive shimmer.
- **Match metal undertones:** Pair champagne-gold dabka with muted antique gold rather than bright chrome-finish silver.

## 4. Footwear & Clutch Coordination
Balance richly embroidered outfits with handcrafted embroidered juttis and a raw silk potli clutch. If your dupatta is heavily bordered, keep your clutch solid ivory or antique gold for calm visual harmony.

## 5. Quick Pre-Event Preparation Checklist

1. Lightly steam dupattas from the reverse side using a cotton pressing cloth.
2. Secure discreet safety pins matching your kurta shade before stepping out.
3. Apply perfume and hairspray five minutes *before* draping silk and zari fabrics.`,
    featuredImage: '/assets/blog/blog_festive_styling.jpg',
    featuredImageAlt:
      'Folded maroon and ivory embroidered silk dupattas with antique gold jhumkas and embroidered juttis',
    galleryImages: [],
    galleryImageAlts: [],
    category: 'Styling Tips',
    tags: ['Styling Tips', 'Dupatta Draping', 'Ethnic Wear', 'Jewelry Pairing'],
    seoTitle: '5 Dupatta Draping & Jewelry Styling Tips | StylesIndia',
    seoDescription:
      'Master graceful dupatta drapes, antique jewelry pairings, and festive styling secrets for embroidered Indian unstitched suits.',
    focusKeyword: 'dupatta draping styling tips',
    secondaryKeywords: [
      'how to style embroidered suits',
      'ethnic jewelry pairing guide',
      'Indian festive styling tips',
    ],
    faqs: [
      {
        question: 'Which dupatta drape shows off Banarasi zari borders best?',
        answer:
          'An open one-shoulder fall anchored discreetly at the shoulder keeps the entire woven paisley border visible while letting you move comfortably.',
      },
      {
        question: 'Can I wear gold jhumkas with ivory and pastel suits?',
        answer:
          'Yes—antique champagne gold and pearl-trimmed jhumkas complement ivory, sage green, and muted blush embroidered suits beautifully.',
      },
    ],
    relatedProductIds: ['prod-mehrangarh-ivory-zardozi', 'prod-kashi-maroon-banarasi'],
    author: 'StylesIndia',
    readingTimeMinutes: 4,
    isFeatured: false,
    status: 'published',
    publishedAt: '2026-12-16T08:00:00.000Z',
  },
];

export function slugifyBlog(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 160);
}

export function estimateReadingTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(60, Math.round(words / 200)));
}

export function selectRelevantBlogImages(
  keyword: string,
  category: string,
  productImages: { url: string; alt: string }[] = [],
  offset = 0
): {
  featuredImage: string;
  featuredImageAlt: string;
  galleryImages: string[];
  galleryImageAlts: string[];
} {
  const query = `${keyword} ${category}`.toLowerCase();
  const scored = BLOG_EDITORIAL_IMAGES.map((img) => {
    let score = 0;
    for (const topic of img.topics) {
      if (query.includes(topic)) score += 3;
    }
    if (query.includes('kid') && img.url.includes('kids')) score += 6;
    if (query.includes('jodhpuri') && img.url.includes('jodhpuri')) score += 6;
    if ((query.includes('unstitched') || query.includes('embroid') || query.includes('suit')) && img.url.includes('embroidery')) score += 4;
    if ((query.includes('style') || query.includes('styl') || query.includes('trend') || query.includes('wedding') || query.includes('dupatta')) && img.url.includes('festive')) score += 4;
    return { ...img, score };
  }).sort((a, b) => b.score - a.score);

  const pool = [...scored];
  for (const p of productImages) {
    if (p.url && !pool.some((x) => x.url === p.url)) {
      pool.push({ url: p.url, label: p.alt, alt: p.alt, topics: [], score: 1 });
    }
  }

  const rotateIdx = offset % Math.max(1, Math.min(pool.length, 6));
  const rotated = [...pool.slice(rotateIdx), ...pool.slice(0, rotateIdx)];

  const featured = rotated[0] || BLOG_EDITORIAL_IMAGES[0];
  const inline1 = rotated[1] || BLOG_EDITORIAL_IMAGES[1];
  const inline2 = rotated[2] || BLOG_EDITORIAL_IMAGES[2];

  return {
    featuredImage: featured.url,
    featuredImageAlt: featured.alt,
    galleryImages: [inline1.url, inline2.url].filter((u) => u && u !== featured.url),
    galleryImageAlts: [inline1.alt, inline2.alt].slice(
      0,
      [inline1.url, inline2.url].filter((u) => u && u !== featured.url).length
    ),
  };
}
