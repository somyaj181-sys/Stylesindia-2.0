import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  SEED_CATEGORIES,
  SEED_COUPONS,
  SEED_PRODUCTS,
} from '../data/seedCatalog';
import { SEED_BLOGS, estimateReadingTime, slugifyBlog } from '../data/seedBlogs';
import {
  DEFAULT_PAGE_CONTENT,
  PAGE_CONTENT_KEYS,
  mergePageContent,
} from '../data/defaultPageContent';
import { DEFAULT_SEO_CONFIG, mergeSeoConfig } from '../utils/seoEngine';
import { DEFAULT_PROMO_POPUP, mergePromoPopupConfig } from '../data/defaultPromoPopup';
import {
  BlogPost,
  CartItem,
  Category,
  Coupon,
  CustomerStyleProfile,
  Order,
  OrderItemSummary,
  OrderStatus,
  PageContentDoc,
  PageContentKey,
  PageContentMap,
  PaymentMethod,
  Product,
  PromoPopupConfig,
  Review,
  SavedAddress,
  SeoConfig,
  ShippingAddressSnapshot,
  SiteSettings,
  SupportTicket,
  SupportTicketStatus,
  WishlistItem,
} from '../types/store';

export interface ToastNotice {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;

  products: Product[];
  categories: Category[];
  coupons: Coupon[];
  siteSettings: SiteSettings;
  pageContent: PageContentMap;
  seoConfig: SeoConfig;
  promoPopup: PromoPopupConfig;
  reviews: Review[];
  catalogSyncedToDb: boolean;
  seedDatabaseCatalog: () => Promise<void>;

  cart: CartItem[];
  wishlist: WishlistItem[];
  recentlyViewedIds: string[];
  styleProfile: CustomerStyleProfile | null;
  addresses: SavedAddress[];
  orders: Order[];
  supportTickets: SupportTicket[];

  // Admin collections
  allOrders: Order[];
  allTickets: SupportTicket[];
  allUsers: { id: string; uid: string; displayName: string; role: string }[];
  allReviews: Review[];
  blogs: BlogPost[];
  allBlogs: BlogPost[];
  blogsSyncedToDb: boolean;

  // Cart & Wishlist actions
  addToCart: (product: Product, color: string, sizeOrCut: string, quantity?: number) => Promise<void>;
  updateCartQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (product: Product) => Promise<void>;
  isInWishlist: (productId: string) => boolean;
  trackProductView: (productId: string) => void;

  // Profile, Address, Order, Review, Support, Newsletter
  saveStyleProfile: (data: Omit<CustomerStyleProfile, 'uid' | 'updatedAt'>) => Promise<void>;
  deleteMeasurements: () => Promise<void>;
  saveAddress: (addr: Omit<SavedAddress, 'id' | 'uid'> & { id?: string }) => Promise<void>;
  deleteAddress: (addressId: string) => Promise<void>;
  placeOrder: (payload: {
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
    paymentStatus: 'PENDING' | 'PAID';
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    orderInstructions?: string;
  }) => Promise<Order>;
  cancelOrder: (orderId: string, reason?: string) => Promise<void>;
  submitReview: (payload: { productId: string; rating: number; title: string; comment: string }) => Promise<void>;
  submitSupportTicket: (payload: {
    customerName: string;
    email: string;
    phone?: string;
    category: string;
    orderId?: string;
    subject: string;
    message: string;
  }) => Promise<SupportTicket>;
  subscribeNewsletter: (email: string) => Promise<void>;
  deleteMyAccountData: () => Promise<void>;

  // Admin CRUD actions
  adminSaveProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  adminDeleteProduct: (productId: string) => Promise<void>;
  adminSaveCategory: (category: Omit<Category, 'id'> & { id?: string }) => Promise<void>;
  adminDeleteCategory: (categoryId: string) => Promise<void>;
  adminUpdateOrderStatus: (orderId: string, status: OrderStatus, trackingNote?: string) => Promise<void>;
  adminUpdateOrderShipment: (
    orderId: string,
    shipment: {
      deliveryPartner?: string;
      shiprocketOrderId?: string;
      shiprocketShipmentId?: string;
      awbCode?: string;
      courierName?: string;
      trackingUrl?: string;
      status?: OrderStatus;
      trackingNote?: string;
    }
  ) => Promise<void>;
  adminUpdateTicket: (ticketId: string, status: SupportTicketStatus, adminReply: string) => Promise<void>;
  adminSaveCoupon: (coupon: Omit<Coupon, 'id'> & { id?: string }) => Promise<void>;
  adminDeleteCoupon: (couponId: string) => Promise<void>;
  adminModerateReview: (reviewId: string, status: 'published' | 'hidden') => Promise<void>;
  adminSaveSiteSettings: (settings: SiteSettings) => Promise<void>;
  adminSavePageContent: (pageKey: PageContentKey, content: Partial<PageContentDoc>) => Promise<void>;
  adminResetPageContent: (pageKey: PageContentKey) => Promise<void>;
  adminSaveSeoConfig: (config: SeoConfig) => Promise<void>;
  adminResetSeoConfig: () => Promise<void>;
  adminSavePromoPopup: (config: PromoPopupConfig) => Promise<void>;
  adminResetPromoPopup: () => Promise<void>;
  adminSaveBlog: (blog: Omit<BlogPost, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<BlogPost>;
  adminDeleteBlog: (blogId: string) => Promise<void>;
  adminSeedBlogs: () => Promise<void>;

  // UI Helpers
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  supportOpen: boolean;
  setSupportOpen: (open: boolean) => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  toasts: ToastNotice[];
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const GUEST_CART_KEY = 'stylesindia_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'stylesindia_guest_wishlist_v1';
const RECENT_VIEWED_KEY = 'stylesindia_recent_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);

  const [dbProducts, setDbProducts] = useState<Product[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [dbCoupons, setDbCoupons] = useState<Coupon[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [pageContent, setPageContent] = useState<PageContentMap>(DEFAULT_PAGE_CONTENT);
  const [seoConfig, setSeoConfig] = useState<SeoConfig>(DEFAULT_SEO_CONFIG);
  const [promoPopup, setPromoPopup] = useState<PromoPopupConfig>(DEFAULT_PROMO_POPUP);
  const [reviews, setReviews] = useState<Review[]>([]);

  const [guestCart, setGuestCart] = useState<CartItem[]>(() => readJsonStorage(GUEST_CART_KEY, []));
  const [dbCart, setDbCart] = useState<CartItem[]>([]);
  const [guestWishlist, setGuestWishlist] = useState<WishlistItem[]>(() =>
    readJsonStorage(GUEST_WISHLIST_KEY, [])
  );
  const [dbWishlist, setDbWishlist] = useState<WishlistItem[]>([]);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readJsonStorage(RECENT_VIEWED_KEY, [])
  );

  const [styleProfile, setStyleProfile] = useState<CustomerStyleProfile | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [allTickets, setAllTickets] = useState<SupportTicket[]>([]);
  const [allUsers, setAllUsers] = useState<{ id: string; uid: string; displayName: string; role: string }[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [dbPublishedBlogs, setDbPublishedBlogs] = useState<BlogPost[]>([]);
  const [allBlogs, setAllBlogs] = useState<BlogPost[]>([]);

  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 10000 : 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.emailVerified) return false;
    return user.email === ADMIN_BOOTSTRAP_EMAIL || isAdminDoc;
  }, [user, isAdminDoc]);

  const products = dbProducts.length > 0 ? dbProducts : SEED_PRODUCTS;
  const categories = dbCategories.length > 0 ? dbCategories : SEED_CATEGORIES;
  const coupons = dbCoupons.length > 0 ? dbCoupons : SEED_COUPONS;
  const blogs = dbPublishedBlogs.length > 0 ? dbPublishedBlogs : SEED_BLOGS;
  const blogsSyncedToDb = dbPublishedBlogs.length > 0 || allBlogs.length > 0;
  const catalogSyncedToDb = dbProducts.length > 0;
  const cart = user ? dbCart : guestCart;
  const wishlist = user ? dbWishlist : guestWishlist;

  // Persist guest cart & wishlist
  useEffect(() => {
    if (!user) {
      try {
        window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(guestCart));
      } catch {
        // Ignore storage errors
      }
    }
  }, [guestCart, user]);

  useEffect(() => {
    if (!user) {
      try {
        window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(guestWishlist));
      } catch {
        // Ignore storage errors
      }
    }
  }, [guestWishlist, user]);

  // Listen to public storefront collections (products, categories, active coupons, published reviews, siteSettings)
  useEffect(() => {
    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
        setDbProducts(list);
      },
      (err) => console.error('Products listener error:', err)
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setDbCategories(list);
      },
      (err) => console.error('Categories listener error:', err)
    );

    const unsubCoupons = onSnapshot(
      query(collection(db, 'coupons'), where('isActive', '==', true)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) }));
        setDbCoupons(list);
      },
      (err) => console.error('Coupons listener error:', err)
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), where('status', '==', 'published')),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }));
        setReviews(list);
      },
      (err) => console.error('Reviews listener error:', err)
    );

    const unsubSettings = onSnapshot(
      doc(db, 'siteSettings', 'storefront'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<SiteSettings>;
          setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...data });
        }
      },
      (err) => console.error('Settings listener error:', err)
    );

    const unsubPageContent = onSnapshot(
      collection(db, 'pageContent'),
      (snap) => {
        const next: PageContentMap = { ...DEFAULT_PAGE_CONTENT };
        snap.docs.forEach((d) => {
          const key = d.id as PageContentKey;
          if (PAGE_CONTENT_KEYS.includes(key)) {
            next[key] = mergePageContent(key, d.data() as Partial<PageContentDoc>);
          }
        });
        setPageContent(next);
      },
      (err) => console.error('Page content listener error:', err)
    );

    const unsubSeoConfig = onSnapshot(
      doc(db, 'seoConfig', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSeoConfig(mergeSeoConfig(snap.data() as Partial<SeoConfig>));
        } else {
          setSeoConfig(DEFAULT_SEO_CONFIG);
        }
      },
      (err) => console.error('SEO config listener error:', err)
    );

    const unsubPromoPopup = onSnapshot(
      doc(db, 'promoPopup', 'homepage'),
      (snap) => {
        if (snap.exists()) {
          setPromoPopup(mergePromoPopupConfig(snap.data() as Partial<PromoPopupConfig>));
        } else {
          setPromoPopup(DEFAULT_PROMO_POPUP);
        }
      },
      (err) => console.error('Promo popup listener error:', err)
    );

    const unsubBlogs = onSnapshot(
      query(collection(db, 'blogs'), where('status', '==', 'published')),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
        setDbPublishedBlogs(list);
      },
      (err) => console.error('Blogs listener error:', err)
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubCoupons();
      unsubReviews();
      unsubSettings();
      unsubPageContent();
      unsubSeoConfig();
      unsubPromoPopup();
      unsubBlogs();
    };
  }, []);

  // Auth listener & user account bootstrap + guest cart merge
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setIsAdminDoc(false);
        setDbCart([]);
        setDbWishlist([]);
        setStyleProfile(null);
        setAddresses([]);
        setOrders([]);
        setSupportTickets([]);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        setIsAdminDoc(adminSnap.exists());
      } catch {
        setIsAdminDoc(false);
      }

      // Ensure user doc exists
      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const existingUser = await getDoc(userRef);
        if (!existingUser.exists()) {
          await setDoc(userRef, {
            uid: firebaseUser.uid,
            displayName: (firebaseUser.displayName || 'StylesIndia Guest').slice(0, 120),
            role: 'customer',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.error('Failed to ensure user account document:', err);
      }

      // Merge any guest cart items into Firestore cart
      const pendingGuestCart = readJsonStorage<CartItem[]>(GUEST_CART_KEY, []);
      if (pendingGuestCart.length > 0) {
        for (const item of pendingGuestCart) {
          const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
          try {
            await setDoc(doc(db, 'users', firebaseUser.uid, 'cart', safeId), {
              uid: firebaseUser.uid,
              productId: item.productId,
              title: item.title.slice(0, 160),
              image: item.image.slice(0, 500),
              color: item.color.slice(0, 60),
              sizeOrCut: item.sizeOrCut.slice(0, 60),
              unitPrice: item.unitPrice,
              originalPrice: item.originalPrice,
              quantity: Math.min(20, Math.max(1, item.quantity)),
              sku: item.sku.slice(0, 64),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            console.error('Merge cart item failed:', err);
          }
        }
        setGuestCart([]);
        window.localStorage.removeItem(GUEST_CART_KEY);
      }
    });

    return () => unsub();
  }, []);

  // Seed catalog automatically into Firestore when an admin logs in and catalog is empty
  const seedDatabaseCatalog = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const batch = writeBatch(db);
      for (const cat of SEED_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          heroImage: cat.heroImage,
          displayOrder: cat.displayOrder,
          isActive: cat.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const prod of SEED_PRODUCTS) {
        batch.set(doc(db, 'products', prod.id), {
          title: prod.title,
          slug: prod.slug,
          description: prod.description,
          categoryId: prod.categoryId,
          categorySlug: prod.categorySlug,
          categoryName: prod.categoryName,
          images: prod.images,
          sellingPrice: prod.sellingPrice,
          originalPrice: prod.originalPrice,
          discountPercent: prod.discountPercent,
          fabric: prod.fabric,
          colors: prod.colors,
          embroideryDetails: prod.embroideryDetails,
          availabilityStatus: prod.availabilityStatus,
          stockCount: prod.stockCount,
          sku: prod.sku,
          careInstructions: prod.careInstructions,
          deliveryInfo: prod.deliveryInfo,
          occasions: prod.occasions,
          styleTags: prod.styleTags,
          fitTags: prod.fitTags,
          isFeatured: prod.isFeatured,
          isTrending: prod.isTrending,
          isNewArrival: prod.isNewArrival,
          isBestSeller: prod.isBestSeller,
          rating: prod.rating,
          reviewCount: prod.reviewCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const cpn of SEED_COUPONS) {
        batch.set(doc(db, 'coupons', cpn.id), {
          code: cpn.code,
          description: cpn.description,
          discountType: cpn.discountType,
          discountValue: cpn.discountValue,
          minOrderValue: cpn.minOrderValue,
          maxDiscount: cpn.maxDiscount ?? cpn.discountValue,
          isActive: cpn.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'siteSettings', 'storefront'), {
        ...DEFAULT_SITE_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      notify('StylesIndia catalog initialized in database.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  }, [isAdmin, notify]);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDocs(collection(db, 'products'));
        if (!cancelled && snap.empty) {
          await seedDatabaseCatalog();
        }
      } catch (err) {
        console.error('Auto-seed check error:', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin, seedDatabaseCatalog]);

  // Authenticated user-scoped live listeners
  useEffect(() => {
    if (!authReady || !user) return;

    const uid = user.uid;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid, 'private', 'profile'),
      (snap) => {
        if (snap.exists()) {
          setStyleProfile(snap.data() as CustomerStyleProfile);
        } else {
          setStyleProfile(null);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/profile`)
    );

    const unsubCart = onSnapshot(
      collection(db, 'users', uid, 'cart'),
      (snap) => {
        setDbCart(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CartItem, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/cart`)
    );

    const unsubWishlist = onSnapshot(
      collection(db, 'users', uid, 'wishlist'),
      (snap) => {
        setDbWishlist(snap.docs.map((d) => d.data() as WishlistItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/wishlist`)
    );

    const unsubAddresses = onSnapshot(
      collection(db, 'users', uid, 'addresses'),
      (snap) => {
        setAddresses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedAddress, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/addresses`)
    );

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => (b.orderNumber > a.orderNumber ? 1 : -1));
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubTickets = onSnapshot(
      query(collection(db, 'supportTickets'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
          .sort((a, b) => (b.ticketNumber > a.ticketNumber ? 1 : -1));
        setSupportTickets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportTickets')
    );

    return () => {
      unsubProfile();
      unsubCart();
      unsubWishlist();
      unsubAddresses();
      unsubOrders();
      unsubTickets();
    };
  }, [authReady, user]);

  // Admin-wide listeners
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAllOrders([]);
      setAllTickets([]);
      setAllUsers([]);
      setAllReviews([]);
      return;
    }

    const unsubAllOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
          .sort((a, b) => (b.orderNumber > a.orderNumber ? 1 : -1));
        setAllOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );

    const unsubAllTickets = onSnapshot(
      collection(db, 'supportTickets'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }))
          .sort((a, b) => (b.ticketNumber > a.ticketNumber ? 1 : -1));
        setAllTickets(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'supportTickets')
    );

    const unsubAllUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAllUsers(
          snap.docs.map((d) => {
            const data = d.data() as { uid: string; displayName: string; role: string };
            return { id: d.id, uid: data.uid, displayName: data.displayName, role: data.role };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    const unsubAllReviews = onSnapshot(
      collection(db, 'reviews'),
      (snap) => {
        setAllReviews(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );

    const unsubAllBlogs = onSnapshot(
      collection(db, 'blogs'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<BlogPost, 'id'>) }))
          .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
        setAllBlogs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'blogs')
    );

    return () => {
      unsubAllOrders();
      unsubAllTickets();
      unsubAllUsers();
      unsubAllReviews();
      unsubAllBlogs();
    };
  }, [authReady, isAdmin]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Welcome to StylesIndia.', 'success');
    } catch (err) {
      console.error('Sign in failed:', err);
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        notify(
          `Domain "${host}" is not authorized in Firebase (auth/unauthorized-domain). Add "${host}" under Authentication → Settings → Authorized domains.`,
          'error'
        );
      } else if (code === 'auth/popup-blocked') {
        notify('Sign-in popup was blocked by your browser (auth/popup-blocked). Please allow popups for this site and try again.', 'error');
      } else if (code === 'auth/popup-closed-by-user') {
        notify('Sign-in window was closed before completing login (auth/popup-closed-by-user).', 'info');
      } else if (code === 'auth/cancelled-popup-request') {
        notify('Another sign-in window is already open (auth/cancelled-popup-request). Please close it and try again.', 'info');
      } else if (code === 'auth/operation-not-allowed') {
        notify('Google Sign-In is disabled in Firebase Authentication settings (auth/operation-not-allowed).', 'error');
      } else if (code === 'auth/network-request-failed') {
        notify('Network error during sign-in (auth/network-request-failed). Please check your connection and try again.', 'error');
      } else {
        const detail = (err as { message?: string })?.message || '';
        notify(`Sign-in failed${code ? ` (${code})` : ''}${detail && !code ? `: ${detail.slice(0, 120)}` : ''}.`, 'error');
      }
    }
  }, [notify]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    notify('You have been signed out.', 'info');
  }, [notify]);

  const trackProductView = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [productId, ...prev.filter((id) => id !== productId)].slice(0, 8);
      try {
        window.localStorage.setItem(RECENT_VIEWED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const addToCart = useCallback(
    async (product: Product, color: string, sizeOrCut: string, quantity = 1) => {
      const itemId = `${product.id}_${color}_${sizeOrCut}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 120);

      const safeQty = Math.min(20, Math.max(1, quantity));

      if (!user) {
        setGuestCart((prev) => {
          const existing = prev.find((i) => i.id === itemId);
          if (existing) {
            return prev.map((i) =>
              i.id === itemId ? { ...i, quantity: Math.min(20, i.quantity + safeQty) } : i
            );
          }
          return [
            ...prev,
            {
              id: itemId,
              productId: product.id,
              title: product.title,
              image: product.images[0] || '',
              color,
              sizeOrCut,
              unitPrice: product.sellingPrice,
              originalPrice: product.originalPrice,
              quantity: safeQty,
              sku: product.sku,
            },
          ];
        });
        notify(`Added ${product.title} to your bag.`, 'success');
        setCartDrawerOpen(true);
        return;
      }

      const ref = doc(db, 'users', user.uid, 'cart', itemId);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const currentQty = (snap.data().quantity as number) || 1;
          await updateDoc(ref, {
            quantity: Math.min(20, currentQty + safeQty),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            uid: user.uid,
            productId: product.id,
            title: product.title.slice(0, 160),
            image: (product.images[0] || '').slice(0, 500),
            color: color.slice(0, 60),
            sizeOrCut: sizeOrCut.slice(0, 60),
            unitPrice: product.sellingPrice,
            originalPrice: product.originalPrice,
            quantity: safeQty,
            sku: product.sku.slice(0, 64),
            updatedAt: serverTimestamp(),
          });
        }
        notify(`Added ${product.title} to your bag.`, 'success');
        setCartDrawerOpen(true);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [user, notify]
  );

  const updateCartQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      if (quantity <= 0) {
        if (!user) {
          setGuestCart((prev) => prev.filter((i) => i.id !== itemId));
          return;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'cart', itemId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart/${itemId}`);
        }
        return;
      }

      const clamped = Math.min(20, Math.max(1, quantity));
      if (!user) {
        setGuestCart((prev) => prev.map((i) => (i.id === itemId ? { ...i, quantity: clamped } : i)));
        return;
      }
      try {
        await updateDoc(doc(db, 'users', user.uid, 'cart', itemId), {
          quantity: clamped,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [user]
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      if (!user) {
        setGuestCart((prev) => prev.filter((i) => i.id !== itemId));
        notify('Item removed from bag.', 'info');
        return;
      }
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'cart', itemId));
        notify('Item removed from bag.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart/${itemId}`);
      }
    },
    [user, notify]
  );

  const clearCart = useCallback(async () => {
    if (!user) {
      setGuestCart([]);
      return;
    }
    try {
      const snap = await getDocs(collection(db, 'users', user.uid, 'cart'));
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart`);
    }
  }, [user]);

  const isInWishlist = useCallback(
    (productId: string) => wishlist.some((w) => w.productId === productId),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      const exists = wishlist.some((w) => w.productId === product.id);
      if (!user) {
        if (exists) {
          setGuestWishlist((prev) => prev.filter((w) => w.productId !== product.id));
          notify('Removed from wishlist.', 'info');
        } else {
          setGuestWishlist((prev) => [
            ...prev,
            {
              productId: product.id,
              title: product.title,
              image: product.images[0] || '',
              sellingPrice: product.sellingPrice,
              originalPrice: product.originalPrice,
              categorySlug: product.categorySlug,
            },
          ]);
          notify('Saved to your wishlist.', 'success');
        }
        return;
      }

      const ref = doc(db, 'users', user.uid, 'wishlist', product.id);
      try {
        if (exists) {
          await deleteDoc(ref);
          notify('Removed from wishlist.', 'info');
        } else {
          await setDoc(ref, {
            uid: user.uid,
            productId: product.id,
            title: product.title.slice(0, 160),
            image: (product.images[0] || '').slice(0, 500),
            sellingPrice: product.sellingPrice,
            originalPrice: product.originalPrice,
            categorySlug: product.categorySlug.slice(0, 128),
            addedAt: serverTimestamp(),
          });
          notify('Saved to your wishlist.', 'success');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/wishlist/${product.id}`);
      }
    },
    [user, wishlist, notify]
  );

  const saveStyleProfile = useCallback(
    async (data: Omit<CustomerStyleProfile, 'uid' | 'updatedAt'>) => {
      if (!user) {
        notify('Please sign in with Google to save your Style Profile.', 'info');
        await signInWithGoogle();
        return;
      }
      const ref = doc(db, 'users', user.uid, 'private', 'profile');
      try {
        await setDoc(ref, {
          uid: user.uid,
          fullName: data.fullName.trim().slice(0, 120),
          email: data.email.trim().slice(0, 160),
          phone: (data.phone || '').trim().slice(0, 32),
          heightCm: data.measurementConsent ? data.heightCm : null,
          weightKg: data.measurementConsent ? data.weightKg : null,
          measurementConsent: data.measurementConsent,
          consentTimestamp: data.measurementConsent
            ? data.consentTimestamp || new Date().toISOString()
            : '',
          preferredCategory: data.preferredCategory.slice(0, 120),
          preferredColors: data.preferredColors.slice(0, 10),
          preferredStyles: data.preferredStyles.slice(0, 10),
          occasionPreferences: data.occasionPreferences.slice(0, 10),
          budgetRange: data.budgetRange.slice(0, 64),
          fitPreference: data.fitPreference.slice(0, 64),
          quizCompleted: data.quizCompleted,
          updatedAt: serverTimestamp(),
        });
        notify('Your Style Profile has been saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/private/profile`);
      }
    },
    [user, notify, signInWithGoogle]
  );

  const deleteMeasurements = useCallback(async () => {
    if (!user || !styleProfile) return;
    const ref = doc(db, 'users', user.uid, 'private', 'profile');
    try {
      await updateDoc(ref, {
        heightCm: null,
        weightKg: null,
        measurementConsent: false,
        consentTimestamp: '',
        updatedAt: serverTimestamp(),
      });
      notify('Personal measurements removed from your profile.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/profile`);
    }
  }, [user, styleProfile, notify]);

  const saveAddress = useCallback(
    async (addr: Omit<SavedAddress, 'id' | 'uid'> & { id?: string }) => {
      if (!user) return;
      const addressId = addr.id || `addr_${Date.now()}`;
      const ref = doc(db, 'users', user.uid, 'addresses', addressId);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            label: addr.label.trim().slice(0, 40),
            fullName: addr.fullName.trim().slice(0, 120),
            phone: addr.phone.trim().slice(0, 32),
            line1: addr.line1.trim().slice(0, 200),
            line2: (addr.line2 || '').trim().slice(0, 200),
            city: addr.city.trim().slice(0, 100),
            state: addr.state.trim().slice(0, 100),
            postalCode: addr.postalCode.trim().slice(0, 20),
            isDefault: addr.isDefault,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            uid: user.uid,
            label: addr.label.trim().slice(0, 40),
            fullName: addr.fullName.trim().slice(0, 120),
            phone: addr.phone.trim().slice(0, 32),
            line1: addr.line1.trim().slice(0, 200),
            line2: (addr.line2 || '').trim().slice(0, 200),
            city: addr.city.trim().slice(0, 100),
            state: addr.state.trim().slice(0, 100),
            postalCode: addr.postalCode.trim().slice(0, 20),
            isDefault: addr.isDefault,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        notify('Shipping address saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/addresses/${addressId}`);
      }
    },
    [user, notify]
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      if (!user) return;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'addresses', addressId));
        notify('Address removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/addresses/${addressId}`);
      }
    },
    [user, notify]
  );

  const placeOrder: StoreContextValue['placeOrder'] = useCallback(
    async (payload) => {
      if (!user) {
        throw new Error('Please sign in to place an order.');
      }
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const orderNumber = `SI-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 900000))}`;
      const status: OrderStatus = payload.paymentMethod === 'RAZORPAY' ? 'Confirmed' : 'Order Placed';

      const docData = {
        orderNumber,
        userId: user.uid,
        customerName: payload.customerName.trim().slice(0, 120),
        customerEmail: payload.customerEmail.trim().slice(0, 160),
        customerPhone: payload.customerPhone.trim().slice(0, 32),
        shippingAddress: {
          fullName: payload.shippingAddress.fullName.trim().slice(0, 120),
          phone: payload.shippingAddress.phone.trim().slice(0, 32),
          line1: payload.shippingAddress.line1.trim().slice(0, 200),
          line2: (payload.shippingAddress.line2 || '').trim().slice(0, 200),
          city: payload.shippingAddress.city.trim().slice(0, 100),
          state: payload.shippingAddress.state.trim().slice(0, 100),
          postalCode: payload.shippingAddress.postalCode.trim().slice(0, 20),
        },
        items: payload.items.slice(0, 30),
        subtotal: payload.subtotal,
        discountAmount: payload.discountAmount,
        couponCode: (payload.couponCode || '').slice(0, 40),
        deliveryCharge: payload.deliveryCharge,
        totalAmount: payload.totalAmount,
        paymentMethod: payload.paymentMethod,
        paymentStatus: payload.paymentStatus,
        razorpayOrderId: (payload.razorpayOrderId || '').slice(0, 100),
        razorpayPaymentId: (payload.razorpayPaymentId || '').slice(0, 100),
        status,
        orderInstructions: (payload.orderInstructions || '').trim().slice(0, 500),
        trackingNote:
          payload.paymentMethod === 'RAZORPAY'
            ? 'Payment verified via Razorpay. Your order is queued for quality check at our Jaipur atelier.'
            : 'Cash on Delivery order received. Our team will confirm dispatch shortly.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'orders', orderId), docData);
        await clearCart();
        return { id: orderId, ...docData };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }
    },
    [user, clearCart]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason?: string) => {
      if (!user) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status: 'Cancelled',
          trackingNote: (reason || 'Cancelled by customer prior to dispatch.').slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        notify('Order cancelled successfully.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [user, notify]
  );

  const submitReview = useCallback(
    async (payload: { productId: string; rating: number; title: string; comment: string }) => {
      if (!user) {
        notify('Please sign in to post a review.', 'info');
        return;
      }
      if (!catalogSyncedToDb) {
        notify('Reviews will sync as soon as the storefront catalog is initialized by an admin.', 'info');
        return;
      }
      const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const verifiedPurchase = orders.some((o) =>
        o.items.some((i) => i.productId === payload.productId)
      );
      try {
        await setDoc(doc(db, 'reviews', reviewId), {
          productId: payload.productId,
          userId: user.uid,
          authorName: (user.displayName || 'StylesIndia Customer').slice(0, 100),
          rating: Math.min(5, Math.max(1, payload.rating)),
          title: payload.title.trim().slice(0, 140),
          comment: payload.comment.trim().slice(0, 1500),
          verifiedPurchase,
          status: 'published',
          createdAt: serverTimestamp(),
        });
        notify('Thank you for sharing your review.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
      }
    },
    [user, catalogSyncedToDb, orders, notify]
  );

  const submitSupportTicket: StoreContextValue['submitSupportTicket'] = useCallback(
    async (payload) => {
      const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const ticketNumber = `SUP-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 90000))}`;
      const docData = {
        ticketNumber,
        userId: user?.uid || 'guest',
        customerName: payload.customerName.trim().slice(0, 120),
        email: payload.email.trim().slice(0, 160),
        phone: (payload.phone || '').trim().slice(0, 32),
        category: payload.category.trim().slice(0, 80),
        orderId: (payload.orderId || '').trim().slice(0, 64),
        subject: payload.subject.trim().slice(0, 160),
        message: payload.message.trim().slice(0, 3000),
        status: 'Open' as SupportTicketStatus,
        adminReply: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'supportTickets', ticketId), docData);
        notify(`Support ticket ${ticketNumber} created.`, 'success');
        return { id: ticketId, ...docData };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `supportTickets/${ticketId}`);
      }
    },
    [user, notify]
  );

  const subscribeNewsletter = useCallback(
    async (email: string) => {
      const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'newsletterSubscribers', subId), {
          email: email.trim().toLowerCase().slice(0, 160),
          createdAt: serverTimestamp(),
        });
        notify('Welcome to the StylesIndia Journal.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${subId}`);
      }
    },
    [notify]
  );

  const deleteMyAccountData = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', uid, 'private', 'profile'));
      addresses.forEach((a) => batch.delete(doc(db, 'users', uid, 'addresses', a.id)));
      dbCart.forEach((c) => batch.delete(doc(db, 'users', uid, 'cart', c.id)));
      dbWishlist.forEach((w) => batch.delete(doc(db, 'users', uid, 'wishlist', w.productId)));
      batch.delete(doc(db, 'users', uid));
      await batch.commit();
      await firebaseSignOut(auth);
      notify('Your profile, measurements, and saved account data have been deleted.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [user, addresses, dbCart, dbWishlist, notify]);

  // --- Admin Mutations ---
  const adminSaveProduct: StoreContextValue['adminSaveProduct'] = useCallback(
    async (prod) => {
      if (!isAdmin) return;
      const productId = prod.id || `prod_${Date.now()}`;
      const ref = doc(db, 'products', productId);
      const discountPercent =
        prod.originalPrice > 0
          ? Math.max(0, Math.min(95, Math.round(((prod.originalPrice - prod.sellingPrice) / prod.originalPrice) * 100)))
          : 0;

      const payload = {
        title: prod.title.trim().slice(0, 160),
        slug: prod.slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '')
          .slice(0, 180) || `product-${Date.now()}`,
        description: prod.description.trim().slice(0, 4000),
        categoryId: prod.categoryId.slice(0, 128),
        categorySlug: prod.categorySlug.slice(0, 128),
        categoryName: prod.categoryName.slice(0, 120),
        images: prod.images.filter(Boolean).slice(0, 8),
        sellingPrice: Number(prod.sellingPrice),
        originalPrice: Math.max(Number(prod.originalPrice), Number(prod.sellingPrice)),
        discountPercent,
        fabric: prod.fabric.trim().slice(0, 200),
        colors: prod.colors.filter(Boolean).slice(0, 10),
        embroideryDetails: prod.embroideryDetails.trim().slice(0, 1000),
        availabilityStatus: prod.availabilityStatus,
        stockCount: Math.max(0, Number(prod.stockCount)),
        sku: prod.sku.trim().slice(0, 64),
        careInstructions: prod.careInstructions.trim().slice(0, 600),
        deliveryInfo: prod.deliveryInfo.trim().slice(0, 400),
        occasions: (prod.occasions || []).slice(0, 10),
        styleTags: (prod.styleTags || []).slice(0, 10),
        fitTags: (prod.fitTags || []).slice(0, 10),
        isFeatured: Boolean(prod.isFeatured),
        isTrending: Boolean(prod.isTrending),
        isNewArrival: Boolean(prod.isNewArrival),
        isBestSeller: Boolean(prod.isBestSeller),
        rating: Number(prod.rating || 4.8),
        reviewCount: Number(prod.reviewCount || 0),
        updatedAt: serverTimestamp(),
      };

      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, payload);
          notify('Product updated.', 'success');
        } else {
          await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
          notify('New product published.', 'success');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `products/${productId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminDeleteProduct = useCallback(
    async (productId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'products', productId));
        notify('Product deleted from catalog.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminSaveCategory: StoreContextValue['adminSaveCategory'] = useCallback(
    async (cat) => {
      if (!isAdmin) return;
      const catId = cat.id || `cat_${Date.now()}`;
      const ref = doc(db, 'categories', catId);
      const payload = {
        name: cat.name.trim().slice(0, 120),
        slug: cat.slug
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/(^-|-$)/g, '')
          .slice(0, 120),
        description: cat.description.trim().slice(0, 600),
        heroImage: cat.heroImage.trim().slice(0, 500),
        displayOrder: Number(cat.displayOrder) || 1,
        isActive: Boolean(cat.isActive),
        updatedAt: serverTimestamp(),
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
        }
        notify('Category saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `categories/${catId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminDeleteCategory = useCallback(
    async (categoryId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'categories', categoryId));
        notify('Category removed.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminUpdateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus, trackingNote?: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status,
          trackingNote: (trackingNote || `Order status updated to ${status}.`).slice(0, 300),
          updatedAt: serverTimestamp(),
        });
        notify(`Order updated to ${status}.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminUpdateOrderShipment: StoreContextValue['adminUpdateOrderShipment'] = useCallback(
    async (orderId, shipment) => {
      if (!isAdmin) return;
      try {
        const cleanUrl = (shipment.trackingUrl || '').trim();
        const safeUrl =
          cleanUrl && (cleanUrl.startsWith('https://') || cleanUrl.startsWith('http://'))
            ? cleanUrl.slice(0, 400)
            : '';

        const updatePayload: Record<string, unknown> = {
          deliveryPartner: (shipment.deliveryPartner || 'Shiprocket').trim().slice(0, 60),
          shiprocketOrderId: (shipment.shiprocketOrderId || '').trim().slice(0, 80),
          shiprocketShipmentId: (shipment.shiprocketShipmentId || '').trim().slice(0, 80),
          awbCode: (shipment.awbCode || '').trim().slice(0, 80),
          courierName: (shipment.courierName || '').trim().slice(0, 120),
          trackingUrl: safeUrl,
          updatedAt: serverTimestamp(),
        };
        if (shipment.status) {
          updatePayload.status = shipment.status;
        }
        if (shipment.trackingNote !== undefined) {
          updatePayload.trackingNote = shipment.trackingNote.trim().slice(0, 300);
        }
        await updateDoc(doc(db, 'orders', orderId), updatePayload);
        notify('Shiprocket dispatch details saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminUpdateTicket = useCallback(
    async (ticketId: string, status: SupportTicketStatus, adminReply: string) => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'supportTickets', ticketId), {
          status,
          adminReply: adminReply.trim().slice(0, 2000),
          updatedAt: serverTimestamp(),
        });
        notify('Support ticket updated.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticketId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminSaveCoupon: StoreContextValue['adminSaveCoupon'] = useCallback(
    async (cpn) => {
      if (!isAdmin) return;
      const couponId = cpn.id || `coupon_${cpn.code.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
      const ref = doc(db, 'coupons', couponId);
      const payload = {
        code: cpn.code.trim().toUpperCase().slice(0, 32),
        description: cpn.description.trim().slice(0, 240),
        discountType: cpn.discountType,
        discountValue: Number(cpn.discountValue),
        minOrderValue: Number(cpn.minOrderValue),
        maxDiscount: Number(cpn.maxDiscount || cpn.discountValue),
        isActive: Boolean(cpn.isActive),
        updatedAt: serverTimestamp(),
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
        }
        notify(`Coupon ${payload.code} saved.`, 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `coupons/${couponId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminDeleteCoupon = useCallback(
    async (couponId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'coupons', couponId));
        notify('Coupon deleted.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `coupons/${couponId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminModerateReview = useCallback(
    async (reviewId: string, status: 'published' | 'hidden') => {
      if (!isAdmin) return;
      try {
        await updateDoc(doc(db, 'reviews', reviewId), { status });
        notify(`Review marked as ${status}.`, 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminSaveSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      if (!isAdmin) return;
      const sanitizeUrl = (val?: string) => {
        const t = (val || '').trim();
        if (t && (t.startsWith('https://') || t.startsWith('http://'))) {
          return t.slice(0, 240);
        }
        return '';
      };
      try {
        await setDoc(doc(db, 'siteSettings', 'storefront'), {
          announcementText: (settings.announcementText || '').trim().slice(0, 240),
          heroEyebrow: (settings.heroEyebrow || '').trim().slice(0, 100),
          heroHeadline: (settings.heroHeadline || '').trim().slice(0, 160),
          heroSubheadline: (settings.heroSubheadline || '').trim().slice(0, 400),
          businessName: (settings.businessName || '').trim().slice(0, 120),
          contactEmail: (settings.contactEmail || '').trim().slice(0, 160),
          contactPhone: (settings.contactPhone || '').trim().slice(0, 40),
          businessHours: (settings.businessHours || '').trim().slice(0, 120),
          storeTitle: (settings.storeTitle || '').trim().slice(0, 120),
          storeAddress: (settings.storeAddress || '').trim().slice(0, 400),
          footerTagline: (settings.footerTagline || '').trim().slice(0, 400),
          aboutHeadline: (settings.aboutHeadline || '').trim().slice(0, 180),
          aboutBody: (settings.aboutBody || '').trim().slice(0, 1200),
          instagramUrl: sanitizeUrl(settings.instagramUrl),
          pinterestUrl: sanitizeUrl(settings.pinterestUrl),
          facebookUrl: sanitizeUrl(settings.facebookUrl),
          freeShippingThreshold: Math.max(0, Number(settings.freeShippingThreshold) || 0),
          flatDeliveryCharge: Math.max(0, Number(settings.flatDeliveryCharge) || 0),
          chatbotWelcomeMessage: (settings.chatbotWelcomeMessage || '').trim().slice(0, 500),
          chatbotTone: (settings.chatbotTone || '').trim().slice(0, 200),
          recommendationBoostCategory: (settings.recommendationBoostCategory || '').slice(0, 120),
          updatedAt: serverTimestamp(),
        });
        notify('Storefront content & address saved.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteSettings/storefront');
      }
    },
    [isAdmin, notify]
  );

  const adminSavePageContent = useCallback(
    async (pageKey: PageContentKey, content: Partial<PageContentDoc>) => {
      if (!isAdmin) return;
      const cleanImages = (content.images || [])
        .map((u) => (u || '').trim().slice(0, 500))
        .filter(Boolean)
        .slice(0, 4);
      const cleanHighlights = (content.highlights || [])
        .map((h) => (h || '').trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 8);
      const cleanItems = (content.items || [])
        .slice(0, 30)
        .map((item, idx) => ({
          id: (item.id || `item-${idx + 1}`).trim().slice(0, 80),
          eyebrow: (item.eyebrow || '').trim().slice(0, 60),
          category: (item.category || '').trim().slice(0, 80),
          title: (item.title || '').trim().slice(0, 240),
          body: (item.body || '').trim().slice(0, 2000),
        }));
      const cleanTiers = (content.tiers || [])
        .slice(0, 6)
        .map((tier, idx) => ({
          id: (tier.id || `tier-${idx + 1}`).trim().slice(0, 80),
          name: (tier.name || '').trim().slice(0, 100),
          moq: (tier.moq || '').trim().slice(0, 60),
          description: (tier.description || '').trim().slice(0, 400),
          perks: (tier.perks || [])
            .map((p) => (p || '').trim().slice(0, 160))
            .filter(Boolean)
            .slice(0, 8),
          ctaLabel: (tier.ctaLabel || '').trim().slice(0, 80),
          highlight: Boolean(tier.highlight),
        }));
      const cleanExtras: Record<string, string> = {};
      if (content.extras && typeof content.extras === 'object') {
        Object.entries(content.extras)
          .slice(0, 24)
          .forEach(([k, v]) => {
            const safeKey = k.trim().slice(0, 60);
            if (safeKey) cleanExtras[safeKey] = String(v ?? '').trim().slice(0, 800);
          });
      }

      const payload: Record<string, unknown> = {
        pageKey,
        eyebrow: (content.eyebrow || '').trim().slice(0, 120),
        headline: (content.headline || '').trim().slice(0, 220),
        subheadline: (content.subheadline || '').trim().slice(0, 800),
        body: (content.body || '').trim().slice(0, 4000),
        primaryCtaLabel: (content.primaryCtaLabel || '').trim().slice(0, 80),
        secondaryCtaLabel: (content.secondaryCtaLabel || '').trim().slice(0, 80),
        images: cleanImages,
        highlights: cleanHighlights,
        items: cleanItems,
        tiers: cleanTiers,
        extras: cleanExtras,
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'pageContent', pageKey), payload);
        notify('Page content saved and live.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `pageContent/${pageKey}`);
      }
    },
    [isAdmin, notify]
  );

  const adminResetPageContent = useCallback(
    async (pageKey: PageContentKey) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'pageContent', pageKey));
        setPageContent((prev) => ({
          ...prev,
          [pageKey]: DEFAULT_PAGE_CONTENT[pageKey],
        }));
        notify('Page restored to default content.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `pageContent/${pageKey}`);
      }
    },
    [isAdmin, notify]
  );

  const adminSaveSeoConfig = useCallback(
    async (config: SeoConfig) => {
      if (!isAdmin) return;
      const cleanKeywords = (config.baseKeywords || [])
        .map((k) => k.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 20);
      const cleanRobots = (config.robotsDisallowPaths || [])
        .map((p) => p.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 20);
      const cleanOverrides = (config.pageOverrides || [])
        .slice(0, 40)
        .map((o) => ({
          key: (o.key || '').trim().slice(0, 180),
          title: (o.title || '').trim().slice(0, 120),
          description: (o.description || '').trim().slice(0, 300),
          keywords: (o.keywords || [])
            .map((k) => k.trim().slice(0, 60))
            .filter(Boolean)
            .slice(0, 12),
          noIndex: Boolean(o.noIndex),
        }))
        .filter((o) => o.key);

      const payload: Record<string, unknown> = {
        autoMetaEnabled: Boolean(config.autoMetaEnabled),
        autoSchemaEnabled: Boolean(config.autoSchemaEnabled),
        autoAltTextEnabled: Boolean(config.autoAltTextEnabled),
        autoCanonicalEnabled: Boolean(config.autoCanonicalEnabled),
        autoRobotsEnabled: Boolean(config.autoRobotsEnabled),
        autoSitemapIncludeProducts: Boolean(config.autoSitemapIncludeProducts),
        siteName: (config.siteName || 'StylesIndia').trim().slice(0, 80),
        titleTemplate: (config.titleTemplate || '{title} | {siteName}').trim().slice(0, 120),
        defaultTitle: (config.defaultTitle || DEFAULT_SEO_CONFIG.defaultTitle).trim().slice(0, 120),
        defaultDescription: (
          config.defaultDescription || DEFAULT_SEO_CONFIG.defaultDescription
        )
          .trim()
          .slice(0, 300),
        defaultOgImage: (config.defaultOgImage || DEFAULT_SEO_CONFIG.defaultOgImage)
          .trim()
          .slice(0, 500),
        baseKeywords: cleanKeywords.length > 0 ? cleanKeywords : DEFAULT_SEO_CONFIG.baseKeywords,
        robotsDisallowPaths:
          cleanRobots.length > 0 ? cleanRobots : DEFAULT_SEO_CONFIG.robotsDisallowPaths,
        googleVerificationCode: (config.googleVerificationCode || '').trim().slice(0, 120),
        bingVerificationCode: (config.bingVerificationCode || '').trim().slice(0, 120),
        pageOverrides: cleanOverrides,
        lastAuditScore: Math.max(0, Math.min(100, Math.round(Number(config.lastAuditScore) || 0))),
        lastOptimizedAt: (config.lastOptimizedAt || new Date().toISOString()).slice(0, 40),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'seoConfig', 'global'), payload);
        notify('Automated SEO settings saved and applied live.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'seoConfig/global');
      }
    },
    [isAdmin, notify]
  );

  const adminResetSeoConfig = useCallback(async () => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'seoConfig', 'global'));
      setSeoConfig(DEFAULT_SEO_CONFIG);
      notify('Automated SEO settings reset to defaults.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'seoConfig/global');
    }
  }, [isAdmin, notify]);

  const adminSavePromoPopup = useCallback(
    async (config: PromoPopupConfig) => {
      if (!isAdmin) return;
      const delayNum = Number(config.delaySeconds);
      const payload: Record<string, unknown> = {
        enabled: Boolean(config.enabled),
        eyebrow: (config.eyebrow || DEFAULT_PROMO_POPUP.eyebrow).trim().slice(0, 80),
        heading: (config.heading || DEFAULT_PROMO_POPUP.heading).trim().slice(0, 140),
        discountText: (config.discountText || DEFAULT_PROMO_POPUP.discountText).trim().slice(0, 80),
        description: (config.description || DEFAULT_PROMO_POPUP.description).trim().slice(0, 400),
        ctaLabel: (config.ctaLabel || DEFAULT_PROMO_POPUP.ctaLabel).trim().slice(0, 60),
        ctaUrl: (config.ctaUrl || DEFAULT_PROMO_POPUP.ctaUrl).trim().slice(0, 300),
        footnote: (config.footnote || '').trim().slice(0, 120),
        imageUrl: (config.imageUrl || DEFAULT_PROMO_POPUP.imageUrl).trim().slice(0, 500),
        startDate: (config.startDate || '').trim().slice(0, 20),
        endDate: (config.endDate || '').trim().slice(0, 20),
        delaySeconds: Number.isFinite(delayNum) ? Math.max(0, Math.min(30, delayNum)) : 2,
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'promoPopup', 'homepage'), payload);
        notify('Promotional popup saved and live on the homepage.', 'success');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'promoPopup/homepage');
      }
    },
    [isAdmin, notify]
  );

  const adminResetPromoPopup = useCallback(async () => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'promoPopup', 'homepage'));
      setPromoPopup(DEFAULT_PROMO_POPUP);
      notify('Promotional popup restored to defaults.', 'info');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'promoPopup/homepage');
    }
  }, [isAdmin, notify]);

  const adminSaveBlog: StoreContextValue['adminSaveBlog'] = useCallback(
    async (blog) => {
      if (!isAdmin) throw new Error('Administrator access required.');
      const blogId = blog.id || `blog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const ref = doc(db, 'blogs', blogId);
      const safeSlug = slugifyBlog(blog.slug || blog.title) || `post-${Date.now()}`;
      const cleanContent = (blog.content || '').trim().slice(0, 30000);
      const galleryImages = (blog.galleryImages || [])
        .map((u) => u.trim().slice(0, 500))
        .filter(Boolean)
        .slice(0, 6);
      const galleryImageAlts = (blog.galleryImageAlts || [])
        .map((a) => a.trim().slice(0, 240))
        .slice(0, galleryImages.length);
      const publishedAt =
        blog.status === 'published'
          ? blog.publishedAt || new Date().toISOString()
          : (blog.publishedAt || '').slice(0, 40);

      const payload = {
        title: blog.title.trim().slice(0, 180),
        slug: safeSlug,
        excerpt: blog.excerpt.trim().slice(0, 400),
        content: cleanContent,
        featuredImage: (blog.featuredImage || '/assets/blog/blog_embroidery_craft.jpg').trim().slice(0, 500),
        featuredImageAlt: (blog.featuredImageAlt || blog.title).trim().slice(0, 240),
        galleryImages,
        galleryImageAlts,
        category: (blog.category || 'Ethnic Wear').trim().slice(0, 60),
        tags: (blog.tags || []).map((t) => t.trim().slice(0, 50)).filter(Boolean).slice(0, 10),
        seoTitle: (blog.seoTitle || blog.title).trim().slice(0, 120),
        seoDescription: (blog.seoDescription || blog.excerpt).trim().slice(0, 300),
        focusKeyword: (blog.focusKeyword || blog.title).trim().slice(0, 120),
        secondaryKeywords: (blog.secondaryKeywords || [])
          .map((k) => k.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 10),
        faqs: (blog.faqs || [])
          .filter((f) => f.question.trim() && f.answer.trim())
          .map((f) => ({
            question: f.question.trim().slice(0, 260),
            answer: f.answer.trim().slice(0, 1000),
          }))
          .slice(0, 12),
        relatedProductIds: (blog.relatedProductIds || []).slice(0, 8),
        author: (blog.author || 'StylesIndia').trim().slice(0, 80),
        readingTimeMinutes: Math.max(
          1,
          Math.min(60, Number(blog.readingTimeMinutes) || estimateReadingTime(cleanContent))
        ),
        isFeatured: Boolean(blog.isFeatured),
        status: blog.status,
        publishedAt,
      };

      try {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        notify(
          blog.status === 'published'
            ? 'Blog post published and live on the journal.'
            : 'Blog draft saved.',
          'success'
        );
        return { id: blogId, ...payload };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `blogs/${blogId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminDeleteBlog = useCallback(
    async (blogId: string) => {
      if (!isAdmin) return;
      try {
        await deleteDoc(doc(db, 'blogs', blogId));
        notify('Blog post deleted.', 'info');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `blogs/${blogId}`);
      }
    },
    [isAdmin, notify]
  );

  const adminSeedBlogs = useCallback(async () => {
    if (!isAdmin) return;
    try {
      for (const b of SEED_BLOGS) {
        const ref = doc(db, 'blogs', b.id);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const { id: _id, ...rest } = b;
          await setDoc(ref, {
            ...rest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      notify('Starter editorial journal articles published to database.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'blogs');
    }
  }, [isAdmin, notify]);

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      authReady,
      isAdmin,
      signInWithGoogle,
      signOut,
      products,
      categories,
      coupons,
      siteSettings,
      pageContent,
      seoConfig,
      promoPopup,
      reviews,
      catalogSyncedToDb,
      seedDatabaseCatalog,
      cart,
      wishlist,
      recentlyViewedIds,
      styleProfile,
      addresses,
      orders,
      supportTickets,
      allOrders,
      allTickets,
      allUsers,
      allReviews,
      blogs,
      allBlogs,
      blogsSyncedToDb,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
      trackProductView,
      saveStyleProfile,
      deleteMeasurements,
      saveAddress,
      deleteAddress,
      placeOrder,
      cancelOrder,
      submitReview,
      submitSupportTicket,
      subscribeNewsletter,
      deleteMyAccountData,
      adminSaveProduct,
      adminDeleteProduct,
      adminSaveCategory,
      adminDeleteCategory,
      adminUpdateOrderStatus,
      adminUpdateOrderShipment,
      adminUpdateTicket,
      adminSaveCoupon,
      adminDeleteCoupon,
      adminModerateReview,
      adminSaveSiteSettings,
      adminSavePageContent,
      adminResetPageContent,
      adminSaveSeoConfig,
      adminResetSeoConfig,
      adminSavePromoPopup,
      adminResetPromoPopup,
      adminSaveBlog,
      adminDeleteBlog,
      adminSeedBlogs,
      cartDrawerOpen,
      setCartDrawerOpen,
      supportOpen,
      setSupportOpen,
      chatOpen,
      setChatOpen,
      toasts,
      notify,
      dismissToast,
    }),
    [
      user,
      authReady,
      isAdmin,
      signInWithGoogle,
      signOut,
      products,
      categories,
      coupons,
      siteSettings,
      pageContent,
      seoConfig,
      promoPopup,
      reviews,
      catalogSyncedToDb,
      seedDatabaseCatalog,
      cart,
      wishlist,
      recentlyViewedIds,
      styleProfile,
      addresses,
      orders,
      supportTickets,
      allOrders,
      allTickets,
      allUsers,
      allReviews,
      blogs,
      allBlogs,
      blogsSyncedToDb,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
      trackProductView,
      saveStyleProfile,
      deleteMeasurements,
      saveAddress,
      deleteAddress,
      placeOrder,
      cancelOrder,
      submitReview,
      submitSupportTicket,
      subscribeNewsletter,
      deleteMyAccountData,
      adminSaveProduct,
      adminDeleteProduct,
      adminSaveCategory,
      adminDeleteCategory,
      adminUpdateOrderStatus,
      adminUpdateOrderShipment,
      adminUpdateTicket,
      adminSaveCoupon,
      adminDeleteCoupon,
      adminModerateReview,
      adminSaveSiteSettings,
      adminSavePageContent,
      adminResetPageContent,
      adminSaveSeoConfig,
      adminResetSeoConfig,
      adminSavePromoPopup,
      adminResetPromoPopup,
      adminSaveBlog,
      adminDeleteBlog,
      adminSeedBlogs,
      cartDrawerOpen,
      supportOpen,
      chatOpen,
      toasts,
      notify,
      dismissToast,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
