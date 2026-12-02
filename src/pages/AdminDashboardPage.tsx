import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Edit3,
  FolderTree,
  Headphones,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Users,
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

interface AdminDashboardPageProps {
  onNavigate: (path: string) => void;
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

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ onNavigate }) => {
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
    adminUpdateTicket,
    adminSaveCoupon,
    adminDeleteCoupon,
    adminModerateReview,
    adminSaveSiteSettings,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT_FORM);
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
  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});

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

  const startEditProduct = (p: Product) => {
    setProdForm({
      id: p.id,
      title: p.title,
      slug: p.slug,
      description: p.description,
      categoryId: p.categoryId,
      categorySlug: p.categorySlug,
      categoryName: p.categoryName,
      imageUrl: p.images[0] || IMG_WOMEN_IVORY,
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

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedCat =
      categories.find((c) => c.slug === prodForm.categorySlug) || categories[0];
    const slug =
      prodForm.slug.trim() ||
      prodForm.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    await adminSaveProduct({
      id: prodForm.id || undefined,
      title: prodForm.title,
      slug,
      description: prodForm.description,
      categoryId: matchedCat?.id || prodForm.categoryId,
      categorySlug: matchedCat?.slug || prodForm.categorySlug,
      categoryName: matchedCat?.name || prodForm.categoryName,
      images: [prodForm.imageUrl.trim() || IMG_WOMEN_IVORY],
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
    { key: 'settings', label: 'Content & AI Config', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6DCCE] pb-6 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-1">StylesIndia Operations</p>
          <h1 className="font-serif text-4xl text-[#2C1E18]">Admin Dashboard</h1>
        </div>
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
                      onClick={() => setProdForm(EMPTY_PRODUCT_FORM)}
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
                    placeholder="Image URL"
                    value={prodForm.imageUrl}
                    onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                    className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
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
                  className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924]"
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
                          <p className="font-medium text-[#2C1E18]">{p.title}</p>
                          <p className="text-[#6B584C]">{p.categoryName}</p>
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
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#2C1E18]">Order Management</h2>
              {allOrders.length === 0 ? (
                <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
                  No orders have been placed yet.
                </p>
              ) : (
                allOrders.map((ord) => (
                  <div key={ord.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-sm font-medium text-[#7A2331]">
                          #{ord.orderNumber}
                        </p>
                        <p className="text-xs text-[#6B584C]">
                          {ord.customerName} ({ord.customerEmail}) · {ord.paymentMethod} /{' '}
                          {ord.paymentStatus}
                        </p>
                      </div>
                      <p className="text-base font-semibold tabular-nums">
                        {formatINR(ord.totalAmount)}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          void adminUpdateOrderStatus(
                            ord.id,
                            e.target.value as OrderStatus,
                            orderNotes[ord.id]
                          )
                        }
                        className="sm:col-span-4 bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-medium"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Optional tracking update note..."
                        value={orderNotes[ord.id] ?? ord.trackingNote ?? ''}
                        onChange={(e) =>
                          setOrderNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        className="sm:col-span-6 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void adminUpdateOrderStatus(ord.id, ord.status, orderNotes[ord.id])
                        }
                        className="sm:col-span-2 py-2 bg-[#2C1E18] text-white text-xs font-medium hover:bg-[#7A2331]"
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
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
          {activeTab === 'tickets' && (
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#2C1E18]">Customer Support Tickets</h2>
              {allTickets.length === 0 ? (
                <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
                  No support queries logged yet.
                </p>
              ) : (
                allTickets.map((t) => (
                  <div key={t.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-[#7A2331]">
                        {t.ticketNumber} · {t.category}
                      </span>
                      <span className="text-[#6B584C]">
                        {t.customerName} ({t.email}) {t.orderId ? `· Order ${t.orderId}` : ''}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl text-[#2C1E18]">{t.subject}</h3>
                    <p className="text-sm text-[#6B584C]">{t.message}</p>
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
                ))
              )}
            </div>
          )}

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

          {/* 9. STOREFRONT, RECOMMENDATION & CHATBOT CONFIG */}
          {activeTab === 'settings' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void adminSaveSiteSettings(settingsDraft);
              }}
              className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-5"
            >
              <h2 className="font-serif text-2xl text-[#2C1E18]">
                Website Content, Recommendations &amp; AI Chatbot Configuration
              </h2>

              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                  Promotional Announcement Bar Text
                </label>
                <input
                  type="text"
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
                    Homepage Hero Headline
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.heroHeadline}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, heroHeadline: e.target.value })
                    }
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
                  Homepage Hero Subheadline
                </label>
                <textarea
                  rows={2}
                  value={settingsDraft.heroSubheadline}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, heroSubheadline: e.target.value })
                  }
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                />
              </div>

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

              <div className="border-t border-[#E6DCCE] pt-5 space-y-4">
                <h3 className="font-serif text-xl text-[#2C1E18]">StylesIndia Assistant Settings</h3>
                <div>
                  <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                    Chatbot Welcome Message
                  </label>
                  <textarea
                    rows={2}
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
                Save All Storefront &amp; AI Settings
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
