export type AvailabilityStatus = 'In Stock' | 'Low Stock' | 'Made to Order' | 'Out of Stock';

export type OrderStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'COD' | 'RAZORPAY';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type SupportTicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  images: string[];
  sellingPrice: number;
  originalPrice: number;
  discountPercent: number;
  fabric: string;
  colors: string[];
  embroideryDetails: string;
  availabilityStatus: AvailabilityStatus;
  stockCount: number;
  sku: string;
  careInstructions: string;
  deliveryInfo: string;
  occasions: string[];
  styleTags: string[];
  fitTags: string[];
  isFeatured: boolean;
  isTrending: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  rating: number;
  reviewCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  heroImage: string;
  displayOrder: number;
  isActive: boolean;
}

export interface CustomerStyleProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  heightCm: number | null;
  weightKg: number | null;
  measurementConsent: boolean;
  consentTimestamp: string;
  preferredCategory: string;
  preferredColors: string[];
  preferredStyles: string[];
  occasionPreferences: string[];
  budgetRange: string;
  fitPreference: string;
  quizCompleted: boolean;
  updatedAt?: unknown;
}

export interface SavedAddress {
  id: string;
  uid: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  title: string;
  image: string;
  color: string;
  sizeOrCut: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  sku: string;
}

export interface WishlistItem {
  productId: string;
  title: string;
  image: string;
  sellingPrice: number;
  originalPrice: number;
  categorySlug: string;
}

export interface OrderItemSummary {
  productId: string;
  title: string;
  image: string;
  color: string;
  sizeOrCut: string;
  unitPrice: number;
  quantity: number;
  sku: string;
}

export interface ShippingAddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddressSnapshot;
  items: OrderItemSummary[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: OrderStatus;
  trackingNote?: string;
  orderInstructions?: string;
  deliveryPartner?: string;
  shiprocketOrderId?: string;
  shiprocketShipmentId?: string;
  awbCode?: string;
  courierName?: string;
  trackingUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: 'published' | 'hidden';
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  customerName: string;
  email: string;
  phone?: string;
  category: string;
  orderId?: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  isActive: boolean;
}

export interface SiteSettings {
  announcementText: string;
  heroEyebrow?: string;
  heroHeadline: string;
  heroSubheadline: string;
  businessName?: string;
  contactEmail?: string;
  contactPhone?: string;
  businessHours?: string;
  storeTitle?: string;
  storeAddress?: string;
  footerTagline?: string;
  aboutHeadline?: string;
  aboutBody?: string;
  instagramUrl?: string;
  pinterestUrl?: string;
  facebookUrl?: string;
  freeShippingThreshold: number;
  flatDeliveryCharge: number;
  chatbotWelcomeMessage: string;
  chatbotTone: string;
  recommendationBoostCategory: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestEscalation?: boolean;
  timestamp: string;
}

export interface RecommendationItem {
  product: Product;
  score: number;
  reason: string;
  isComplementary: boolean;
}

export type BlogStatus = 'draft' | 'published';

export type BlogCategory =
  | "Women's Fashion"
  | 'Ethnic Wear'
  | 'Unstitched Suits'
  | 'Kids Fashion'
  | 'Fashion Trends'
  | 'Styling Tips'
  | 'Fashion Guides';

export interface BlogFaq {
  question: string;
  answer: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  featuredImageAlt?: string;
  galleryImages?: string[];
  galleryImageAlts?: string[];
  category: BlogCategory | string;
  tags?: string[];
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords?: string[];
  faqs?: BlogFaq[];
  relatedProductIds?: string[];
  author: string;
  readingTimeMinutes: number;
  isFeatured: boolean;
  status: BlogStatus;
  publishedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PageContentKey =
  | 'wholesale'
  | 'about'
  | 'contact'
  | 'home'
  | 'faqs'
  | 'policies';

export interface PageContentItem {
  id: string;
  eyebrow?: string;
  category?: string;
  title: string;
  body: string;
}

export interface WholesaleTierContent {
  id: string;
  name: string;
  moq: string;
  description: string;
  perks: string[];
  ctaLabel: string;
  highlight?: boolean;
}

export interface PageContentDoc {
  pageKey: PageContentKey;
  eyebrow?: string;
  headline?: string;
  subheadline?: string;
  body?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  images?: string[];
  highlights?: string[];
  items?: PageContentItem[];
  tiers?: WholesaleTierContent[];
  extras?: Record<string, string>;
  updatedAt?: unknown;
}

export type PageContentMap = Record<PageContentKey, PageContentDoc>;

export interface SeoPageOverride {
  key: string; // e.g. 'route:/wholesale' or 'product:chanderi-ivory-suit'
  title: string;
  description: string;
  keywords: string[];
  noIndex?: boolean;
}

export interface SeoConfig {
  autoMetaEnabled: boolean;
  autoSchemaEnabled: boolean;
  autoAltTextEnabled: boolean;
  autoCanonicalEnabled: boolean;
  autoRobotsEnabled: boolean;
  autoSitemapIncludeProducts: boolean;
  siteName: string;
  titleTemplate: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: string;
  baseKeywords: string[];
  robotsDisallowPaths: string[];
  googleVerificationCode: string;
  bingVerificationCode: string;
  pageOverrides: SeoPageOverride[];
  lastAuditScore: number;
  lastOptimizedAt: string;
  updatedAt?: unknown;
}

export interface SeoAuditIssue {
  severity: 'error' | 'warning' | 'pass';
  message: string;
}

export interface SeoAuditItem {
  key: string;
  kind: 'page' | 'product' | 'blog';
  label: string;
  path: string;
  score: number;
  resolvedTitle: string;
  resolvedDescription: string;
  resolvedKeywords: string[];
  issues: SeoAuditIssue[];
  hasOverride: boolean;
  sourceTitle: string;
  sourceDescription: string;
  sourceCategory?: string;
  sourceFabric?: string;
  sourcePrice?: number;
}

export interface PromoPopupConfig {
  enabled: boolean;
  eyebrow: string;
  heading: string;
  discountText: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  footnote: string;
  imageUrl: string;
  startDate: string;
  endDate: string;
  delaySeconds: number;
  updatedAt?: unknown;
}


