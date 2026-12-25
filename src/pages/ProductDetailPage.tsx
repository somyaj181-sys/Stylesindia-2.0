import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, Sparkles, Star, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getPersonalizedRecommendations } from '../utils/recommendations';
import { SmartImage } from '../components/SmartImage';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

const KIDS_SIZES = ['2–3 Years', '4–5 Years', '6–7 Years', '8–9 Years', '10–11 Years', '12–14 Years'];
const LADIES_CUTS = ['Unstitched 3-Piece Set (Standard 2.5m)', 'Unstitched Set + Muslin Gift Wrap'];

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug, onNavigate }) => {
  const {
    products,
    reviews,
    user,
    styleProfile,
    cart,
    wishlist,
    recentlyViewedIds,
    siteSettings,
    addToCart,
    toggleWishlist,
    isInWishlist,
    trackProductView,
    submitReview,
    signInWithGoogle,
    setCartDrawerOpen,
    openTryOn,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [activeSpecTab, setActiveSpecTab] = useState<'details' | 'fabric' | 'care' | 'delivery'>('details');

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (product) {
      setActiveImageIndex(0);
      setSelectedColor(product.colors[0] || 'Ivory');
      setSelectedSize(
        product.categorySlug === 'kids-jodhpuri-suits' ? KIDS_SIZES[2] : LADIES_CUTS[0]
      );
      setQuantity(1);
      trackProductView(product.id);
    }
  }, [product?.id]);

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.productId === product.id) : []),
    [reviews, product]
  );

  const similarAndComplementary = useMemo(() => {
    if (!product) return [];
    return getPersonalizedRecommendations({
      products,
      profile: styleProfile,
      cartItems: cart,
      wishlistItems: wishlist,
      recentlyViewedIds,
      currentProductId: product.id,
      boostCategorySlug: siteSettings.recommendationBoostCategory,
      limit: 4,
    });
  }, [products, styleProfile, cart, wishlist, recentlyViewedIds, product, siteSettings.recommendationBoostCategory]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl text-[#2C1E18] mb-3">Ensemble Not Found</h1>
        <p className="text-sm text-[#6B584C] mb-6">
          This piece may have been archived or moved to another collection.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-6 py-2.5 bg-[#7A2331] text-white text-sm font-medium"
        >
          Browse All Collections
        </button>
      </div>
    );
  }

  const wishlisted = isInWishlist(product.id);
  const sizeOptions = product.categorySlug === 'kids-jodhpuri-suits' ? KIDS_SIZES : LADIES_CUTS;

  const handleBuyNow = async () => {
    await addToCart(product, selectedColor || product.colors[0] || 'Ivory', selectedSize || sizeOptions[0], quantity);
    setCartDrawerOpen(false);
    onNavigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTitle.trim() || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await submitReview({
        productId: product.id,
        rating: reviewRating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Breadcrumb */}
      <div className="mb-8 flex items-center gap-2 text-xs text-[#6B584C]">
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="inline-flex items-center gap-1 hover:text-[#7A2331] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Shop</span>
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() =>
            onNavigate(product.categorySlug === 'kids-jodhpuri-suits' ? '/kids' : '/women')
          }
          className="hover:text-[#7A2331] transition-colors"
        >
          {product.categoryName}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#2C1E18] truncate">{product.title}</span>
      </div>

      {/* Main Contiguous PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Sticky Multi-Image Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-28 space-y-4">
          <div className="aspect-[3/4] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
            <SmartImage
              src={product.images[activeImageIndex] || product.images[0]}
              alt={product.title}
              fallbackTitle={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`aspect-[3/4] bg-[#F3ECE1] overflow-hidden border transition-colors ${
                    activeImageIndex === idx ? 'border-[#7A2331]' : 'border-[#E6DCCE] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SmartImage src={img} alt={`${product.title} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="border-b border-[#E6DCCE] pb-6">
            <p className="text-xs text-[#6B584C] tracking-wide mb-2 flex items-center gap-2 flex-wrap">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">SKU: {product.sku}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#7A2331] font-medium">{product.availabilityStatus}</span>
            </p>

            <h1 className="font-serif text-3xl sm:text-4xl text-[#2C1E18] leading-tight mb-3">
              {product.title}
            </h1>

            <div className="flex items-center gap-3 text-xs text-[#6B584C] mb-5">
              <div className="flex items-center gap-1 text-[#B89352]">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span className="font-medium text-[#2C1E18] tabular-nums">{product.rating.toFixed(1)}</span>
              </div>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.reviewCount + productReviews.length} customer reviews</span>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-[#2C1E18]">
                {formatINR(product.sellingPrice)}
              </span>
              {product.originalPrice > product.sellingPrice && (
                <>
                  <span className="text-base text-[#6B584C] line-through">
                    {formatINR(product.originalPrice)}
                  </span>
                  <span className="text-sm font-medium text-[#7A2331]">
                    Save {product.discountPercent}%
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-[#6B584C] mt-1">Inclusive of all taxes · Insured pan-India shipping</p>
          </div>

          <p className="text-sm text-[#2C1E18]/90 leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div>
            <p className="text-xs font-medium text-[#2C1E18] mb-2.5">
              Color Palette: <span className="font-normal text-[#6B584C]">{selectedColor}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`px-3.5 py-2 text-xs border transition-colors whitespace-nowrap ${
                    selectedColor === color
                      ? 'border-[#7A2331] bg-[#7A2331]/10 text-[#2C1E18] font-medium'
                      : 'border-[#E6DCCE] bg-white text-[#6B584C] hover:border-[#2C1E18]'
                  }`}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          {/* Size / Unstitched Format Selector */}
          <div>
            <p className="text-xs font-medium text-[#2C1E18] mb-2.5">
              {product.categorySlug === 'kids-jodhpuri-suits' ? 'Select Child Age / Size' : 'Select Format'}
            </p>
            <div className="flex flex-wrap gap-2">
              {sizeOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedSize(opt)}
                  className={`px-3.5 py-2 text-xs border transition-colors whitespace-nowrap ${
                    selectedSize === opt
                      ? 'border-[#7A2331] bg-[#7A2331] text-white font-medium'
                      : 'border-[#E6DCCE] bg-white text-[#2C1E18] hover:border-[#7A2331]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + Primary Purchase Actions */}
          <div className="pt-2 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-[#E6DCCE] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-11 flex items-center justify-center text-[#2C1E18] hover:bg-[#F3ECE1]"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-11 flex items-center justify-center text-[#2C1E18] hover:bg-[#F3ECE1]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.availabilityStatus === 'Out of Stock'}
                onClick={() =>
                  void addToCart(
                    product,
                    selectedColor || product.colors[0] || 'Ivory',
                    selectedSize || sizeOptions[0],
                    quantity
                  )
                }
                className="flex-1 min-w-[160px] h-11 px-6 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {product.availabilityStatus === 'Out of Stock' ? 'Out of Stock' : 'Add to Cart'}
              </button>

              <button
                type="button"
                onClick={() => void toggleWishlist(product)}
                aria-label="Toggle wishlist"
                className="w-11 h-11 border border-[#E6DCCE] bg-white flex items-center justify-center text-[#2C1E18] hover:border-[#7A2331] hover:text-[#7A2331] transition-colors"
              >
                <Heart
                  className="w-4 h-4"
                  fill={wishlisted ? '#7A2331' : 'none'}
                  stroke={wishlisted ? '#7A2331' : 'currentColor'}
                />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {product.availabilityStatus !== 'Out of Stock' && (
                <button
                  type="button"
                  onClick={() => void handleBuyNow()}
                  className="w-full h-11 border border-[#2C1E18] text-[#2C1E18] text-sm font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
                >
                  Buy Now — Proceed to Checkout
                </button>
              )}
              <button
                type="button"
                onClick={() => openTryOn(product.id)}
                className="atelier-cta-sheen w-full h-11 rounded-full bg-[#2C1E18] text-[#FAF7F2] border border-[#B89352]/80 text-sm font-medium hover:bg-[#412A22] transition-colors inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4 text-[#B89352]" />
                <span>Try It On (Virtual)</span>
              </button>
            </div>
          </div>

          {/* Trust & Dispatch Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E6DCCE] text-xs text-[#6B584C]">
            <div className="flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5" />
              <span>{product.deliveryInfo}</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5" />
              <span>COD &amp; Razorpay UPI/Card accepted · Easy 7-day return on unused garments</span>
            </div>
          </div>

          {/* Specifications Tabs */}
          <div className="border-t border-[#E6DCCE] pt-6">
            <div className="flex items-center gap-6 border-b border-[#E6DCCE] text-xs font-medium overflow-x-auto">
              {[
                { key: 'details' as const, label: 'Embroidery & Design' },
                { key: 'fabric' as const, label: 'Fabric & Dimensions' },
                { key: 'care' as const, label: 'Care Instructions' },
                { key: 'delivery' as const, label: 'Delivery & Returns' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveSpecTab(t.key)}
                  className={`pb-3 border-b-2 transition-colors whitespace-nowrap ${
                    activeSpecTab === t.key
                      ? 'border-[#7A2331] text-[#2C1E18]'
                      : 'border-transparent text-[#6B584C] hover:text-[#2C1E18]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="pt-4 text-sm text-[#6B584C] leading-relaxed space-y-2">
              {activeSpecTab === 'details' && (
                <>
                  <p>{product.embroideryDetails}</p>
                  <p className="text-xs text-[#2C1E18] pt-1">
                    Recommended Occasions: {product.occasions.join(' · ')}
                  </p>
                </>
              )}
              {activeSpecTab === 'fabric' && (
                <>
                  <p>{product.fabric}</p>
                  <p className="text-xs text-[#2C1E18] pt-1">
                    Fit / Tailoring Profile: {product.fitTags.join(' · ')}
                  </p>
                </>
              )}
              {activeSpecTab === 'care' && <p>{product.careInstructions}</p>}
              {activeSpecTab === 'delivery' && (
                <>
                  <p>{product.deliveryInfo}</p>
                  <p>
                    Complimentary shipping on orders above ₹
                    {siteSettings.freeShippingThreshold.toLocaleString('en-IN')}. Unused, unstitched
                    items are eligible for return or exchange within 7 days of delivery.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-20 pt-14 border-t border-[#E6DCCE]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Patron Feedback</p>
              <h2 className="font-serif text-3xl text-[#2C1E18]">Customer Reviews</h2>
            </div>

            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6">
              <h3 className="font-serif text-xl text-[#2C1E18] mb-3">Write a Review</h3>
              {!user ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#6B584C]">
                    Sign in with your Google account to share feedback on this ensemble.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
                  >
                    Sign In to Review
                  </button>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1.5">Rating</label>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setReviewRating(num)}
                          aria-label={`Rate ${num} stars`}
                          className="p-1"
                        >
                          <Star
                            className="w-5 h-5"
                            fill={num <= reviewRating ? '#B89352' : 'none'}
                            stroke={num <= reviewRating ? '#B89352' : '#6B584C'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">Title</label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="e.g., Exquisite drape and zari work"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">Review</label>
                    <textarea
                      required
                      rows={3}
                      maxLength={1500}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share details on fabric texture, embroidery, and delivery experience..."
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] disabled:opacity-60"
                  >
                    {submittingReview ? 'Submitting...' : 'Publish Review'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {productReviews.length === 0 ? (
              <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-8 text-sm text-[#6B584C]">
                Be the first customer to leave a review for <span className="text-[#2C1E18] font-medium">{product.title}</span>.
              </div>
            ) : (
              productReviews.map((rev) => (
                <article key={rev.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-[#B89352]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    {rev.verifiedPurchase && (
                      <span className="text-xs text-[#7A2331] inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Verified Buyer
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif text-lg text-[#2C1E18]">{rev.title}</h4>
                  <p className="text-sm text-[#6B584C] leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-[#6B584C]/80 pt-1">Reviewed by {rev.authorName}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Picked for Your Style & Similar Products */}
      <section className="mt-20 pt-14 border-t border-[#E6DCCE]">
        <div className="mb-8">
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Curated Pairings</p>
          <h2 className="font-serif text-3xl text-[#2C1E18]">Picked for Your Style</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {similarAndComplementary.map((rec) => (
            <ProductCard
              key={rec.product.id}
              product={rec.product}
              onNavigate={onNavigate}
              recommendationReason={rec.reason}
              isComplementary={rec.isComplementary}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
