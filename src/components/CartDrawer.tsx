import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/recommendations';
import { SmartImage } from './SmartImage';
import { ATELIER_EASE } from './AtelierMotion';

interface CartDrawerProps {
  onNavigate: (path: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onNavigate }) => {
  const {
    cart,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQuantity,
    removeFromCart,
    siteSettings,
  } = useStore();

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const freeThreshold = siteSettings.freeShippingThreshold || 4999;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);

  return (
    <AnimatePresence>
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="fixed inset-0 bg-[#1F1410]/45 backdrop-blur-[2px]"
            onClick={() => setCartDrawerOpen(false)}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-label="Shopping Bag"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.36, ease: ATELIER_EASE }}
            className="relative z-10 w-full max-w-md bg-[#FAF7F2] h-full flex flex-col border-l border-[#E6DCCE] shadow-xl"
          >
        <div className="px-6 py-5 border-b border-[#E6DCCE] flex items-center justify-between">
          <div>
            <h2 className="font-serif text-2xl text-[#2C1E18]">Shopping Bag</h2>
            <p className="text-xs text-[#6B584C] tabular-nums">
              {cart.reduce((sum, i) => sum + i.quantity, 0)} item(s) selected
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping bag"
            className="w-10 h-10 flex items-center justify-center text-[#6B584C] hover:text-[#2C1E18]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#F3ECE1] border-b border-[#E6DCCE] text-xs text-[#2C1E18]">
            {remainingForFree > 0 ? (
              <span>
                Add <strong className="tabular-nums">{formatINR(remainingForFree)}</strong> more for
                complimentary insured shipping.
              </span>
            ) : (
              <span className="text-[#7A2331] font-medium">
                Your order qualifies for complimentary insured shipping.
              </span>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#B89352]" strokeWidth={1.2} />
              <p className="font-serif text-2xl text-[#2C1E18]">Your bag is empty</p>
              <p className="text-sm text-[#6B584C]">
                Explore our unstitched silk suits and tailored Kids’ Jodhpuri ensembles.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  onNavigate('/shop');
                }}
                className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
              >
                Explore Collections
              </button>
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {cart.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 24, height: 0, marginBottom: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.25, ease: ATELIER_EASE }}
                  className="flex gap-4 pb-5 border-b border-[#E6DCCE]/80 overflow-hidden"
                >
                <div className="w-20 h-24 bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden">
                  <SmartImage
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <h3 className="font-serif text-base text-[#2C1E18] leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#6B584C] mt-1">
                      {item.color} · {item.sizeOrCut}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <div className="inline-flex items-center border border-[#E6DCCE] bg-white">
                      <button
                        type="button"
                        onClick={() => void updateCartQuantity(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-[#2C1E18] hover:bg-[#F3ECE1]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void updateCartQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-[#2C1E18] hover:bg-[#F3ECE1]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-[#2C1E18] tabular-nums">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeFromCart(item.id)}
                        aria-label={`Remove ${item.title}`}
                        className="text-[#6B584C] hover:text-[#7A2331]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#E6DCCE] bg-[#FBF9F5] space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6B584C]">Subtotal</span>
              <span className="text-lg font-semibold text-[#2C1E18] tabular-nums">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#6B584C]">
              Coupons and delivery charges are calculated on the Cart &amp; Checkout pages.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  onNavigate('/cart');
                }}
                className="py-3 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  onNavigate('/checkout');
                }}
                className="py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] transition-colors"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
