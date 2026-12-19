import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Lock, Minus, Plus, ShieldCheck, Tag, Trash2, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiUrl } from '../lib/api';
import { Coupon, Order, PaymentMethod } from '../types/store';
import { formatINR } from '../utils/recommendations';
import { SmartImage } from '../components/SmartImage';

interface NavProps {
  onNavigate: (path: string) => void;
}

function computeCouponDiscount(coupon: Coupon | null, subtotal: number): number {
  if (!coupon || !coupon.isActive || subtotal < coupon.minOrderValue) return 0;
  if (coupon.discountType === 'FLAT') {
    return Math.min(subtotal, coupon.discountValue);
  }
  const raw = Math.round((subtotal * coupon.discountValue) / 100);
  return coupon.maxDiscount ? Math.min(raw, coupon.maxDiscount) : raw;
}

export const CartPage: React.FC<NavProps & { onApplyCouponForCheckout: (code: string) => void }> = ({
  onNavigate,
  onApplyCouponForCheckout,
}) => {
  const { cart, coupons, siteSettings, updateCartQuantity, removeFromCart, notify } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const discount = computeCouponDiscount(appliedCoupon, subtotal);
  const deliveryCharge =
    subtotal === 0 || subtotal >= siteSettings.freeShippingThreshold
      ? 0
      : siteSettings.flatDeliveryCharge;
  const finalTotal = Math.max(0, subtotal - discount + deliveryCharge);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
    if (!found) {
      notify('Coupon code not found or inactive.', 'error');
      return;
    }
    if (subtotal < found.minOrderValue) {
      notify(`Minimum order of ${formatINR(found.minOrderValue)} required for ${found.code}.`, 'error');
      return;
    }
    setAppliedCoupon(found);
    onApplyCouponForCheckout(found.code);
    notify(`Coupon ${found.code} applied.`, 'success');
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DCCE] pb-6 mb-10">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Review Your Bag</p>
        <h1 className="font-serif text-4xl text-[#2C1E18]">Shopping Cart</h1>
      </div>

      {cart.length === 0 ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-14 text-center space-y-4">
          <h2 className="font-serif text-2xl text-[#2C1E18]">Your shopping cart is empty</h2>
          <p className="text-sm text-[#6B584C]">
            Browse our Ladies’ Unstitched Embroidered Suits and Kids’ Jodhpuri Suits to begin.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-7 py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Cart Items Table */}
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.id}
                className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 flex flex-col sm:flex-row gap-5"
              >
                <div className="w-24 h-32 bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden">
                  <SmartImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono text-[#6B584C]">SKU: {item.sku}</p>
                    <h3 className="font-serif text-xl text-[#2C1E18] mt-0.5">{item.title}</h3>
                    <p className="text-xs text-[#6B584C] mt-1">
                      Color: {item.color} · Format/Size: {item.sizeOrCut}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E6DCCE]/60">
                    <div className="inline-flex items-center border border-[#E6DCCE] bg-white">
                      <button
                        type="button"
                        onClick={() => void updateCartQuantity(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-9 h-9 flex items-center justify-center hover:bg-[#F3ECE1]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => void updateCartQuantity(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-9 h-9 flex items-center justify-center hover:bg-[#F3ECE1]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-5">
                      <div className="text-right tabular-nums">
                        <p className="text-base font-semibold text-[#2C1E18]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </p>
                        {item.originalPrice > item.unitPrice && (
                          <p className="text-xs text-[#6B584C] line-through">
                            {formatINR(item.originalPrice * item.quantity)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeFromCart(item.id)}
                        className="text-xs text-[#6B584C] hover:text-[#7A2331] inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Summary & Coupon Box */}
          <aside className="lg:col-span-4 bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-6">
            <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
              Order Summary
            </h2>

            <form onSubmit={handleApplyCoupon} className="space-y-2.5">
              <label className="block text-xs font-medium text-[#2C1E18]">Discount Coupon</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter code (e.g. WELCOME10)"
                  className="flex-1 bg-white border border-[#E6DCCE] px-3 py-2 text-xs uppercase font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 border border-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors whitespace-nowrap"
                >
                  Apply
                </button>
              </div>
              {coupons.length > 0 && (
                <div className="pt-1 space-y-1">
                  {coupons.slice(0, 3).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCouponInput(c.code);
                        if (subtotal >= c.minOrderValue) {
                          setAppliedCoupon(c);
                          onApplyCouponForCheckout(c.code);
                          notify(`Coupon ${c.code} applied.`, 'success');
                        } else {
                          notify(`Add ${formatINR(c.minOrderValue - subtotal)} more to use ${c.code}.`, 'info');
                        }
                      }}
                      className="block w-full text-left text-[11px] text-[#6B584C] hover:text-[#7A2331]"
                    >
                      <Tag className="w-3 h-3 inline mr-1 text-[#B89352]" />
                      <strong className="font-mono text-[#2C1E18]">{c.code}</strong> — {c.description}
                    </button>
                  ))}
                </div>
              )}
            </form>

            <div className="space-y-2.5 text-sm border-t border-[#E6DCCE] pt-4 tabular-nums">
              <div className="flex justify-between text-[#6B584C]">
                <span>Subtotal</span>
                <span className="text-[#2C1E18]">{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#7A2331]">
                  <span>Coupon ({appliedCoupon?.code})</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#6B584C]">
                <span>Insured Delivery</span>
                <span className="text-[#2C1E18]">
                  {deliveryCharge === 0 ? 'Complimentary' : formatINR(deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#2C1E18] border-t border-[#E6DCCE] pt-3">
                <span>Final Total</span>
                <span>{formatINR(finalTotal)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/checkout')}
              className="w-full py-3.5 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors"
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
};

export const CheckoutPage: React.FC<
  NavProps & {
    initialCouponCode?: string;
    onOrderCreated: (order: Order) => void;
  }
> = ({ onNavigate, initialCouponCode = '', onOrderCreated }) => {
  const {
    user,
    cart,
    coupons,
    addresses,
    styleProfile,
    siteSettings,
    signInWithGoogle,
    placeOrder,
    notify,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [orderInstructions, setOrderInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('RAZORPAY');
  const [couponCode, setCouponCode] = useState(initialCouponCode);
  const [submitting, setSubmitting] = useState(false);

  // Razorpay Sandbox Checkout Verification Modal State
  const [razorpayModal, setRazorpayModal] = useState<{
    open: boolean;
    orderId: string;
    amount: number;
    sandboxToken: string;
    channel: 'UPI' | 'CARD' | 'NETBANKING';
  } | null>(null);

  useEffect(() => {
    const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
    if (defaultAddr) {
      setFullName(defaultAddr.fullName);
      setPhone(defaultAddr.phone);
      setLine1(defaultAddr.line1);
      setLine2(defaultAddr.line2 || '');
      setCity(defaultAddr.city);
      setStateName(defaultAddr.state);
      setPostalCode(defaultAddr.postalCode);
    } else if (user) {
      setFullName(styleProfile?.fullName || user.displayName || '');
      setPhone(styleProfile?.phone || '');
    }
    if (user) {
      setEmail(styleProfile?.email || user.email || '');
    }
  }, [addresses, user, styleProfile]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [cart]
  );

  const activeCoupon = useMemo(() => {
    const code = couponCode.trim().toUpperCase();
    return coupons.find((c) => c.code.toUpperCase() === code && c.isActive) || null;
  }, [couponCode, coupons]);

  const discountAmount = computeCouponDiscount(activeCoupon, subtotal);
  const deliveryCharge =
    subtotal === 0 || subtotal >= siteSettings.freeShippingThreshold
      ? 0
      : siteSettings.flatDeliveryCharge;
  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);

  const buildOrderPayload = (
    method: PaymentMethod,
    paymentStatus: 'PENDING' | 'PAID',
    razorpayOrderId?: string,
    razorpayPaymentId?: string
  ) => ({
    customerName: fullName,
    customerEmail: email,
    customerPhone: phone,
    shippingAddress: {
      fullName,
      phone,
      line1,
      line2,
      city,
      state: stateName,
      postalCode,
    },
    items: cart.map((i) => ({
      productId: i.productId,
      title: i.title,
      image: i.image,
      color: i.color,
      sizeOrCut: i.sizeOrCut,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      sku: i.sku,
    })),
    subtotal,
    discountAmount,
    couponCode: activeCoupon && discountAmount > 0 ? activeCoupon.code : '',
    deliveryCharge,
    totalAmount,
    paymentMethod: method,
    paymentStatus,
    razorpayOrderId,
    razorpayPaymentId,
    orderInstructions,
  });

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('Please sign in with Google to place your order.', 'info');
      await signInWithGoogle();
      return;
    }
    if (cart.length === 0) return;

    setSubmitting(true);
    try {
      if (paymentMethod === 'COD') {
        const order = await placeOrder(buildOrderPayload('COD', 'PENDING'));
        onOrderCreated(order);
        onNavigate('/order-confirmation');
        return;
      }

      // Initialize Razorpay order via secure backend route
      const res = await fetch(apiUrl('/api/payments/razorpay/create-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountInRupees: totalAmount,
          receipt: `SI_${Date.now()}`,
        }),
      });
      const data = (await res.json()) as {
        mode?: 'live' | 'sandbox';
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        sandboxToken?: string;
        error?: string;
      };

      if (!res.ok || !data.orderId || !data.amount) {
        notify(data.error || 'Unable to start Razorpay checkout.', 'error');
        return;
      }

      if (data.mode === 'live' && data.keyId) {
        const loaded = await new Promise<boolean>((resolve) => {
          if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
            resolve(true);
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });

        if (!loaded || !(window as unknown as { Razorpay?: unknown }).Razorpay) {
          notify('Unable to load Razorpay Checkout script. Please try again.', 'error');
          return;
        }

        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;

        const rzp = new RazorpayCtor({
          key: data.keyId,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'StylesIndia',
          description: 'Indian Ethnic Wear Order',
          order_id: data.orderId,
          prefill: {
            name: fullName,
            email,
            contact: phone,
          },
          theme: { color: '#7A2331' },
          handler: async (rzpResp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await fetch(apiUrl('/api/payments/razorpay/verify'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  mode: 'live',
                  orderId: rzpResp.razorpay_order_id,
                  paymentId: rzpResp.razorpay_payment_id,
                  signature: rzpResp.razorpay_signature,
                }),
              });
              const verifyData = (await verifyRes.json()) as {
                verified?: boolean;
                orderId?: string;
                paymentId?: string;
                error?: string;
              };
              if (!verifyRes.ok || !verifyData.verified) {
                notify(verifyData.error || 'Payment signature verification failed.', 'error');
                return;
              }
              const order = await placeOrder(
                buildOrderPayload('RAZORPAY', 'PAID', verifyData.orderId, verifyData.paymentId)
              );
              onOrderCreated(order);
              onNavigate('/order-confirmation');
            } catch {
              notify('Payment verification failed. Please contact support.', 'error');
            }
          },
        });
        rzp.open();
        return;
      }

      setRazorpayModal({
        open: true,
        orderId: data.orderId,
        amount: data.amount,
        sandboxToken: data.sandboxToken || '',
        channel: 'UPI',
      });
    } catch (err) {
      console.error('Checkout error:', err);
      notify('Could not complete checkout. Please verify your details and try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRazorpayPayment = async () => {
    if (!razorpayModal) return;
    setSubmitting(true);
    try {
      const verifyRes = await fetch(apiUrl('/api/payments/razorpay/verify'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'sandbox',
          orderId: razorpayModal.orderId,
          amount: razorpayModal.amount,
          sandboxToken: razorpayModal.sandboxToken,
        }),
      });
      const verifyData = (await verifyRes.json()) as {
        verified?: boolean;
        orderId?: string;
        paymentId?: string;
        error?: string;
      };

      if (!verifyRes.ok || !verifyData.verified) {
        notify(verifyData.error || 'Payment signature verification failed.', 'error');
        return;
      }

      const order = await placeOrder(
        buildOrderPayload('RAZORPAY', 'PAID', verifyData.orderId, verifyData.paymentId)
      );
      setRazorpayModal(null);
      onOrderCreated(order);
      onNavigate('/order-confirmation');
    } catch (err) {
      console.error('Razorpay verify error:', err);
      notify('Payment verification failed. Please retry.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#2C1E18]">Nothing to Checkout</h1>
        <p className="text-sm text-[#6B584C]">Add ensembles to your bag before checking out.</p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
        >
          Browse Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DCCE] pb-6 mb-10">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Secure Order Placement</p>
        <h1 className="font-serif text-4xl text-[#2C1E18]">Checkout</h1>
      </div>

      {!user && (
        <div className="bg-[#F3ECE1] border border-[#E6DCCE] p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-[#2C1E18]">Sign in required to place an order</h2>
            <p className="text-xs text-[#6B584C] mt-1">
              Sign in with Google so you can track deliveries, download receipts, and save shipping addresses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] whitespace-nowrap"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Saved Addresses Quick Fill */}
          {addresses.length > 0 && (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6">
              <p className="text-xs font-medium text-[#2C1E18] mb-3">Use a Saved Address</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setFullName(addr.fullName);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setLine2(addr.line2 || '');
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPostalCode(addr.postalCode);
                    }}
                    className="text-left p-3.5 bg-white border border-[#E6DCCE] hover:border-[#7A2331] text-xs space-y-1"
                  >
                    <p className="font-medium text-[#2C1E18]">{addr.label} · {addr.fullName}</p>
                    <p className="text-[#6B584C]">
                      {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer & Shipping Information */}
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#2C1E18]">1. Customer &amp; Shipping Address</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  minLength={7}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">PIN / Postal Code *</label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="302001"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C1E18] mb-1">Street Address / House No. *</label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="House / Flat number, Building, Street"
                className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C1E18] mb-1">Landmark / Locality (Optional)</label>
              <input
                type="text"
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                placeholder="Nearby landmark or apartment wing"
                className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Jaipur"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Rajasthan"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                Order &amp; Delivery Instructions (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={orderInstructions}
                onChange={(e) => setOrderInstructions(e.target.value)}
                placeholder="Add tailoring notes, gift wrapping requests, preferred delivery timing, or landmark/gate instructions..."
                className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
              />
              <p className="text-[11px] text-[#6B584C] mt-1 text-right tabular-nums">
                {orderInstructions.length}/500
              </p>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-4">
            <h2 className="font-serif text-2xl text-[#2C1E18]">2. Payment Method</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setPaymentMethod('RAZORPAY')}
                className={`p-5 text-left border transition-colors ${
                  paymentMethod === 'RAZORPAY'
                    ? 'border-[#7A2331] bg-[#7A2331]/8'
                    : 'border-[#E6DCCE] bg-white hover:border-[#2C1E18]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-[#2C1E18] mb-1">
                  <CreditCard className="w-4 h-4 text-[#7A2331]" />
                  <span>Online Payment (Razorpay)</span>
                </div>
                <p className="text-xs text-[#6B584C]">
                  UPI, Credit/Debit Cards, NetBanking · Instant cryptographic verification
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`p-5 text-left border transition-colors ${
                  paymentMethod === 'COD'
                    ? 'border-[#7A2331] bg-[#7A2331]/8'
                    : 'border-[#E6DCCE] bg-white hover:border-[#2C1E18]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-medium text-[#2C1E18] mb-1">
                  <Truck className="w-4 h-4 text-[#7A2331]" />
                  <span>Cash on Delivery (COD)</span>
                </div>
                <p className="text-xs text-[#6B584C]">
                  Pay in cash or UPI upon delivery · Available across serviceable Indian PIN codes
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="lg:col-span-5 bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-6">
          <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
            Order Summary ({cart.reduce((s, i) => s + i.quantity, 0)} items)
          </h2>

          <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.id} className="flex gap-3.5 text-xs">
                <div className="w-14 h-18 bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden">
                  <SmartImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-[#2C1E18] line-clamp-1">{item.title}</p>
                  <p className="text-[#6B584C]">
                    {item.color} · {item.sizeOrCut} · Qty {item.quantity}
                  </p>
                </div>
                <p className="font-semibold text-[#2C1E18] tabular-nums shrink-0">
                  {formatINR(item.unitPrice * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          <div className="border-t border-[#E6DCCE] pt-4">
            <label className="block text-xs font-medium text-[#2C1E18] mb-1.5">Promo Code</label>
            <input
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="WELCOME10 / ROYAL500 / FESTIVE15"
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs uppercase font-mono"
            />
          </div>

          <div className="space-y-2.5 text-sm border-t border-[#E6DCCE] pt-4 tabular-nums">
            <div className="flex justify-between text-[#6B584C]">
              <span>Subtotal</span>
              <span className="text-[#2C1E18]">{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#7A2331]">
                <span>Coupon ({activeCoupon?.code})</span>
                <span>-{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#6B584C]">
              <span>Insured Shipping</span>
              <span className="text-[#2C1E18]">
                {deliveryCharge === 0 ? 'Complimentary' : formatINR(deliveryCharge)}
              </span>
            </div>
            <div className="flex justify-between text-lg font-semibold text-[#2C1E18] border-t border-[#E6DCCE] pt-3">
              <span>Total Payable</span>
              <span>{formatINR(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Processing...'
              : paymentMethod === 'RAZORPAY'
              ? `Pay ${formatINR(totalAmount)} via Razorpay`
              : `Place COD Order (${formatINR(totalAmount)})`}
          </button>

          <p className="text-[11px] text-[#6B584C] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#B89352]" />
            <span>Encrypted checkout with server-verified Razorpay signatures</span>
          </p>
        </aside>
      </form>

      {/* Razorpay Payment Gateway Modal */}
      {razorpayModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1410]/60">
          <div className="bg-[#FAF7F2] border border-[#E6DCCE] max-w-md w-full p-7 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6DCCE] pb-4">
              <div>
                <p className="text-xs tracking-[0.2em] text-[#B89352]">Razorpay Secure Checkout</p>
                <h3 className="font-serif text-2xl text-[#2C1E18] mt-1">StylesIndia Couture</h3>
              </div>
              <span className="text-lg font-semibold text-[#2C1E18] tabular-nums">
                {formatINR(razorpayModal.amount / 100)}
              </span>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-medium text-[#2C1E18]">Select Payment Instrument</p>
              <div className="grid grid-cols-3 gap-2">
                {(['UPI', 'CARD', 'NETBANKING'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setRazorpayModal({ ...razorpayModal, channel: ch })}
                    className={`py-2.5 text-xs font-medium border ${
                      razorpayModal.channel === ch
                        ? 'bg-[#7A2331] text-white border-[#7A2331]'
                        : 'bg-white text-[#2C1E18] border-[#E6DCCE]'
                    }`}
                  >
                    {ch === 'NETBANKING' ? 'NetBanking' : ch}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#6B584C] bg-[#F3ECE1] p-3">
                Order Ref: <span className="font-mono text-[#2C1E18]">{razorpayModal.orderId}</span>
                <br />
                Verified server-side via HMAC-SHA256 before confirming your order.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setRazorpayModal(null)}
                className="px-4 py-2.5 border border-[#E6DCCE] bg-white text-xs text-[#6B584C]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirmRazorpayPayment()}
                className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] inline-flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? 'Verifying...' : 'Authorize Payment'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const OrderConfirmationPage: React.FC<NavProps & { order: Order | null }> = ({
  order,
  onNavigate,
}) => {
  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif text-3xl text-[#2C1E18]">Order Confirmation</h1>
        <p className="text-sm text-[#6B584C]">View all your placed orders inside My Orders.</p>
        <button
          type="button"
          onClick={() => onNavigate('/orders')}
          className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
        >
          Go to My Orders
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-8 sm:p-10 space-y-8">
        <div className="text-center border-b border-[#E6DCCE] pb-8">
          <CheckCircle2 className="w-11 h-11 text-[#7A2331] mx-auto mb-3" strokeWidth={1.4} />
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-1">Thank You for Your Order</p>
          <h1 className="font-serif text-4xl text-[#2C1E18] mb-2">
            Order #{order.orderNumber} {order.status}
          </h1>
          <p className="text-sm text-[#6B584C]">{order.trackingNote}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs font-medium text-[#6B584C] mb-1">Shipping Destination</p>
            <p className="font-medium text-[#2C1E18]">{order.shippingAddress.fullName}</p>
            <p className="text-[#6B584C]">{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && <p className="text-[#6B584C]">{order.shippingAddress.line2}</p>}
            <p className="text-[#6B584C]">
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}
            </p>
            <p className="text-[#6B584C]">{order.shippingAddress.phone}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#6B584C] mb-1">Payment Details</p>
            <p className="font-medium text-[#2C1E18]">
              {order.paymentMethod === 'RAZORPAY' ? 'Razorpay Online Payment' : 'Cash on Delivery (COD)'}
            </p>
            <p className="text-[#6B584C]">Payment Status: {order.paymentStatus}</p>
            {order.razorpayPaymentId && (
              <p className="text-xs font-mono text-[#6B584C] mt-1">Ref: {order.razorpayPaymentId}</p>
            )}
          </div>
        </div>

        <div className="border-t border-[#E6DCCE] pt-6 space-y-3">
          {order.items.map((item, idx) => (
            <div key={`${item.productId}-${idx}`} className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium text-[#2C1E18]">{item.title}</p>
                <p className="text-xs text-[#6B584C]">
                  {item.color} · {item.sizeOrCut} · Qty {item.quantity}
                </p>
              </div>
              <span className="font-medium tabular-nums">
                {formatINR(item.unitPrice * item.quantity)}
              </span>
            </div>
          ))}
          <div className="border-t border-[#E6DCCE] pt-4 flex justify-between text-base font-semibold tabular-nums">
            <span>Total</span>
            <span>{formatINR(order.totalAmount)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => onNavigate(`/track-order?order=${encodeURIComponent(order.orderNumber)}`)}
            className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
          >
            Track This Order
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-6 py-3 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
};
