import {
  BlogPost,
  Category,
  PageContentMap,
  Product,
  Review,
  SeoAuditIssue,
  SeoAuditItem,
  SeoConfig,
  SeoPageOverride,
  SiteSettings,
} from '../types/store';

export const DEFAULT_SEO_CONFIG: SeoConfig = {
  autoMetaEnabled: true,
  autoSchemaEnabled: true,
  autoAltTextEnabled: true,
  autoCanonicalEnabled: true,
  autoRobotsEnabled: true,
  autoSitemapIncludeProducts: true,
  siteName: 'StylesIndia',
  titleTemplate: '{title} | {siteName}',
  defaultTitle: "StylesIndia — Luxury Indian Ethnic Wear | Ladies' & Kids' Suits",
  defaultDescription:
    "Discover Your Style. Wear Your Elegance. Shop artisanal Ladies' Unstitched Embroidered Suits and royal Kids' Jodhpuri Suits at StylesIndia.",
  defaultOgImage: '/assets/aistudio/stylesindia_80468ad8.png',
  baseKeywords: [
    'StylesIndia',
    'Indian ethnic wear',
    'ladies unstitched suits',
    'embroidered suits',
    'Chanderi silk suit',
    'Banarasi suit',
    'Lucknowi chikankari',
    'kids Jodhpuri suit',
    'boys bandhgala',
    'festive wear India',
  ],
  robotsDisallowPaths: [
    '/admin',
    '/edit-content',
    '/cart',
    '/checkout',
    '/order-confirmation',
    '/account',
    '/orders',
    '/wishlist',
    '/track-order',
    '/api/',
  ],
  googleVerificationCode: '',
  bingVerificationCode: '',
  pageOverrides: [],
  lastAuditScore: 0,
  lastOptimizedAt: '',
};

export const PRIVATE_NOINDEX_PATHS = [
  '/admin',
  '/edit-content',
  '/cart',
  '/checkout',
  '/order-confirmation',
  '/account',
  '/orders',
  '/wishlist',
  '/track-order',
];

export interface ResolvedSeoMeta {
  key: string;
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  ogType: 'website' | 'product' | 'article';
  ogImage: string;
  robots: string;
  jsonLd: Record<string, unknown> | null;
  skipBodyOverride?: boolean;
}

export function stripMarkdownAndSpaces(raw: string): string {
  return (raw || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateOnWord(text: string, maxLen: number): string {
  const clean = stripMarkdownAndSpaces(text);
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.65) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-–—\s]+$/, '')}…`;
}

export function fitTitle(
  rawTitle: string,
  siteName: string,
  template = '{title} | {siteName}',
  maxLen = 60
): string {
  const base = stripMarkdownAndSpaces(rawTitle) || siteName;
  const lowerBase = base.toLowerCase();
  const lowerSite = siteName.toLowerCase();
  const alreadyBranded = lowerBase.includes(lowerSite);

  let candidate = alreadyBranded
    ? base
    : template.replace('{title}', base).replace('{siteName}', siteName);

  if (candidate.length <= maxLen) return candidate;

  // Trim title part while preserving brand suffix if possible
  const brandSuffix = ` | ${siteName}`;
  if (!alreadyBranded && maxLen > brandSuffix.length + 18) {
    const trimmedBase = truncateOnWord(base, maxLen - brandSuffix.length).replace(/…$/, '');
    return `${trimmedBase}${brandSuffix}`;
  }
  return truncateOnWord(candidate, maxLen);
}

export function fitDescription(raw: string, fallback: string, minLen = 110, maxLen = 160): string {
  let clean = stripMarkdownAndSpaces(raw);
  const safeFallback = stripMarkdownAndSpaces(fallback);
  if (!clean) clean = safeFallback;
  if (clean.length < minLen && safeFallback && !clean.toLowerCase().includes(safeFallback.toLowerCase().slice(0, 24))) {
    clean = `${clean}${clean.endsWith('.') ? '' : '.'} ${safeFallback}`;
  }
  if (clean.length <= maxLen) return clean;
  return truncateOnWord(clean, maxLen);
}

export function mergeSeoConfig(raw?: Partial<SeoConfig> | null): SeoConfig {
  if (!raw) return DEFAULT_SEO_CONFIG;
  return {
    ...DEFAULT_SEO_CONFIG,
    ...raw,
    baseKeywords:
      Array.isArray(raw.baseKeywords) && raw.baseKeywords.length > 0
        ? raw.baseKeywords
        : DEFAULT_SEO_CONFIG.baseKeywords,
    robotsDisallowPaths:
      Array.isArray(raw.robotsDisallowPaths) && raw.robotsDisallowPaths.length > 0
        ? raw.robotsDisallowPaths
        : DEFAULT_SEO_CONFIG.robotsDisallowPaths,
    pageOverrides: Array.isArray(raw.pageOverrides) ? raw.pageOverrides : [],
  };
}

export function getAbsoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stylesindia.in';
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function buildCanonicalUrl(routePath: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stylesindia.in';
  const clean = routePath === '/' || !routePath ? '/' : `/#${routePath}`;
  return `${origin}${clean}`;
}

export function autoFixAltText(alt: string | undefined, fallbackTitle: string | undefined, brandName = 'StylesIndia'): string {
  const cleanAlt = stripMarkdownAndSpaces(alt || '');
  const genericWords = ['image', 'img', 'photo', 'picture', 'product', 'banner', 'untitled', 'photo image'];
  if (cleanAlt.length >= 6 && !genericWords.includes(cleanAlt.toLowerCase())) {
    return cleanAlt;
  }
  const cleanFallback = stripMarkdownAndSpaces(fallbackTitle || '');
  if (cleanFallback) {
    return cleanFallback.toLowerCase().includes(brandName.toLowerCase())
      ? cleanFallback
      : `${cleanFallback} — ${brandName}`;
  }
  return `${brandName} handcrafted ethnic wear ensemble`;
}

function dedupeKeywords(list: string[], maxItems = 14): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const clean = stripMarkdownAndSpaces(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

function mapSchemaAvailability(status: Product['availabilityStatus']): string {
  switch (status) {
    case 'In Stock':
      return 'https://schema.org/InStock';
    case 'Low Stock':
      return 'https://schema.org/LimitedAvailability';
    case 'Made to Order':
      return 'https://schema.org/PreOrder';
    case 'Out of Stock':
      return 'https://schema.org/OutOfStock';
    default:
      return 'https://schema.org/InStock';
  }
}

function findOverride(config: SeoConfig, key: string): SeoPageOverride | undefined {
  return config.pageOverrides.find((o) => o.key === key);
}

export function resolveRouteSeo(params: {
  path: string;
  searchParams?: URLSearchParams;
  products: Product[];
  categories: Category[];
  reviews: Review[];
  pageContent: PageContentMap;
  siteSettings: SiteSettings;
  seoConfig: SeoConfig;
}): ResolvedSeoMeta {
  const { path, products, categories, reviews, pageContent, siteSettings, seoConfig } = params;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stylesindia.in';
  const siteName = seoConfig.siteName || siteSettings.businessName || 'StylesIndia';
  const defaultImg = getAbsoluteUrl(seoConfig.defaultOgImage || '/assets/aistudio/stylesindia_80468ad8.png');
  const canonicalUrl = buildCanonicalUrl(path);
  const isPrivate = PRIVATE_NOINDEX_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  const orgNode = {
    '@type': 'ClothingStore',
    '@id': `${origin}/#organization`,
    name: siteName,
    url: origin,
    logo: defaultImg,
    image: defaultImg,
    description: seoConfig.defaultDescription,
    email: siteSettings.contactEmail || 'care@stylesindia.in',
    telephone: siteSettings.contactPhone || undefined,
    priceRange: '₹2,499 - ₹18,999',
    currenciesAccepted: 'INR',
    paymentAccepted: 'Cash on Delivery, Razorpay UPI, Credit Card, Debit Card, NetBanking',
  };

  // Blog detail pages manage their own rich Article + FAQPage JSON-LD
  if (path.startsWith('/blog/')) {
    return {
      key: `blog:${path.replace('/blog/', '')}`,
      title: seoConfig.defaultTitle,
      description: seoConfig.defaultDescription,
      keywords: seoConfig.baseKeywords,
      canonicalUrl,
      ogType: 'article',
      ogImage: defaultImg,
      robots: 'index, follow',
      jsonLd: null,
      skipBodyOverride: true,
    };
  }

  // Product detail pages — full automated Product + Offer + AggregateRating + BreadcrumbList schema
  if (path.startsWith('/product/')) {
    const slug = decodeURIComponent(path.replace('/product/', ''));
    const product = products.find((p) => p.slug === slug || p.id === slug);
    const key = `product:${slug}`;
    const override = findOverride(seoConfig, key);

    if (product) {
      const prodReviews = reviews.filter((r) => r.productId === product.id && r.status === 'published');
      const avgRating =
        prodReviews.length > 0
          ? Number((prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length).toFixed(1))
          : product.rating > 0
            ? product.rating
            : 4.8;
      const reviewCount = prodReviews.length > 0 ? prodReviews.length : product.reviewCount || 0;

      const rawTitle = override?.title || `${product.title} — ${product.categoryName}`;
      const rawDesc =
        override?.description ||
        `Shop ${product.title} in ${product.fabric}. ${product.embroideryDetails} Priced at ₹${product.sellingPrice.toLocaleString('en-IN')} at ${siteName}.`;
      const keywords = dedupeKeywords([
        ...(override?.keywords || []),
        product.title,
        product.categoryName,
        product.fabric.split('(')[0].trim(),
        ...product.colors.slice(0, 3),
        ...(product.occasions || []).slice(0, 3),
        ...seoConfig.baseKeywords.slice(0, 4),
      ]);
      const productImages = (product.images || []).map(getAbsoluteUrl).filter(Boolean);
      const productUrl = buildCanonicalUrl(`/product/${encodeURIComponent(product.slug)}`);

      const productNode: Record<string, unknown> = {
        '@type': 'Product',
        name: product.title,
        description: stripMarkdownAndSpaces(product.description),
        image: productImages.length > 0 ? productImages : [defaultImg],
        sku: product.sku,
        brand: { '@type': 'Brand', name: siteName },
        category: product.categoryName,
        material: product.fabric,
        color: product.colors.join(', '),
        offers: {
          '@type': 'Offer',
          url: productUrl,
          priceCurrency: 'INR',
          price: product.sellingPrice,
          availability: mapSchemaAvailability(product.availabilityStatus),
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: siteName },
        },
      };

      if (reviewCount > 0) {
        productNode.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: avgRating,
          reviewCount,
          bestRating: 5,
          worstRating: 1,
        };
      }

      const breadcrumbNode = {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: product.categoryName,
            item: buildCanonicalUrl(`/shop?category=${encodeURIComponent(product.categorySlug)}`),
          },
          { '@type': 'ListItem', position: 3, name: product.title, item: productUrl },
        ],
      };

      return {
        key,
        title: seoConfig.autoMetaEnabled
          ? fitTitle(rawTitle, siteName, seoConfig.titleTemplate)
          : override?.title || `${product.title} | ${siteName}`,
        description: seoConfig.autoMetaEnabled
          ? fitDescription(rawDesc, seoConfig.defaultDescription)
          : override?.description || product.description,
        keywords,
        canonicalUrl: productUrl,
        ogType: 'product',
        ogImage: productImages[0] || defaultImg,
        robots: override?.noIndex ? 'noindex, nofollow' : 'index, follow',
        jsonLd: seoConfig.autoSchemaEnabled
          ? { '@context': 'https://schema.org', '@graph': [productNode, breadcrumbNode] }
          : null,
      };
    }
  }

  // Known storefront & utility routes
  const routeKey = `route:${path || '/'}`;
  const override = findOverride(seoConfig, routeKey);

  const routeDefs: Record<
    string,
    {
      title: string;
      description: string;
      keywords?: string[];
      schemaType?: string;
      includeFaq?: boolean;
      collectionItems?: Product[];
    }
  > = {
    '/': {
      title: seoConfig.defaultTitle || `${siteName} — Luxury Indian Ethnic Wear`,
      description:
        siteSettings.heroSubheadline && siteSettings.heroSubheadline.length >= 60
          ? `${siteSettings.heroSubheadline} Shop handcrafted Ladies' Unstitched Suits & Kids' Jodhpuri Suits at ${siteName}.`
          : seoConfig.defaultDescription,
      keywords: seoConfig.baseKeywords,
      schemaType: 'WebSite',
    },
    '/shop': {
      title: `Shop All Ethnic Wear — Unstitched & Jodhpuri Suits`,
      description: `Browse ${products.length || 'our curated'} handcrafted Ladies' Unstitched Embroidered Suits and Kids' Jodhpuri Suits. Insured pan-India shipping from ${siteName}.`,
      keywords: ['shop Indian ethnic wear', 'buy unstitched suits online', ...seoConfig.baseKeywords.slice(0, 6)],
      schemaType: 'CollectionPage',
      collectionItems: products.slice(0, 12),
    },
    '/women': {
      title: "Women's Unstitched Embroidered Suits",
      description: `Explore hand-embroidered Chanderi, Banarasi silk, and Lucknowi chikankari unstitched suit sets tailored for weddings and festive occasions at ${siteName}.`,
      keywords: ["women's unstitched suits", 'embroidered salwar suit material', 'Chanderi Banarasi suit'],
      schemaType: 'CollectionPage',
      collectionItems: products.filter((p) => p.categorySlug.includes('ladies') || p.categorySlug.includes('women')).slice(0, 12),
    },
    '/kids': {
      title: "Kids' Royal Jodhpuri Suits & Bandhgalas",
      description: `Shop tailored Kids' Jodhpuri bandhgala suits in silk, velvet, and jacquard for weddings, festivals, and family celebrations at ${siteName}.`,
      keywords: ["kids Jodhpuri suit", 'boys ethnic bandhgala', 'kids wedding wear India'],
      schemaType: 'CollectionPage',
      collectionItems: products.filter((p) => p.categorySlug.includes('kids')).slice(0, 12),
    },
    '/new-arrivals': {
      title: 'New Arrivals — Latest Ethnic Couture',
      description: `Discover the newest hand-embroidered unstitched suits and regal Kids' Jodhpuri ensembles newly released by ${siteName} artisans.`,
      keywords: ['new arrival ethnic wear', 'latest festive suits 2026'],
      schemaType: 'CollectionPage',
      collectionItems: products.filter((p) => p.isNewArrival).slice(0, 12),
    },
    '/blog': {
      title: 'The StylesIndia Journal — Ethnic Fashion Guides',
      description: `Read expert guides on unstitched suit fabrics, dupatta draping, wedding trends, and Kids' Jodhpuri styling from the ${siteName} editorial team.`,
      keywords: ['Indian fashion blog', 'ethnic wear styling guide', 'wedding outfit tips'],
      schemaType: 'Blog',
    },
    '/wholesale': {
      title: 'Wholesale & Bulk Orders — B2B Ethnic Partnerships',
      description:
        pageContent.wholesale?.subheadline ||
        `Partner with ${siteName} for boutique wholesale, festive bulk orders, and custom-embroidered unstitched and Jodhpuri suit collections across India.`,
      keywords: ['ethnic wear wholesale India', 'unstitched suits bulk supplier', 'Jodhpuri suit wholesale'],
      schemaType: 'WebPage',
    },
    '/style-profile': {
      title: 'My Style Profile & Personalized Style Quiz',
      description: `Take the ${siteName} Style Quiz to receive tailored recommendations for unstitched embroidered suits and royal Jodhpuri ensembles matching your taste.`,
      keywords: ['ethnic style quiz', 'personalized Indian wear recommendations'],
      schemaType: 'WebPage',
    },
    '/about': {
      title: `About Us — The ${siteName} Craft & Heritage`,
      description:
        pageContent.about?.subheadline ||
        `Learn how ${siteName} partners with master artisans to craft heirloom Ladies' Unstitched Embroidered Suits and Kids' Jodhpuri couture.`,
      keywords: [`about ${siteName}`, 'Indian ethnic wear artisans', 'hand-embroidered boutique'],
      schemaType: 'AboutPage',
    },
    '/contact': {
      title: `Contact Us — ${siteName} Atelier & Support`,
      description:
        pageContent.contact?.subheadline ||
        `Reach the ${siteName} atelier for sizing advice, bespoke tailoring guidance, wholesale inquiries, and order assistance.`,
      keywords: [`contact ${siteName}`, 'ethnic wear customer care'],
      schemaType: 'ContactPage',
    },
    '/faqs': {
      title: `Frequently Asked Questions — ${siteName}`,
      description: `Find quick answers on unstitched fabric lengths, custom tailoring, insured shipping, COD/Razorpay payments, returns, and wholesale MOQs at ${siteName}.`,
      keywords: ['StylesIndia FAQ', 'ethnic wear shipping FAQ', 'unstitched suit fabric length'],
      schemaType: 'FAQPage',
      includeFaq: true,
    },
    '/support': {
      title: `Customer Support — ${siteName}`,
      description: `Submit a support request or track assistance for your ${siteName} order, return, or styling consultation.`,
      schemaType: 'WebPage',
    },
    '/privacy-policy': {
      title: `Privacy Policy — ${siteName}`,
      description: `Read how ${siteName} protects customer personal information, style preferences, and payment privacy.`,
      schemaType: 'WebPage',
    },
    '/terms': {
      title: `Terms & Conditions — ${siteName}`,
      description: `Review the terms and conditions governing purchases, pricing, and use of the ${siteName} online storefront.`,
      schemaType: 'WebPage',
    },
    '/return-refund-policy': {
      title: `Return & Refund Policy — ${siteName}`,
      description: `Understand ${siteName}'s return window, exchange eligibility, and refund processing timelines for ethnic wear orders.`,
      schemaType: 'WebPage',
    },
    '/shipping-policy': {
      title: `Shipping Policy — ${siteName}`,
      description: `Check dispatch timelines, free insured shipping threshold, and pan-India delivery partner coverage at ${siteName}.`,
      schemaType: 'WebPage',
    },
    '/cookie-policy': {
      title: `Cookie Policy — ${siteName}`,
      description: `Learn how ${siteName} uses essential storage and cookies to preserve your shopping bag and preferences.`,
      schemaType: 'WebPage',
    },
  };

  const def = routeDefs[path] || {
    title: siteName,
    description: seoConfig.defaultDescription,
    keywords: seoConfig.baseKeywords,
    schemaType: 'WebPage',
  };

  const finalTitle = seoConfig.autoMetaEnabled
    ? fitTitle(override?.title || def.title, siteName, seoConfig.titleTemplate)
    : override?.title || def.title;
  const finalDesc = seoConfig.autoMetaEnabled
    ? fitDescription(override?.description || def.description, seoConfig.defaultDescription)
    : override?.description || def.description;
  const finalKeywords = dedupeKeywords([
    ...(override?.keywords || []),
    ...(def.keywords || []),
    ...categories.slice(0, 4).map((c) => c.name),
    ...seoConfig.baseKeywords.slice(0, 5),
  ]);

  const noIndex = override?.noIndex ?? (seoConfig.autoRobotsEnabled && isPrivate);
  const robots = noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large';

  let jsonLd: Record<string, unknown> | null = null;
  if (seoConfig.autoSchemaEnabled && !isPrivate) {
    const graph: Record<string, unknown>[] = [];
    if (path === '/') {
      graph.push(orgNode);
      graph.push({
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        url: origin,
        name: siteName,
        description: finalDesc,
        publisher: { '@id': `${origin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/#/shop?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      });
    } else {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: stripMarkdownAndSpaces(def.title), item: canonicalUrl },
        ],
      });

      if (def.schemaType === 'CollectionPage' && def.collectionItems?.length) {
        graph.push({
          '@type': 'CollectionPage',
          name: finalTitle,
          description: finalDesc,
          url: canonicalUrl,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: def.collectionItems.length,
            itemListElement: def.collectionItems.map((p, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              url: buildCanonicalUrl(`/product/${encodeURIComponent(p.slug)}`),
              name: p.title,
            })),
          },
        });
      } else if (def.includeFaq && pageContent.faqs?.items?.length) {
        graph.push({
          '@type': 'FAQPage',
          mainEntity: pageContent.faqs.items.slice(0, 15).map((item) => ({
            '@type': 'Question',
            name: item.title,
            acceptedAnswer: {
              '@type': 'Answer',
              text: stripMarkdownAndSpaces(item.body),
            },
          })),
        });
      } else {
        graph.push({
          '@type': def.schemaType || 'WebPage',
          name: finalTitle,
          description: finalDesc,
          url: canonicalUrl,
        });
      }
    }
    jsonLd = { '@context': 'https://schema.org', '@graph': graph };
  }

  return {
    key: routeKey,
    title: finalTitle,
    description: finalDesc,
    keywords: finalKeywords,
    canonicalUrl,
    ogType: 'website',
    ogImage: defaultImg,
    robots,
    jsonLd,
  };
}

const AUDITED_STATIC_ROUTES: { path: string; label: string }[] = [
  { path: '/', label: 'Home Page' },
  { path: '/shop', label: 'Shop All Catalog' },
  { path: '/women', label: "Women's Unstitched Suits" },
  { path: '/kids', label: "Kids' Jodhpuri Suits" },
  { path: '/new-arrivals', label: 'New Arrivals' },
  { path: '/wholesale', label: 'Wholesale & Bulk Orders' },
  { path: '/blog', label: 'StylesIndia Journal (Blog)' },
  { path: '/about', label: 'About Us' },
  { path: '/contact', label: 'Contact Us' },
  { path: '/faqs', label: 'FAQs' },
];

function evaluateMetaScore(
  title: string,
  description: string,
  keywords: string[],
  extraChecks: SeoAuditIssue[] = []
): { score: number; issues: SeoAuditIssue[] } {
  const issues: SeoAuditIssue[] = [];
  let score = 100;

  if (!title) {
    score -= 30;
    issues.push({ severity: 'error', message: 'Missing page title.' });
  } else if (title.length < 28) {
    score -= 10;
    issues.push({ severity: 'warning', message: `Title is short (${title.length} chars; aim for 30–60).` });
  } else if (title.length > 65) {
    score -= 10;
    issues.push({ severity: 'warning', message: `Title may truncate (${title.length} chars; aim for 30–60).` });
  } else {
    issues.push({ severity: 'pass', message: `Title length optimal (${title.length} chars).` });
  }

  if (!description) {
    score -= 30;
    issues.push({ severity: 'error', message: 'Missing meta description.' });
  } else if (description.length < 100) {
    score -= 12;
    issues.push({ severity: 'warning', message: `Description is short (${description.length} chars; aim for 120–160).` });
  } else if (description.length > 165) {
    score -= 8;
    issues.push({ severity: 'warning', message: `Description may truncate (${description.length} chars; aim for 120–160).` });
  } else {
    issues.push({ severity: 'pass', message: `Description length optimal (${description.length} chars).` });
  }

  if (keywords.length < 3) {
    score -= 10;
    issues.push({ severity: 'warning', message: 'Add at least 3 relevant focus keywords.' });
  }

  for (const c of extraChecks) {
    if (c.severity === 'error') score -= 18;
    else if (c.severity === 'warning') score -= 7;
    issues.push(c);
  }

  return { score: Math.max(0, Math.min(100, score)), issues };
}

export function runSeoAudit(params: {
  products: Product[];
  categories: Category[];
  reviews: Review[];
  blogs: BlogPost[];
  pageContent: PageContentMap;
  siteSettings: SiteSettings;
  seoConfig: SeoConfig;
}): { overallScore: number; items: SeoAuditItem[]; totalErrors: number; totalWarnings: number } {
  const { products, categories, reviews, blogs, pageContent, siteSettings, seoConfig } = params;
  const items: SeoAuditItem[] = [];

  // Static storefront routes
  for (const r of AUDITED_STATIC_ROUTES) {
    const resolved = resolveRouteSeo({
      path: r.path,
      products,
      categories,
      reviews,
      pageContent,
      siteSettings,
      seoConfig,
    });
    const extra: SeoAuditIssue[] = [];
    if (seoConfig.autoSchemaEnabled && resolved.jsonLd) {
      extra.push({ severity: 'pass', message: 'Structured JSON-LD schema active.' });
    } else if (!seoConfig.autoSchemaEnabled) {
      extra.push({ severity: 'warning', message: 'Structured JSON-LD schema is disabled.' });
    }
    const { score, issues } = evaluateMetaScore(
      resolved.title,
      resolved.description,
      resolved.keywords,
      extra
    );
    items.push({
      key: resolved.key,
      kind: 'page',
      label: r.label,
      path: r.path,
      score,
      resolvedTitle: resolved.title,
      resolvedDescription: resolved.description,
      resolvedKeywords: resolved.keywords,
      issues,
      hasOverride: Boolean(findOverride(seoConfig, resolved.key)),
      sourceTitle: r.label,
      sourceDescription: resolved.description,
    });
  }

  // Products
  for (const p of products) {
    const resolved = resolveRouteSeo({
      path: `/product/${encodeURIComponent(p.slug)}`,
      products,
      categories,
      reviews,
      pageContent,
      siteSettings,
      seoConfig,
    });
    const extra: SeoAuditIssue[] = [];
    if (!p.images || p.images.length === 0) {
      extra.push({ severity: 'error', message: 'Product has no image for social/schema previews.' });
    }
    if (!/^[a-z0-9-]+$/.test(p.slug)) {
      extra.push({ severity: 'warning', message: 'URL slug should use lowercase letters, numbers, and hyphens.' });
    }
    if (p.description.length < 40) {
      extra.push({ severity: 'warning', message: 'Product description is very short for rich snippets.' });
    }
    if (seoConfig.autoSchemaEnabled) {
      extra.push({ severity: 'pass', message: 'Product + Offer schema auto-generated.' });
    }
    const { score, issues } = evaluateMetaScore(
      resolved.title,
      resolved.description,
      resolved.keywords,
      extra
    );
    items.push({
      key: resolved.key,
      kind: 'product',
      label: p.title,
      path: `/product/${p.slug}`,
      score,
      resolvedTitle: resolved.title,
      resolvedDescription: resolved.description,
      resolvedKeywords: resolved.keywords,
      issues,
      hasOverride: Boolean(findOverride(seoConfig, resolved.key)),
      sourceTitle: p.title,
      sourceDescription: p.description,
      sourceCategory: p.categoryName,
      sourceFabric: p.fabric,
      sourcePrice: p.sellingPrice,
    });
  }

  // Published Blogs
  for (const b of blogs.filter((x) => x.status === 'published')) {
    const extra: SeoAuditIssue[] = [];
    if (!b.featuredImageAlt || b.featuredImageAlt.length < 6) {
      extra.push({ severity: 'warning', message: 'Featured image alt text missing (auto-fixed on render).' });
    }
    if (!b.faqs || b.faqs.length === 0) {
      extra.push({ severity: 'warning', message: 'No FAQs attached for FAQPage rich snippet.' });
    } else {
      extra.push({ severity: 'pass', message: `Article + FAQPage schema (${b.faqs.length} FAQs) active.` });
    }
    const { score, issues } = evaluateMetaScore(
      b.seoTitle || b.title,
      b.seoDescription || b.excerpt,
      [b.focusKeyword, ...(b.secondaryKeywords || [])].filter(Boolean),
      extra
    );
    items.push({
      key: `blog:${b.slug}`,
      kind: 'blog',
      label: b.title,
      path: `/blog/${b.slug}`,
      score,
      resolvedTitle: b.seoTitle || b.title,
      resolvedDescription: b.seoDescription || b.excerpt,
      resolvedKeywords: [b.focusKeyword, ...(b.secondaryKeywords || [])].filter(Boolean),
      issues,
      hasOverride: false,
      sourceTitle: b.title,
      sourceDescription: b.excerpt,
      sourceCategory: b.category,
    });
  }

  const overallScore =
    items.length > 0 ? Math.round(items.reduce((sum, it) => sum + it.score, 0) / items.length) : 0;
  let totalErrors = 0;
  let totalWarnings = 0;
  for (const it of items) {
    for (const iss of it.issues) {
      if (iss.severity === 'error') totalErrors += 1;
      else if (iss.severity === 'warning') totalWarnings += 1;
    }
  }
  return { overallScore, items, totalErrors, totalWarnings };
}

export function buildAutoOverridesFromAudit(
  items: SeoAuditItem[],
  existingOverrides: SeoPageOverride[],
  seoConfig: SeoConfig
): SeoPageOverride[] {
  const map = new Map<string, SeoPageOverride>();
  for (const o of existingOverrides) {
    map.set(o.key, o);
  }
  for (const item of items) {
    if (item.kind === 'blog') continue;
    if (item.score >= 95 && item.hasOverride) continue;
    const autoTitle = fitTitle(item.sourceTitle, seoConfig.siteName, seoConfig.titleTemplate, 60);
    const autoDesc = fitDescription(
      item.resolvedDescription || item.sourceDescription,
      seoConfig.defaultDescription,
      120,
      158
    );
    const autoKeywords = dedupeKeywords(
      [
        ...item.resolvedKeywords,
        item.sourceCategory || '',
        ...seoConfig.baseKeywords.slice(0, 4),
      ],
      10
    );
    map.set(item.key, {
      key: item.key,
      title: autoTitle,
      description: autoDesc,
      keywords: autoKeywords,
    });
  }
  return Array.from(map.values()).slice(0, 40);
}
