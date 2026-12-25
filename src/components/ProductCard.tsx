import React from 'react';
import { Heart, ShoppingBag, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/recommendations';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
  onNavigate: (path: string) => void;
  recommendationReason?: string;
  isComplementary?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onNavigate,
  recommendationReason,
  isComplementary,
}) => {
  const { addToCart, toggleWishlist, isInWishlist, openTryOn } = useStore();
  const wishlisted = isInWishlist(product.id);
  const defaultCut =
    product.categorySlug === 'kids-jodhpuri-suits' ? '6–7 Years' : 'Unstitched 3-Piece Set';

  return (
    <article className="group h-full flex flex-col bg-[#FBF9F5] border border-[#E6DCCE]/80 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-[#B89352]/80 hover:shadow-[0_16px_36px_-20px_rgba(44,30,24,0.34)]">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F3ECE1]">
        <button
          type="button"
          onClick={() => onNavigate(`/product/${product.slug}`)}
          className="block w-full h-full text-left"
          aria-label={`View ${product.title}`}
        >
          <SmartImage
            src={product.images[0]}
            alt={product.title}
            fallbackTitle={product.title}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
          />
        </button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.82 }}
          onClick={() => void toggleWishlist(product)}
          aria-label={wishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
          className="absolute top-3 right-3 w-10 h-10 bg-[#FAF7F2]/90 border border-[#E6DCCE] flex items-center justify-center text-[#2C1E18] hover:text-[#7A2331] hover:border-[#7A2331]/40 transition-colors"
        >
          <Heart
            className="w-4 h-4 transition-transform duration-200 hover:scale-110"
            fill={wishlisted ? '#7A2331' : 'none'}
            stroke={wishlisted ? '#7A2331' : 'currentColor'}
          />
        </motion.button>

        <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5 opacity-95 sm:opacity-0 sm:translate-y-2 sm:group-hover:opacity-100 sm:group-hover:translate-y-0 focus-within:opacity-100 focus-within:translate-y-0 transition-all duration-300 ease-out">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openTryOn(product.id);
            }}
            className="w-full py-2 px-3 rounded-full bg-[#2C1E18]/92 text-[#FAF7F2] border border-[#B89352]/70 text-[11px] font-medium tracking-wide flex items-center justify-center gap-1.5 hover:bg-[#2C1E18] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#B89352]" />
            <span>Try It On</span>
          </button>
          {product.availabilityStatus !== 'Out of Stock' && (
            <button
              type="button"
              onClick={() => void addToCart(product, product.colors[0] || 'Ivory', defaultCut, 1)}
              className="atelier-cta-sheen w-full py-2.5 px-4 bg-[#7A2331] text-white text-xs font-medium tracking-wide flex items-center justify-center gap-2 hover:bg-[#5F1924] transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Quick Add to Bag</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <p className="text-xs text-[#6B584C] tracking-wide mb-1.5 flex items-center gap-1.5 flex-wrap">
            <span>{product.categorySlug === 'kids-jodhpuri-suits' ? "Kids' Jodhpuri" : "Ladies' Unstitched"}</span>
            <span aria-hidden="true">·</span>
            <span>{product.availabilityStatus}</span>
            {isComplementary && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#7A2331] font-medium">Family Pairing</span>
              </>
            )}
          </p>

          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.slug}`)}
            className="text-left block w-full"
          >
            <h3 className="font-serif text-lg leading-snug text-[#2C1E18] group-hover:text-[#7A2331] transition-colors line-clamp-2">
              {product.title}
            </h3>
          </button>

          {recommendationReason && (
            <p className="mt-2 text-xs text-[#6B584C] leading-relaxed border-t border-[#E6DCCE]/70 pt-2">
              {recommendationReason}
            </p>
          )}
        </div>

        <div className="pt-1 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[15px] font-semibold text-[#2C1E18]">
              {formatINR(product.sellingPrice)}
            </span>
            {product.originalPrice > product.sellingPrice && (
              <span className="text-xs text-[#6B584C] line-through">
                {formatINR(product.originalPrice)}
              </span>
            )}
          </div>
          {product.discountPercent > 0 && (
            <span className="text-xs font-medium text-[#7A2331] tabular-nums whitespace-nowrap">
              {product.discountPercent}% off
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
