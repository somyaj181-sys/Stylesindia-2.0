import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Edit3,
  FolderTree,
  Globe,
  Headphones,
  ImagePlus,
  Loader2,
  Megaphone,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  AvailabilityStatus,
  Category,
  Coupon,
  OrderStatus,
  Product,
  SiteSettings,
  SupportTicketStatus,
} from '../types/store';
import { formatINR } from '../utils/recommendations';
import { IMG_KIDS_MAROON, IMG_WOMEN_IVORY } from '../data/seedCatalog';
import { SmartImage } from '../components/SmartImage';
import { uploadProductImageFile } from '../lib/imageUpload';
import { AdminOrdersTab } from '../components/AdminOrdersTab';
import { AdminBlogTab } from '../components/AdminBlogTab';
import { AdminSeoTab } from '../components/AdminSeoTab';
import { AdminPromoPopupTab } from '../components/AdminPromoPopupTab';

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
  initialTab?: string;
  initialEditId?: string;
}

type AdminTab =
  | 'analytics'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'tickets'
  | 'coupons'
  | 'reviews'
  | 'blog'
  | 'seo'
  | 'promo'
  | 'settings';

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const TICKET_STATUSES: SupportTicketStatus[] = ['Open', 'In Progress', 'Resolved', 'Closed'];

const EMPTY_PRODUCT_FORM = {
  id: '',
  title: '',
  slug: '',
  description: '',
  categoryId: 'cat-ladies-unstitched',
  categorySlug: 'ladies-unstitched-suits',
  categoryName: "Ladies' Unstitched Embroidered Suits",
  imageUrl: IMG_WOMEN_IVORY,
  galleryUrls: [] as string[],
  sellingPrice: 5990,
  originalPrice: 7490,
  fabric: 'Handloom Chanderi Silk (2.5m), Shantoon Bottom (2.5m), Organza Dupatta (2.4m)',
  colorsText: 'Ivory, Champagne Gold',
  embroideryDetails: 'Hand-embroidered antique gold zardozi and gota patti accents.',
  availabilityStatus: 'In Stock' as AvailabilityStatus,
  stockCount: 15,
  sku: 'SI-NEW-301',
  careInstructions: 'Dry clean only. Store wrapped in unbleached muslin cloth.',
  deliveryInfo: 'Dispatched within 24-48 hours. Free insured shipping above ₹4,999.',
  occasionsText: 'Wedding, Festival, Reception',
  styleTagsText: 'Regal, Hand-Embroidered',
  fitTagsText: 'Custom Tailored, Relaxed Drape',
  isFeatured: true,
  isTrending: true,
  isNewArrival: true,
  isBestSeller: false,
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  onNavigate,
  initialTab,
  initialEditId,
}) => {
  const {
    user,
    isAdmin,
    signInWithGoogle,
    products,
    categories,
    coupons,
    siteSettings,
    catalogSyncedToDb,
    seedDatabaseCatalog,
    allOrders,
    allTickets,
    allUsers,
    allReviews,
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
    notify,
  } = useStore();

  const validTabs: AdminTab[] = [
    'analytics',
    'products',
    'categories',
    'orders',
    'customers',
    'tickets',
    'coupons',
    'reviews',
    'blog',
    'seo',
    'promo',
    'settings',
  ];
  const resolvedInitialTab: AdminTab =
    initialTab && validTabs.includes(initialTab as AdminTab)
      ? (initialTab as AdminTab)
      : 'analytics';

  const [activeTab, setActiveTab] = useState<AdminTab>(resolvedInitialTab);

  React.useEffect(() => {
    if (initialTab && validTabs.includes(initialTab as AdminTab)) {
      setActiveTab(initialTab as AdminTab);
    }
  }, [initialTab]);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT_FORM);
  const [uploadingPrimary, setUploadingPrimary] = useState(false);
  const [uploadingGalleryStatus, setUploadingGalleryStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const primaryFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const [catForm, setCatForm] = useState({
    id: '',
    name: '',
    slug: '',
    description: '',
    heroImage: IMG_KIDS_MAROON,
    displayOrder: 3,
    isActive: true,
  });
  const [couponForm, setCouponForm] = useState({
    id: '',
    code: '',
    description: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FLAT',
    discountValue: 10,
    minOrderValue: 2999,
    maxDiscount: 1500,
    isActive: true,
  });
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});
  const [ticketFilter, setTicketFilter] = useState<'all' | 'wholesale' | 'general'>('all');

  React.useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  const metrics = useMemo(() => {
    const validOrders = allOrders.filter((o) => o.status !== 'Cancelled');
    const totalSales = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const avgOrderValue = validOrders.length > 0 ? Math.round(totalSales / validOrders.length) : 0;
    const openTickets = allTickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length;
    return {
      totalSales,
      orderCount: allOrders.length,
      avgOrderValue,
      openTickets,
      customerCount: allUsers.length,
      productCount: products.length,
    };
  }, [allOrders, allTickets, allUsers, products]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#7A2331] mx-auto" strokeWidth={1.4} />
          <h1 className="font-serif text-3xl text-[#2C1E18]">Admin Authentication Required</h1>
          <p className="text-sm text-[#6B584C]">
            Sign in with your authorized StylesIndia administrator Google account to access catalog,
            order, customer, and support management.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
          >
            Sign In as Administrator
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 space-y-4">
          <ShieldAlert className="w-10 h-10 text-[#7A2331] mx-auto" strokeWidth={1.4} />
          <h1 className="font-serif text-3xl text-[#2C1E18]">Restricted Admin Console</h1>
          <p className="text-sm text-[#6B584C]">
            Signed in as <strong>{user.email}</strong>. Role-based access restricts this dashboard
            to authorized StylesIndia administrators.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  const MAX_PRODUCT_IMAGES = 8;

  const startEditProduct = (p: Product) => {
    setUploadError(null);
    setGalleryUrlInput('');
    setProdForm({
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      categoryId: p.categoryId,
      categorySlug: p.categorySlug,
      categoryName: p.categoryName,
      imageUrl: p.images[0] || IMG_WOMEN_IVORY,
      galleryUrls: p.images.slice(1, MAX_PRODUCT_IMAGES),
      sellingPrice: p.sellingPrice,
      originalPrice: p.originalPrice,
      fabric: p.fabric,
      colorsText: p.colors.join(', '),
      embroideryDetails: p.embroideryDetails,
      availabilityStatus: p.availabilityStatus,
      stockCount: p.stockCount,
      sku: p.sku,
      careInstructions: p.careInstructions,
      deliveryInfo: p.deliveryInfo,
      occasionsText: p.occasions.join(', '),
      styleTagsText: p.styleTags.join(', '),
      fitTagsText: p.fitTags.join(', '),
      isFeatured: p.isFeatured,
      isTrending: p.isTrending,
      isNewArrival: p.isNewArrival,
      isBestSeller: p.isBestSeller,
    });
  };

  const handlePrimaryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploadingPrimary(true);
    try {
      const uploadedUrl = await uploadProductImageFile(file);
      setProdForm((prev) => ({ ...prev, imageUrl: uploadedUrl }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload product image.');
    } finally {
      setUploadingPrimary(false);
    }
  };

  const handleGalleryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - 1 - prodForm.galleryUrls.length;
    if (remainingSlots <= 0) {
      setUploadError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product (1 primary + 7 gallery).`);
      return;
    }

    const filesToUpload = files.slice(0, remainingSlots);
    setUploadError(
      files.length > remainingSlots
        ? `Only ${remainingSlots} more gallery image(s) allowed. Uploading the first ${remainingSlots}.`
        : null
    );

    const newUrls: string[] = [];
    try {
      for (let i = 0; i < filesToUpload.length; i++) {
        setUploadingGalleryStatus(`Uploading ${i + 1} of ${filesToUpload.length}...`);
        const url = await uploadProductImageFile(filesToUpload[i]);
        newUrls.push(url);
      }
      setProdForm((prev) => ({
        ...prev,
        galleryUrls: [...prev.galleryUrls, ...newUrls].slice(0, MAX_PRODUCT_IMAGES - 1),
      }));
    } catch (err) {
      if (newUrls.length > 0) {
        setProdForm((prev) => ({
          ...prev,
          galleryUrls: [...prev.galleryUrls, ...newUrls].slice(0, MAX_PRODUCT_IMAGES - 1),
        }));
      }
      setUploadError(err instanceof Error ? err.message : 'Failed to upload gallery image.');
    } finally {
      setUploadingGalleryStatus(null);
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (trimmed.length > 500) {
      setUploadError('Image URL must be 500 characters or fewer.');
      return;
    }
    if (prodForm.galleryUrls.length >= MAX_PRODUCT_IMAGES - 1) {
      setUploadError(`Maximum ${MAX_PRODUCT_IMAGES} images allowed per product (1 primary + 7 gallery).`);
      return;
    }
    if (trimmed === prodForm.imageUrl.trim() || prodForm.galleryUrls.includes(trimmed)) {
      setUploadError('That image is already added to this product.');
      return;
    }
    setUploadError(null);
    setProdForm((prev) => ({
      ...prev,
      galleryUrls: [...prev.galleryUrls, trimmed],
    }));
    setGalleryUrlInput('');
  };

  const handleRemoveGalleryImage = (index: number) => {
    setProdForm((prev) => ({
      ...prev,
      galleryUrls: prev.galleryUrls.filter((_, i) => i !== index),
    }));
  };

  const handleMoveGalleryImage = (index: number, direction: -1 | 1) => {
    setProdForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.galleryUrls.length) return prev;
      const next = [...prev.galleryUrls];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, galleryUrls: next };
    });
  };

  const handlePromoteGalleryToPrimary = (index: number) => {
    setProdForm((prev) => {
      const chosen = prev.galleryUrls[index];
      if (!chosen) return prev;
      const remaining = prev.galleryUrls.filter((_, i) => i !== index);
      const oldPrimary = prev.imageUrl.trim();
      const nextGallery = oldPrimary ? [oldPrimary, ...remaining] : remaining;
      return {
        ...prev,
        imageUrl: chosen,
        galleryUrls: nextGallery.slice(0, MAX_PRODUCT_IMAGES - 1),
      };
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingPrimary || uploadingGalleryStatus) return;

    const matchedCat =
      categories.find((c) => c.slug === prodForm.categorySlug) || categories[0];
    const slug =
      prodForm.slug.trim() ||
      prodForm.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const primaryImg = prodForm.imageUrl.trim() || IMG_WOMEN_IVORY;
    const allImages = Array.from(
      new Set([primaryImg, ...prodForm.galleryUrls.map((u) => u.trim()).filter(Boolean)])
    ).slice(0, MAX_PRODUCT_IMAGES);

    if (allImages.some((u) => u.length > 500)) {
      setUploadError('Each image URL must be 500 characters or fewer.');
      return;
    }

    await adminSaveProduct({
      id: prodForm.id || undefined,
      title: prodForm.title,
      slug,
      description: prodForm.description,
      categoryId: matchedCat?.id || prodForm.categoryId,
      categorySlug: matchedCat?.slug || prodForm.categorySlug,
      categoryName: matchedCat?.name || prodForm.categoryName,
      images: allImages,
      sellingPrice: Number(prodForm.sellingPrice),
      originalPrice: Number(prodForm.originalPrice),
      discountPercent: 0,
      fabric: prodForm.fabric,
      colors: prodForm.colorsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      embroideryDetails: prodForm.embroideryDetails,
      availabilityStatus: prodForm.availabilityStatus,
      stockCount: Number(prodForm.stockCount),
      sku: prodForm.sku,
      careInstructions: prodForm.careInstructions,
      deliveryInfo: prodForm.deliveryInfo,
      occasions: prodForm.occasionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      styleTags: prodForm.styleTagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      fitTags: prodForm.fitTagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured: prodForm.isFeatured,
      isTrending: prodForm.isTrending,
      isNewArrival: prodForm.isNewArrival,
      isBestSeller: prodForm.isBestSeller,
      rating: 4.9,
      reviewCount: 0,
    });
    setProdForm(EMPTY_PRODUCT_FORM);
    setGalleryUrlInput('');
    setUploadError(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminSaveCategory({
      id: catForm.id || undefined,
      name: catForm.name,
      slug:
        catForm.slug ||
        catForm.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
      description: catForm.description,
      heroImage: catForm.heroImage || IMG_WOMEN_IVORY,
      displayOrder: Number(catForm.displayOrder) || 1,
      isActive: catForm.isActive,
    });
    setCatForm({
      id: '',
      name: '',
      slug: '',
      description: '',
      heroImage: IMG_KIDS_MAROON,
      displayOrder: categories.length + 1,
      isActive: true,
    });
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminSaveCoupon({
      id: couponForm.id || undefined,
      code: couponForm.code,
      description: couponForm.description,
      discountType: couponForm.discountType,
      discountValue: Number(couponForm.discountValue),
      minOrderValue: Number(couponForm.minOrderValue),
      maxDiscount: Number(couponForm.maxDiscount),
      isActive: couponForm.isActive,
    });
    setCouponForm({
      id: '',
      code: '',
      description: '',
      discountType: 'PERCENT',
      discountValue: 10,
      minOrderValue: 2999,
      maxDiscount: 1500,
      isActive: true,
    });
  };

  const navItems: { key: AdminTab; label: string; icon: React.ReactNode }[] = [
    { key: 'analytics', label: 'Sales Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'products', label: `Products (${products.length})`, icon: <ShoppingBag className="w-4 h-4" /> },
    { key: 'categories', label: `Categories (${categories.length})`, icon: <FolderTree className="w-4 h-4" /> },
    { key: 'orders', label: `Orders (${allOrders.length})`, icon: <Package className="w-4 h-4" /> },
    { key: 'customers', label: `Customers (${allUsers.length})`, icon: <Users className="w-4 h-4" /> },
    { key: 'tickets', label: `Support (${allTickets.length})`, icon: <Headphones className="w-4 h-4" /> },
    { key: 'coupons', label: `Coupons (${coupons.length})`, icon: <Tag className="w-4 h-4" /> },
    { key: 'reviews', label: `Reviews (${allReviews.length})`, icon: <Star className="w-4 h-4" /> },
    { key: 'blog', label: 'AI Blog Assistant', icon: <Sparkles className="w-4 h-4" /> },
    { key: 'seo', label: 'Auto SEO', icon: <Globe className="w-4 h-4" /> },
    { key: 'promo', label: 'Promo Popup', icon: <Megaphone className="w-4 h-4" /> },
    { key: 'settings', label: 'Edit Content & Address', icon: <Edit3 className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6DCCE] pb-6 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-1">StylesIndia Operations</p>
          <h1 className="font-serif text-4xl text-[#2C1E18]">Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/edit-content')}
            className="px-4 py-2.5 border border-[#7A2331] text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Open Edit Content Page</span>
          </button>
          {!catalogSyncedToDb && (
            <button
              type="button"
              onClick={() => void seedDatabaseCatalog()}
              className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
            >
              Initialize Starter Catalog in Database
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Navigation */}
        <nav className="lg:col-span-3 bg-[#FBF9F5] border border-[#E6DCCE] p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={`w-full px-3.5 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 transition-colors ${
                activeTab === item.key
                  ? 'bg-[#7A2331] text-white'
                  : 'text-[#2C1E18] hover:bg-[#F3ECE1]'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {[
                  { label: 'Total Sales Revenue', value: formatINR(metrics.totalSales) },
                  { label: 'Total Orders', value: String(metrics.orderCount) },
                  { label: 'Average Order Value', value: formatINR(metrics.avgOrderValue) },
                  { label: 'Active Catalog SKUs', value: String(metrics.productCount) },
                  { label: 'Registered Patrons', value: String(metrics.customerCount) },
                  { label: 'Open Support Tickets', value: String(metrics.openTickets) },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#FBF9F5] border border-[#E6DCCE] p-5">
                    <p className="text-xs text-[#6B584C]">{kpi.label}</p>
                    <p className="font-serif text-3xl text-[#2C1E18] mt-1 tabular-nums">{kpi.value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4">
                <h2 className="font-serif text-2xl text-[#2C1E18]">Order Status Breakdown</h2>
                <div className="space-y-3">
                  {ORDER_STATUSES.map((st) => {
                    const count = allOrders.filter((o) => o.status === st).length;
                    const pct = allOrders.length > 0 ? Math.round((count / allOrders.length) * 100) : 0;
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#2C1E18]">{st}</span>
                          <span className="tabular-nums text-[#6B584C]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-[#F3ECE1] w-full overflow-hidden">
                          <div className="h-full bg-[#7A2331]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCT MANAGEMENT */}
          {activeTab === 'products' && (
            <div className="space-y-8">
              <form
                onSubmit={handleSaveProduct}
                className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">
                    {prodForm.id ? 'Edit Product' : 'Add New Product'}
                  </h2>
                  {prodForm.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setProdForm(EMPTY_PRODUCT_FORM);
                        setGalleryUrlInput('');
                        setUploadError(null);
                      }}
                      className="text-xs text-[#7A2331] hover:underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Product Title *"
                    value={prodForm.title}
                    onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="SKU (e.g. SI-WUS-109) *"
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm font-mono"
                  />
                  <select
                    value={prodForm.categorySlug}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.slug === e.target.value);
                      setProdForm({
                        ...prodForm,
                        categorySlug: e.target.value,
                        categoryId: cat?.id || '',
                        categoryName: cat?.name || '',
                      });
                    }}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={prodForm.availabilityStatus}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        availabilityStatus: e.target.value as AvailabilityStatus,
                      })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  >
                    <option value="In Stock">In Stock</option>
                    <option value="Low Stock">Low Stock</option>
                    <option value="Made to Order">Made to Order</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Selling Price (INR)"
                    value={prodForm.sellingPrice}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, sellingPrice: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Original MRP (INR)"
                    value={prodForm.originalPrice}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, originalPrice: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Stock Count"
                    value={prodForm.stockCount}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, stockCount: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Fabric Information"
                    value={prodForm.fabric}
                    onChange={(e) => setProdForm({ ...prodForm, fabric: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Available Colors (comma-separated)"
                    value={prodForm.colorsText}
                    onChange={(e) => setProdForm({ ...prodForm, colorsText: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                </div>

                {/* Product Primary & Gallery Images */}
                <div className="bg-white border border-[#E6DCCE] p-4 sm:p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE]/70 pb-3">
                    <div>
                      <h3 className="text-sm font-medium text-[#2C1E18]">Product Images & Gallery</h3>
                      <p className="text-[11px] text-[#6B584C]">
                        Upload JPG, PNG, or WebP photos (max 5 MB each) or paste image URLs. Up to {MAX_PRODUCT_IMAGES} images total.
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#7A2331] tabular-nums">
                      {(prodForm.imageUrl.trim() ? 1 : 0) + prodForm.galleryUrls.length} / {MAX_PRODUCT_IMAGES} images
                    </span>
                  </div>

                  {uploadError && (
                    <div
                      role="alert"
                      className="flex items-start justify-between gap-3 bg-[#7A2331]/5 border border-[#7A2331]/30 px-3 py-2 text-xs text-[#7A2331]"
                    >
                      <span>{uploadError}</span>
                      <button
                        type="button"
                        onClick={() => setUploadError(null)}
                        aria-label="Dismiss upload error"
                        className="shrink-0 hover:opacity-75"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Primary Product Image */}
                  <div className="grid grid-cols-1 sm:grid-cols-[112px_1fr] gap-4 items-start">
                    <div className="relative aspect-[3/4] w-28 bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
                      <SmartImage
                        src={prodForm.imageUrl}
                        alt="Primary product preview"
                        fallbackTitle="Primary"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 bg-[#2C1E18]/85 text-white text-[10px] px-1.5 py-0.5 tracking-wide">
                        Primary
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <label className="block text-xs font-medium text-[#2C1E18]">
                        Primary Cover Image *
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={primaryFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void handlePrimaryImageUpload(e)}
                        />
                        <button
                          type="button"
                          disabled={uploadingPrimary}
                          onClick={() => primaryFileInputRef.current?.click()}
                          className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-60"
                        >
                          {uploadingPrimary ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Uploading...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload Image</span>
                            </>
                          )}
                        </button>
                        <span className="text-[11px] text-[#6B584C]">or paste an image URL below</span>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Primary Image URL or /uploads/..."
                        value={prodForm.imageUrl}
                        onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                        className="w-full bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Additional Gallery Images */}
                  <div className="pt-4 border-t border-[#E6DCCE]/70 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <label className="block text-xs font-medium text-[#2C1E18]">
                          Gallery Images (Optional)
                        </label>
                        <p className="text-[11px] text-[#6B584C]">
                          Shown as selectable thumbnails on the product detail page.
                        </p>
                      </div>
                      <div>
                        <input
                          ref={galleryFileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          multiple
                          className="hidden"
                          onChange={(e) => void handleGalleryImageUpload(e)}
                        />
                        <button
                          type="button"
                          disabled={
                            Boolean(uploadingGalleryStatus) ||
                            prodForm.galleryUrls.length >= MAX_PRODUCT_IMAGES - 1
                          }
                          onClick={() => galleryFileInputRef.current?.click()}
                          className="px-3.5 py-2 border border-[#7A2331] text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors disabled:opacity-50"
                        >
                          {uploadingGalleryStatus ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{uploadingGalleryStatus}</span>
                            </>
                          ) : (
                            <>
                              <ImagePlus className="w-3.5 h-3.5" />
                              <span>Upload Gallery Images</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Add gallery image URL (https://... or /uploads/...)"
                        value={galleryUrlInput}
                        onChange={(e) => setGalleryUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddGalleryUrl();
                          }
                        }}
                        className="flex-1 bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddGalleryUrl}
                        disabled={prodForm.galleryUrls.length >= MAX_PRODUCT_IMAGES - 1}
                        className="px-4 py-2 border border-[#E6DCCE] bg-[#FBF9F5] text-[#2C1E18] text-xs font-medium hover:border-[#7A2331] hover:text-[#7A2331] transition-colors disabled:opacity-50 shrink-0"
                      >
                        Add URL
                      </button>
                    </div>

                    {prodForm.galleryUrls.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-1">
                        {prodForm.galleryUrls.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="border border-[#E6DCCE] bg-[#FBF9F5] flex flex-col"
                          >
                            <div className="relative aspect-[3/4] bg-[#F3ECE1] overflow-hidden">
                              <SmartImage
                                src={url}
                                alt={`Gallery image ${idx + 1}`}
                                fallbackTitle={`#${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveGalleryImage(idx)}
                                aria-label={`Remove gallery image ${idx + 1}`}
                                className="absolute top-1.5 right-1.5 w-6 h-6 bg-[#2C1E18]/80 text-white flex items-center justify-center hover:bg-[#7A2331]"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="p-1.5 space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleMoveGalleryImage(idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="Move image left"
                                  className="p-1 text-[#6B584C] hover:text-[#2C1E18] disabled:opacity-30"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                                <span className="text-[10px] text-[#6B584C] tabular-nums">
                                  #{idx + 2}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleMoveGalleryImage(idx, 1)}
                                  disabled={idx === prodForm.galleryUrls.length - 1}
                                  aria-label="Move image right"
                                  className="p-1 text-[#6B584C] hover:text-[#2C1E18] disabled:opacity-30"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePromoteGalleryToPrimary(idx)}
                                className="w-full py-1 text-[10px] font-medium text-[#7A2331] border border-[#E6DCCE] bg-white hover:bg-[#7A2331] hover:text-white transition-colors"
                              >
                                Set Primary
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <textarea
                  required
                  rows={2}
                  placeholder="Product Description *"
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Embroidery & Design Details *"
                  value={prodForm.embroideryDetails}
                  onChange={(e) => setProdForm({ ...prodForm, embroideryDetails: e.target.value })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Care Instructions"
                    value={prodForm.careInstructions}
                    onChange={(e) => setProdForm({ ...prodForm, careInstructions: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Delivery Information"
                    value={prodForm.deliveryInfo}
                    onChange={(e) => setProdForm({ ...prodForm, deliveryInfo: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-5 text-xs text-[#2C1E18] pt-1">
                  {[
                    { key: 'isFeatured' as const, label: 'Featured' },
                    { key: 'isTrending' as const, label: 'Trending' },
                    { key: 'isNewArrival' as const, label: 'New Arrival' },
                    { key: 'isBestSeller' as const, label: 'Best Seller' },
                  ].map((flag) => (
                    <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prodForm[flag.key]}
                        onChange={(e) => setProdForm({ ...prodForm, [flag.key]: e.target.checked })}
                        className="accent-[#7A2331]"
                      />
                      <span>{flag.label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={uploadingPrimary || Boolean(uploadingGalleryStatus)}
                  className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{prodForm.id ? 'Update Product' : 'Publish Product'}</span>
                </button>
              </form>

              <div className="bg-[#FBF9F5] border border-[#E6DCCE] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F3ECE1] text-[#2C1E18] border-b border-[#E6DCCE]">
                    <tr>
                      <th className="p-3.5 font-medium">Product</th>
                      <th className="p-3.5 font-medium">SKU</th>
                      <th className="p-3.5 font-medium">Price</th>
                      <th className="p-3.5 font-medium">Stock</th>
                      <th className="p-3.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DCCE]/70">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="p-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-12 shrink-0 bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
                              <SmartImage
                                src={p.images[0] || ''}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div>
                              <p className="font-medium text-[#2C1E18]">{p.title}</p>
                              <p className="text-[#6B584C]">
                                {p.categoryName} · {p.images.length} {p.images.length === 1 ? 'photo' : 'photos'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono text-[#6B584C]">{p.sku}</td>
                        <td className="p-3.5 tabular-nums font-medium">{formatINR(p.sellingPrice)}</td>
                        <td className="p-3.5 tabular-nums">
                          {p.stockCount} · {p.availabilityStatus}
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="text-[#2C1E18] hover:text-[#7A2331] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminDeleteProduct(p.id)}
                            className="text-[#6B584C] hover:text-[#7A2331] inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORY MANAGEMENT */}
          {activeTab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveCategory}
                className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4"
              >
                <h2 className="font-serif text-2xl text-[#2C1E18]">Add / Edit Category</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Category Name *"
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Slug (e.g. bridal-dupattas)"
                    value={catForm.slug}
                    onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm font-mono"
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  placeholder="Category Description *"
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
                >
                  Save Category
                </button>
              </form>

              <div className="space-y-3">
                {categories.map((cat: Category) => (
                  <div
                    key={cat.id}
                    className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <h3 className="font-serif text-xl text-[#2C1E18]">{cat.name}</h3>
                      <p className="text-xs text-[#6B584C]">{cat.description}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setCatForm({
                            id: cat.id,
                            name: cat.name,
                            slug: cat.slug,
                            description: cat.description,
                            heroImage: cat.heroImage,
                            displayOrder: cat.displayOrder,
                            isActive: cat.isActive,
                          })
                        }
                        className="text-[#2C1E18] hover:text-[#7A2331]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminDeleteCategory(cat.id)}
                        className="text-[#6B584C] hover:text-[#7A2331]"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ORDER MANAGEMENT */}
          {activeTab === 'orders' && (
            <AdminOrdersTab
              orders={allOrders}
              onUpdateStatus={adminUpdateOrderStatus}
              onUpdateShipment={adminUpdateOrderShipment}
              notify={notify}
              supportTickets={allTickets}
              onOpenTickets={() => setActiveTab('tickets')}
            />
          )}

          {/* 5. CUSTOMER MANAGEMENT */}
          {activeTab === 'customers' && (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4">
              <h2 className="font-serif text-2xl text-[#2C1E18]">Registered Customers</h2>
              {allUsers.length === 0 ? (
                <p className="text-sm text-[#6B584C]">No customer accounts registered yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F3ECE1] border-b border-[#E6DCCE]">
                      <tr>
                        <th className="p-3 font-medium">Name</th>
                        <th className="p-3 font-medium">User ID</th>
                        <th className="p-3 font-medium">Role</th>
                        <th className="p-3 font-medium">Orders</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DCCE]/70">
                      {allUsers.map((u) => {
                        const userOrders = allOrders.filter((o) => o.userId === u.uid).length;
                        return (
                          <tr key={u.id}>
                            <td className="p-3 font-medium text-[#2C1E18]">{u.displayName}</td>
                            <td className="p-3 font-mono text-[#6B584C]">{u.uid.slice(0, 14)}…</td>
                            <td className="p-3 capitalize">{u.role}</td>
                            <td className="p-3 tabular-nums">{userOrders}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 6. SUPPORT TICKET MANAGEMENT */}
          {activeTab === 'tickets' && (() => {
            const wholesaleCount = allTickets.filter((t) =>
              t.category.toLowerCase().includes('wholesale')
            ).length;
            const visibleTickets = allTickets.filter((t) => {
              const isWholesale = t.category.toLowerCase().includes('wholesale');
              if (ticketFilter === 'wholesale') return isWholesale;
              if (ticketFilter === 'general') return !isWholesale;
              return true;
            });
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">
                    Support &amp; Wholesale Inquiries
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { key: 'all' as const, label: `All (${allTickets.length})` },
                      { key: 'wholesale' as const, label: `Wholesale & Bulk (${wholesaleCount})` },
                      { key: 'general' as const, label: `General (${allTickets.length - wholesaleCount})` },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setTicketFilter(opt.key)}
                        className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                          ticketFilter === opt.key
                            ? 'bg-[#7A2331] text-white border-[#7A2331]'
                            : 'bg-[#FBF9F5] text-[#6B584C] border-[#E6DCCE] hover:border-[#7A2331]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleTickets.length === 0 ? (
                  <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
                    {ticketFilter === 'wholesale'
                      ? 'No wholesale or bulk order inquiries logged yet.'
                      : 'No support queries logged yet.'}
                  </p>
                ) : (
                  visibleTickets.map((t) => {
                    const isWholesale = t.category.toLowerCase().includes('wholesale');
                    return (
                      <div
                        key={t.id}
                        className={`border p-6 space-y-3 ${
                          isWholesale
                            ? 'bg-[#FAF7F2] border-[#B89352]'
                            : 'bg-[#FBF9F5] border-[#E6DCCE]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-medium text-[#7A2331] inline-flex flex-wrap items-center gap-2">
                            <span>{t.ticketNumber} · {t.category}</span>
                            {isWholesale && (
                              <span className="px-2 py-0.5 bg-[#2C1E18] text-[#FAF7F2] font-sans text-[10px] tracking-[0.14em] uppercase">
                                B2B Lead
                              </span>
                            )}
                          </span>
                          <span className="text-[#6B584C]">
                            {t.customerName} ({t.email})
                            {t.phone ? ` · ${t.phone}` : ''}
                            {t.orderId ? ` · Order ${t.orderId}` : ''}
                          </span>
                        </div>
                        <h3 className="font-serif text-xl text-[#2C1E18]">{t.subject}</h3>
                        <p className="text-sm text-[#6B584C] whitespace-pre-line">{t.message}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2">
                          <select
                            value={t.status}
                            onChange={(e) =>
                              void adminUpdateTicket(
                                t.id,
                                e.target.value as SupportTicketStatus,
                                ticketReplies[t.id] ?? t.adminReply ?? ''
                              )
                            }
                            className="sm:col-span-3 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                          >
                            {TICKET_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Write support response to customer..."
                            value={ticketReplies[t.id] ?? t.adminReply ?? ''}
                            onChange={(e) =>
                              setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            className="sm:col-span-7 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              void adminUpdateTicket(
                                t.id,
                                t.status,
                                ticketReplies[t.id] ?? t.adminReply ?? ''
                              )
                            }
                            className="sm:col-span-2 py-2 bg-[#7A2331] text-white text-xs font-medium"
                          >
                            Send Reply
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })()}

          {/* 7. COUPON MANAGEMENT */}
          {activeTab === 'coupons' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveCoupon}
                className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4"
              >
                <h2 className="font-serif text-2xl text-[#2C1E18]">Create / Update Coupon</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Code (e.g. DIWALI20)"
                    value={couponForm.code}
                    onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm uppercase font-mono"
                  />
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountType: e.target.value as 'PERCENT' | 'FLAT',
                      })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  >
                    <option value="PERCENT">Percentage (%)</option>
                    <option value="FLAT">Flat Amount (₹)</option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Discount Value"
                    value={couponForm.discountValue}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Min Order (INR)"
                    value={couponForm.minOrderValue}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, minOrderValue: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Max Discount Cap (INR)"
                    value={couponForm.maxDiscount}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, maxDiscount: Number(e.target.value) })
                    }
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Short Description"
                    value={couponForm.description}
                    onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
                >
                  Save Coupon
                </button>
              </form>

              <div className="space-y-3">
                {coupons.map((c: Coupon) => (
                  <div
                    key={c.id}
                    className="bg-[#FBF9F5] border border-[#E6DCCE] p-4 flex items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-sm text-[#7A2331]">{c.code}</p>
                      <p className="text-[#6B584C]">{c.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void adminDeleteCoupon(c.id)}
                      className="text-[#6B584C] hover:text-[#7A2331]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. REVIEW MANAGEMENT */}
          {activeTab === 'reviews' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#2C1E18]">Review Moderation</h2>
              {allReviews.length === 0 ? (
                <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
                  No customer reviews submitted yet.
                </p>
              ) : (
                allReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#6B584C]">
                        {rev.authorName} · {rev.rating}/5 · Status: <strong>{rev.status}</strong>
                      </p>
                      <p className="font-serif text-lg text-[#2C1E18]">{rev.title}</p>
                      <p className="text-xs text-[#6B584C] mt-1">{rev.comment}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void adminModerateReview(
                          rev.id,
                          rev.status === 'published' ? 'hidden' : 'published'
                        )
                      }
                      className="px-4 py-2 border border-[#E6DCCE] bg-white text-xs font-medium hover:border-[#7A2331]"
                    >
                      {rev.status === 'published' ? 'Hide Review' : 'Publish Review'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 9. AI BLOG ASSISTANT */}
          {activeTab === 'blog' && (
            <AdminBlogTab onNavigate={onNavigate} initialEditId={initialEditId} />
          )}

          {/* 9B. AUTOMATED SEO */}
          {activeTab === 'seo' && <AdminSeoTab onNavigate={onNavigate} />}

          {/* 9C. PROMOTIONAL DISCOUNT POPUP */}
          {activeTab === 'promo' && <AdminPromoPopupTab onNavigate={onNavigate} />}

          {/* 10. STOREFRONT, RECOMMENDATION & CHATBOT CONFIG */}
          {activeTab === 'settings' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void adminSaveSiteSettings(settingsDraft);
              }}
              className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-6"
            >
              <div className="border-b border-[#E6DCCE] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-serif text-2xl text-[#2C1E18]">
                    Edit Website Content, Address &amp; AI Settings
                  </h2>
                  <p className="text-xs text-[#6B584C] mt-1">
                    Changes saved here update your live homepage banner, Contact Us page, About Us
                    story, footer address, shipping thresholds, and AI assistant immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/edit-content?page=wholesale')}
                  className="px-4 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] transition-colors whitespace-nowrap self-start sm:self-auto"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Wholesale, FAQs &amp; Policies</span>
                </button>
              </div>

              {/* Section 1: Homepage & Announcement */}
              <div className="space-y-4">
                <h3 className="font-serif text-xl text-[#2C1E18]">Homepage Banner &amp; Announcement</h3>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Promotional Announcement Bar Text
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={settingsDraft.announcementText}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Hero Eyebrow / Location Line
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={settingsDraft.heroEyebrow || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroEyebrow: e.target.value })
                      }
                      placeholder="Jaipur · Varanasi · Lucknow Atelier"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Recommendation Boost Category
                    </label>
                    <select
                      value={settingsDraft.recommendationBoostCategory}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          recommendationBoostCategory: e.target.value,
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Homepage Hero Headline
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={settingsDraft.heroHeadline}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroHeadline: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Homepage Hero Subheadline
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={settingsDraft.heroSubheadline}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroSubheadline: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Section 2: Store Address & Contact Details */}
              <div className="border-t border-[#E6DCCE] pt-6 space-y-4">
                <h3 className="font-serif text-xl text-[#2C1E18]">Store Address &amp; Contact Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Legal / Business Name (Footer Copyright)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={settingsDraft.businessName || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, businessName: e.target.value })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Store / Studio Title
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={settingsDraft.storeTitle || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, storeTitle: e.target.value })
                      }
                      placeholder="Jaipur Flagship Atelier"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Support Email Address
                    </label>
                    <input
                      type="email"
                      maxLength={160}
                      value={settingsDraft.contactEmail || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })
                      }
                      placeholder="care@stylesindia.in"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Customer Care Phone Number
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={settingsDraft.contactPhone || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })
                      }
                      placeholder="+91 141 402 8890"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Business Hours
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={settingsDraft.businessHours || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, businessHours: e.target.value })
                    }
                    placeholder="Mon–Sat, 10:00 AM – 7:00 PM IST"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Full Store / Studio Address
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={settingsDraft.storeAddress || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, storeAddress: e.target.value })
                    }
                    placeholder="Street, Area, City, State, PIN Code"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Section 3: About Us, Footer & Social Links */}
              <div className="border-t border-[#E6DCCE] pt-6 space-y-4">
                <h3 className="font-serif text-xl text-[#2C1E18]">About Us, Footer &amp; Social Links</h3>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    About Us Page Headline
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={settingsDraft.aboutHeadline || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, aboutHeadline: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    About Us Story (separate paragraphs with a blank line)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={1200}
                    value={settingsDraft.aboutBody || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, aboutBody: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Footer Brand Description
                  </label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={settingsDraft.footerTagline || ''}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, footerTagline: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Instagram URL
                    </label>
                    <input
                      type="url"
                      maxLength={240}
                      value={settingsDraft.instagramUrl || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, instagramUrl: e.target.value })
                      }
                      placeholder="https://instagram.com/..."
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Pinterest URL
                    </label>
                    <input
                      type="url"
                      maxLength={240}
                      value={settingsDraft.pinterestUrl || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, pinterestUrl: e.target.value })
                      }
                      placeholder="https://pinterest.com/..."
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Facebook URL
                    </label>
                    <input
                      type="url"
                      maxLength={240}
                      value={settingsDraft.facebookUrl || ''}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, facebookUrl: e.target.value })
                      }
                      placeholder="https://facebook.com/..."
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Shipping & AI Assistant */}
              <div className="border-t border-[#E6DCCE] pt-6 space-y-4">
                <h3 className="font-serif text-xl text-[#2C1E18]">Shipping &amp; StylesIndia Assistant</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Free Shipping Threshold (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.freeShippingThreshold}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeShippingThreshold: Number(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Flat Delivery Fee Below Threshold (INR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.flatDeliveryCharge}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          flatDeliveryCharge: Number(e.target.value),
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Chatbot Welcome Message
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={settingsDraft.chatbotWelcomeMessage}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, chatbotWelcomeMessage: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Chatbot Stylist Persona &amp; Tone
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={settingsDraft.chatbotTone}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, chatbotTone: e.target.value })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-7 py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
              >
                Save All Content, Address &amp; AI Settings
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
