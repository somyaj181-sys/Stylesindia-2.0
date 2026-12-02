import { CartItem, CustomerStyleProfile, Product, RecommendationItem, WishlistItem } from '../types/store';

function parseBudgetBounds(budgetRange: string): [number, number] | null {
  switch (budgetRange) {
    case 'Under ₹5,000':
      return [0, 5000];
    case '₹5,000 – ₹8,000':
      return [5000, 8000];
    case '₹8,000 – ₹12,000':
      return [8000, 12000];
    case 'Above ₹12,000':
      return [12000, 100000];
    default:
      return null;
  }
}

export function getPersonalizedRecommendations(params: {
  products: Product[];
  profile: CustomerStyleProfile | null;
  cartItems: CartItem[];
  wishlistItems: WishlistItem[];
  recentlyViewedIds: string[];
  currentProductId?: string;
  boostCategorySlug?: string;
  limit?: number;
}): RecommendationItem[] {
  const {
    products,
    profile,
    cartItems,
    wishlistItems,
    recentlyViewedIds,
    currentProductId,
    boostCategorySlug,
    limit = 4,
  } = params;

  const activeProducts = products.filter(
    (p) => p.availabilityStatus !== 'Out of Stock' && p.id !== currentProductId
  );

  const currentProduct = currentProductId
    ? products.find((p) => p.id === currentProductId)
    : null;

  const cartProductIds = new Set(cartItems.map((c) => c.productId));
  const wishlistProductIds = new Set(wishlistItems.map((w) => w.productId));
  const viewedSet = new Set(recentlyViewedIds);

  const engagedProducts = products.filter(
    (p) => cartProductIds.has(p.id) || wishlistProductIds.has(p.id) || viewedSet.has(p.id)
  );
  const engagedColors = new Set(engagedProducts.flatMap((p) => p.colors.map((c) => c.toLowerCase())));
  const engagedOccasions = new Set(engagedProducts.flatMap((p) => p.occasions.map((o) => o.toLowerCase())));
  const engagedCategories = new Set(engagedProducts.map((p) => p.categorySlug));

  const scored: RecommendationItem[] = activeProducts.map((product) => {
    let score = 10;
    const reasons: string[] = [];

    if (profile) {
      if (
        profile.preferredCategory &&
        profile.preferredCategory !== 'Both Collections' &&
        (profile.preferredCategory.toLowerCase().includes('ladies')
          ? product.categorySlug === 'ladies-unstitched-suits'
          : product.categorySlug === 'kids-jodhpuri-suits')
      ) {
        score += 24;
        reasons.push(`matches your preferred ${product.categoryName}`);
      }

      const matchedColors = product.colors.filter((c) =>
        profile.preferredColors.some(
          (pref) => c.toLowerCase().includes(pref.toLowerCase()) || pref.toLowerCase().includes(c.toLowerCase())
        )
      );
      if (matchedColors.length > 0) {
        score += 18;
        reasons.push(`in your favorite ${matchedColors[0]} palette`);
      }

      const matchedOccasions = product.occasions.filter((occ) =>
        profile.occasionPreferences.some((pref) => occ.toLowerCase().includes(pref.toLowerCase()))
      );
      if (matchedOccasions.length > 0) {
        score += 16;
        reasons.push(`ideal for ${matchedOccasions[0]} celebrations`);
      }

      const matchedStyles = product.styleTags.filter((tag) =>
        profile.preferredStyles.some((pref) => tag.toLowerCase().includes(pref.toLowerCase()))
      );
      if (matchedStyles.length > 0) {
        score += 14;
        reasons.push(`fits your ${matchedStyles[0].toLowerCase()} aesthetic`);
      }

      const bounds = parseBudgetBounds(profile.budgetRange);
      if (bounds && product.sellingPrice >= bounds[0] && product.sellingPrice <= bounds[1]) {
        score += 15;
        reasons.push(`within your ${profile.budgetRange} budget`);
      }

      if (
        profile.fitPreference &&
        product.fitTags.some((f) => f.toLowerCase().includes(profile.fitPreference.toLowerCase()))
      ) {
        score += 10;
      }

      // Optional measurement-aware fabric & drape note ONLY when user explicitly consented
      if (profile.measurementConsent && profile.heightCm) {
        if (profile.heightCm >= 165 && product.categorySlug === 'ladies-unstitched-suits') {
          score += 6;
          reasons.push('2.5m generous kurta cut tailored cleanly for taller silhouettes');
        } else if (profile.heightCm < 165 && product.styleTags.includes('Lightweight')) {
          score += 6;
          reasons.push('fluid lightweight drape that flatters petite proportions');
        }
      }
    }

    // Shopping activity & currently selected product signals
    if (currentProduct) {
      if (product.categorySlug === currentProduct.categorySlug) {
        score += 12;
      }
      const sharedOccasion = product.occasions.find((o) => currentProduct.occasions.includes(o));
      if (sharedOccasion && reasons.length < 2) {
        score += 10;
        reasons.push(`curated for ${sharedOccasion} events like your selected piece`);
      }
    } else if (engagedProducts.length > 0) {
      const colorOverlap = product.colors.find((c) => engagedColors.has(c.toLowerCase()));
      const occOverlap = product.occasions.find((o) => engagedOccasions.has(o.toLowerCase()));
      if (colorOverlap && reasons.length === 0) {
        score += 12;
        reasons.push(`echoes the ${colorOverlap} tones you recently browsed`);
      } else if (occOverlap && reasons.length === 0) {
        score += 10;
        reasons.push(`paired with your recent ${occOverlap} picks`);
      }
    }

    if (boostCategorySlug && product.categorySlug === boostCategorySlug) {
      score += 4;
    }
    if (product.isBestSeller) score += 5;
    if (product.isTrending) score += 4;
    if (cartProductIds.has(product.id)) score -= 8;

    const reasonText =
      reasons.length > 0
        ? `Picked because it ${reasons.slice(0, 2).join(' and ')}.`
        : product.isBestSeller
        ? 'Atelier bestseller praised for its handworked embroidery and breathable silk drape.'
        : 'Curated from our latest artisanal release for effortless festive elegance.';

    return {
      product,
      score,
      reason: reasonText,
      isComplementary: false,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const primarySelection = scored.slice(0, Math.max(1, limit - 1));

  // Ensure at least one complementary cross-category family coordination piece when possible
  const primaryCategory =
    currentProduct?.categorySlug ||
    (engagedCategories.size === 1 ? Array.from(engagedCategories)[0] : primarySelection[0]?.product.categorySlug);

  const complementaryCandidate = scored.find(
    (item) =>
      item.product.categorySlug !== primaryCategory &&
      !primarySelection.some((p) => p.product.id === item.product.id)
  );

  if (complementaryCandidate && primarySelection.length < limit) {
    const compReason =
      complementaryCandidate.product.categorySlug === 'kids-jodhpuri-suits'
        ? 'Complementary family pairing: coordinate this tailored Kids’ Jodhpuri Suit with your ladies’ festive look.'
        : 'Complementary family pairing: pair this Ladies’ Unstitched Embroidered Suit with your Kids’ Jodhpuri ensemble.';

    return [
      ...primarySelection,
      {
        ...complementaryCandidate,
        isComplementary: true,
        reason: compReason,
      },
    ];
  }

  return scored.slice(0, limit);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
