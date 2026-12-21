import React, { useMemo, useState } from 'react';
import { Check, ExternalLink, Heart, LogOut, MapPin, Package, RotateCcw, Search, ShoppingBag, Trash2, Truck, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, OrderStatus, SupportTicket } from '../types/store';
import { formatINR } from '../utils/recommendations';
import { SmartImage } from '../components/SmartImage';

interface NavProps {
  onNavigate: (path: string) => void;
}

const FULFILLMENT_STEPS: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

function OrderTimeline({ order }: { order: Order }) {
  if (order.status === 'Cancelled') {
    return (
      <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-4 text-xs text-[#7A2331]">
        Status: <strong>Cancelled</strong> — {order.trackingNote || 'Order was cancelled.'}
      </div>
    );
  }
  const activeIdx = FULFILLMENT_STEPS.indexOf(order.status);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {FULFILLMENT_STEPS.map((stepName, idx) => {
          const completed = idx <= activeIdx;
          return (
            <div
              key={stepName}
              className={`p-3 border text-xs ${
                completed
                  ? 'border-[#7A2331] bg-[#7A2331]/8 text-[#2C1E18]'
                  : 'border-[#E6DCCE] bg-white text-[#6B584C]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-medium mb-0.5">
                {completed && <Check className="w-3.5 h-3.5 text-[#7A2331]" />}
                <span className="truncate">{stepName}</span>
              </div>
              <span className="text-[11px] opacity-75">Step {idx + 1}</span>
            </div>
          );
        })}
      </div>
      {order.trackingNote && <p className="text-xs text-[#6B584C]">{order.trackingNote}</p>}
      {(order.deliveryPartner || order.awbCode || order.courierName || order.trackingUrl) && (
        <div className="bg-white border border-[#E6DCCE] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-[#2C1E18]">
            <Truck className="w-4 h-4 text-[#7A2331] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-medium">
                Delivery Partner: {order.deliveryPartner || 'Shiprocket'}
                {order.courierName ? ` · ${order.courierName}` : ''}
              </p>
              {order.awbCode && (
                <p className="text-[#6B584C] font-mono">AWB: {order.awbCode}</p>
              )}
            </div>
          </div>
          {order.trackingUrl && (
            <a
              href={order.trackingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924]"
            >
              <span>Track Shipment</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
      {order.orderInstructions && (
        <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-3 text-xs text-[#2C1E18]">
          <strong className="font-medium">Your Order Instructions:</strong> {order.orderInstructions}
        </div>
      )}
    </div>
  );
}

const CUSTOMER_CANCEL_REASONS = [
  'Ordered by mistake',
  'Want to change size, color, or address',
  'Delivery timeline is too long',
  'Changed my mind',
  'Other reason',
];

function CancelOrderAction({
  order,
  onCancel,
}: {
  order: Order;
  onCancel: (orderId: string, reason?: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState(CUSTOMER_CANCEL_REASONS[0]);
  const [customNote, setCustomNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canCancel = order.status === 'Order Placed' || order.status === 'Confirmed';
  if (!canCancel) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const detail =
        selectedReason === 'Other reason'
          ? customNote.trim() || 'Cancelled by customer prior to dispatch.'
          : customNote.trim()
            ? `${selectedReason} — ${customNote.trim()}`
            : selectedReason;
      await onCancel(order.id, `Cancelled by customer: ${detail}`.slice(0, 300));
      setOpen(false);
      setCustomNote('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3.5 py-2 border border-[#7A2331]/40 bg-white text-xs font-medium text-[#7A2331] hover:bg-[#7A2331] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <XCircle className="w-3.5 h-3.5" />
        <span>Cancel Order</span>
      </button>
    );
  }

  return (
    <div className="w-full bg-[#FFF7F5] border border-[#7A2331]/35 p-4 space-y-3 text-xs">
      <p className="font-medium text-[#7A2331]">
        Cancel Order #{order.orderNumber}?
      </p>
      {order.paymentMethod === 'RAZORPAY' && order.paymentStatus === 'PAID' && (
        <p className="text-[#6B584C]">
          Paid online via Razorpay — our team will process your refund to the original payment
          method within 5–7 business days.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <select
          value={selectedReason}
          onChange={(e) => setSelectedReason(e.target.value)}
          className="bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
        >
          {CUSTOMER_CANCEL_REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <input
          type="text"
          maxLength={180}
          placeholder="Optional note (e.g. wrong color selected)"
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          className="bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleConfirm()}
          className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] disabled:opacity-60"
        >
          {submitting ? 'Cancelling...' : 'Confirm Cancel'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => setOpen(false)}
          className="px-4 py-2 border border-[#E6DCCE] bg-white text-xs text-[#6B584C] hover:text-[#2C1E18]"
        >
          Keep Order
        </button>
      </div>
    </div>
  );
}

const RETURN_CATEGORY = 'Returns, Exchanges & Refunds';

const RETURN_REASONS = [
  'Want a different size or color',
  'Want to exchange for another product',
  'Received wrong or damaged item',
  'Fabric or quality not as expected',
  'Changed my mind',
  'Other reason',
];

function ReturnOrRefundAction({
  order,
  existingTicket,
  customerFallback,
  onSubmitTicket,
}: {
  order: Order;
  existingTicket?: SupportTicket;
  customerFallback: { name: string; email: string; phone?: string };
  onSubmitTicket: ReturnType<typeof useStore>['submitSupportTicket'];
}) {
  const [open, setOpen] = useState(false);
  const [requestType, setRequestType] = useState<'Exchange' | 'Return & Refund'>('Exchange');
  const [selectedIndices, setSelectedIndices] = useState<number[]>(() =>
    order.items.map((_, idx) => idx)
  );
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [replacementNote, setReplacementNote] = useState('');
  const [refundMethod, setRefundMethod] = useState(
    order.paymentMethod === 'COD'
      ? 'UPI / Bank Transfer'
      : 'Original payment method (Razorpay / Bank)'
  );
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (existingTicket) {
    return (
      <div className="w-full bg-[#FAF7F2] border border-[#D9B87A] p-4 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[#7A2331] inline-flex items-center gap-1.5">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {existingTicket.subject.includes('Exchange')
                ? 'Exchange Request'
                : 'Return / Refund Request'}{' '}
              ({existingTicket.ticketNumber})
            </span>
          </span>
          <span className="px-2 py-0.5 border border-[#B89352]/40 bg-white text-[#2C1E18] font-medium">
            {existingTicket.status}
          </span>
        </div>
        <p className="text-[#4A3B32] whitespace-pre-line leading-relaxed">
          {existingTicket.message}
        </p>
        {existingTicket.adminReply && (
          <div className="mt-2 pt-2 border-t border-[#E6DCCE] text-[#2C1E18]">
            <strong className="text-[#7A2331]">StylesIndia Care Reply:</strong>{' '}
            {existingTicket.adminReply}
          </div>
        )}
      </div>
    );
  }

  const canRequest =
    order.status === 'Processing' ||
    order.status === 'Shipped' ||
    order.status === 'Out for Delivery' ||
    order.status === 'Delivered';

  if (!canRequest) return null;

  const toggleItem = (idx: number) => {
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleSubmit = async () => {
    if (selectedIndices.length === 0) {
      setErrorMsg('Please select at least one item to exchange or return.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const chosenItems = selectedIndices
        .map((idx) => order.items[idx])
        .filter(Boolean)
        .map((item) => `- ${item.title} (${item.color}, ${item.sizeOrCut}, Qty ${item.quantity})`)
        .join('\n');

      const lines = [
        `Request Type: ${requestType === 'Exchange' ? 'Exchange / Change Product' : 'Return & Refund'}`,
        `Order Number: #${order.orderNumber}`,
        `Reason: ${reason}`,
        requestType === 'Exchange'
          ? `Preferred Replacement: ${replacementNote.trim() || 'To be confirmed with support team'}`
          : `Preferred Refund Method: ${refundMethod}`,
        `Selected Item(s):\n${chosenItems}`,
        details.trim() ? `Customer Notes: ${details.trim()}` : '',
      ].filter(Boolean);

      await onSubmitTicket({
        customerName: (order.shippingAddress.fullName || order.customerName || customerFallback.name || 'Customer').slice(0, 120),
        email: (order.customerEmail || customerFallback.email || '').slice(0, 160),
        phone: (order.shippingAddress.phone || order.customerPhone || customerFallback.phone || '').slice(0, 32),
        category: RETURN_CATEGORY,
        orderId: order.orderNumber.slice(0, 64),
        subject: `${requestType} Request — Order #${order.orderNumber}`.slice(0, 160),
        message: lines.join('\n').slice(0, 3000),
      });

      setOpen(false);
      setDetails('');
      setReplacementNote('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-3.5 py-2 border border-[#B89352] bg-white text-xs font-medium text-[#2C1E18] hover:border-[#7A2331] hover:text-[#7A2331] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <RotateCcw className="w-3.5 h-3.5 text-[#7A2331]" />
        <span>Return / Exchange / Refund</span>
      </button>
    );
  }

  return (
    <div className="w-full bg-[#FAF7F2] border border-[#D9B87A] p-4 sm:p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium text-[#2C1E18] text-sm">
            Return, Exchange or Refund — Order #{order.orderNumber}
          </p>
          <p className="text-[#6B584C] mt-0.5">
            Unused, unwashed, and unstitched items with original tags intact are eligible within 7 days of delivery.
          </p>
        </div>
      </div>

      {/* Request Type Toggle */}
      <div className="flex flex-wrap gap-2">
        {(['Exchange', 'Return & Refund'] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setRequestType(type)}
            className={`px-3.5 py-2 border text-xs font-medium transition-colors ${
              requestType === type
                ? 'bg-[#7A2331] text-white border-[#7A2331]'
                : 'bg-white text-[#2C1E18] border-[#E6DCCE] hover:border-[#7A2331]'
            }`}
          >
            {type === 'Exchange' ? 'Exchange / Change Product' : 'Return & Refund'}
          </button>
        ))}
      </div>

      {/* Item Selection */}
      <div className="space-y-2">
        <p className="font-medium text-[#2C1E18]">Select item(s):</p>
        <div className="space-y-1.5">
          {order.items.map((item, idx) => (
            <label
              key={`${item.productId}-${idx}`}
              className="flex items-center gap-2.5 bg-white border border-[#E6DCCE] px-3 py-2 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedIndices.includes(idx)}
                onChange={() => toggleItem(idx)}
                className="accent-[#7A2331]"
              />
              <span className="text-[#2C1E18]">
                {item.title} <span className="text-[#6B584C]">({item.color} · {item.sizeOrCut} · Qty {item.quantity})</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-medium text-[#2C1E18] mb-1">Reason</label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
          >
            {RETURN_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {requestType === 'Exchange' ? (
          <div>
            <label className="block font-medium text-[#2C1E18] mb-1">
              Preferred Replacement (Size, Color or Product)
            </label>
            <input
              type="text"
              maxLength={200}
              placeholder="e.g. Same suit in Maroon, or Size 8–9 Years"
              value={replacementNote}
              onChange={(e) => setReplacementNote(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
            />
          </div>
        ) : (
          <div>
            <label className="block font-medium text-[#2C1E18] mb-1">Preferred Refund Method</label>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
            >
              {order.paymentMethod === 'COD' ? (
                <>
                  <option value="UPI / Bank Transfer">UPI / Bank Transfer</option>
                  <option value="Store Credit / Exchange Coupon">Store Credit / Exchange Coupon</option>
                </>
              ) : (
                <>
                  <option value="Original payment method (Razorpay / Bank)">
                    Original payment method (Razorpay / Bank)
                  </option>
                  <option value="Store Credit / Exchange Coupon">Store Credit / Exchange Coupon</option>
                </>
              )}
            </select>
          </div>
        )}
      </div>

      <div>
        <label className="block font-medium text-[#2C1E18] mb-1">Additional Details (Optional)</label>
        <textarea
          rows={2}
          maxLength={400}
          placeholder="Share any details to help our team process your exchange or refund quickly..."
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
        />
      </div>

      {errorMsg && <p className="text-[#7A2331] font-medium">{errorMsg}</p>}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] disabled:opacity-60"
        >
          {submitting
            ? 'Submitting...'
            : requestType === 'Exchange'
              ? 'Submit Exchange Request'
              : 'Submit Return & Refund Request'}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => setOpen(false)}
          className="px-4 py-2 border border-[#E6DCCE] bg-white text-xs text-[#6B584C] hover:text-[#2C1E18]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export const AccountPage: React.FC<NavProps> = ({ onNavigate }) => {
  const {
    user,
    isAdmin,
    styleProfile,
    orders,
    addresses,
    wishlist,
    supportTickets,
    signInWithGoogle,
    signOut,
    saveAddress,
    deleteAddress,
    cancelOrder,
    submitSupportTicket,
    deleteMyAccountData,
  } = useStore();

  const [tab, setTab] = useState<'profile' | 'orders' | 'addresses' | 'tickets' | 'privacy'>('profile');
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    isDefault: true,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 space-y-5">
          <p className="text-xs tracking-[0.2em] text-[#B89352]">StylesIndia Patron Access</p>
          <h1 className="font-serif text-4xl text-[#2C1E18]">My Account</h1>
          <p className="text-sm text-[#6B584C] leading-relaxed">
            Sign in securely with Google to view your orders, track deliveries, manage saved
            addresses, access your personalized Style Profile, and sync your wishlist.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full py-3.5 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors"
          >
            Continue with Google Sign-In
          </button>
        </div>
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAddress(addrForm);
    setAddrForm({
      label: 'Home',
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postalCode: '',
      isDefault: false,
    });
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DCCE] pb-6 mb-8">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-1">
            {isAdmin ? 'Patron & Administrator' : 'Customer Dashboard'}
          </p>
          <h1 className="font-serif text-4xl text-[#2C1E18]">
            Namaste, {user.displayName || 'Patron'}
          </h1>
          <p className="text-xs text-[#6B584C] mt-1">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="px-4 py-2 bg-[#2C1E18] text-white text-xs font-medium hover:bg-[#7A2331] transition-colors"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#7A2331]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-8">
        {[
          { key: 'profile' as const, label: 'My Profile' },
          { key: 'orders' as const, label: `My Orders (${orders.length})` },
          { key: 'addresses' as const, label: `Saved Addresses (${addresses.length})` },
          { key: 'tickets' as const, label: `Support Tickets (${supportTickets.length})` },
          { key: 'privacy' as const, label: 'Data & Privacy' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
              tab === item.key
                ? 'bg-[#7A2331] text-white border-[#7A2331]'
                : 'bg-white text-[#6B584C] border-[#E6DCCE] hover:text-[#2C1E18]'
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onNavigate('/style-profile')}
          className="px-4 py-2 text-xs font-medium border border-[#B89352] text-[#2C1E18] bg-[#F3ECE1]/60 hover:bg-[#F3ECE1]"
        >
          My Style Profile
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/wishlist')}
          className="px-4 py-2 text-xs font-medium border border-[#E6DCCE] bg-white text-[#6B584C] hover:text-[#2C1E18]"
        >
          Wishlist ({wishlist.length})
        </button>
      </div>

      {tab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-2">
            <p className="text-xs text-[#6B584C]">Account Identity</p>
            <p className="font-serif text-2xl text-[#2C1E18]">{user.displayName}</p>
            <p className="text-xs text-[#6B584C]">{user.email}</p>
            <p className="text-xs text-[#B89352] pt-2">Verified Google Authentication</p>
          </div>
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-2">
            <p className="text-xs text-[#6B584C]">Style Profile Status</p>
            <p className="font-serif text-2xl text-[#2C1E18]">
              {styleProfile?.quizCompleted ? 'Personalized Active' : 'Not Yet Completed'}
            </p>
            <p className="text-xs text-[#6B584C]">
              {styleProfile?.preferredCategory || 'Take the 2-minute quiz for tailored ethnic recommendations.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/style-profile')}
              className="mt-2 text-xs font-medium text-[#7A2331] hover:underline"
            >
              {styleProfile?.quizCompleted ? 'Edit Style Preferences' : 'Start Style Quiz'}
            </button>
          </div>
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-2">
            <p className="text-xs text-[#6B584C]">Orders &amp; Tracking</p>
            <p className="font-serif text-2xl text-[#2C1E18] tabular-nums">{orders.length} Orders</p>
            <p className="text-xs text-[#6B584C]">
              Track active dispatches or view full receipts anytime.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/track-order')}
              className="mt-2 text-xs font-medium text-[#7A2331] hover:underline"
            >
              Track an Order
            </button>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 text-center space-y-3">
              <p className="font-serif text-2xl text-[#2C1E18]">No orders placed yet</p>
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
              >
                Explore Collections
              </button>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DCCE] pb-3">
                  <div>
                    <p className="font-mono text-xs text-[#7A2331] font-medium">#{ord.orderNumber}</p>
                    <p className="text-xs text-[#6B584C]">
                      {ord.paymentMethod} · Payment {ord.paymentStatus} · {ord.items.length} item(s)
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-base font-semibold text-[#2C1E18]">{formatINR(ord.totalAmount)}</p>
                    <p className="text-xs font-medium text-[#7A2331]">{ord.status}</p>
                  </div>
                </div>
                <OrderTimeline order={ord} />
                {(() => {
                  const returnTicket = supportTickets.find(
                    (t) => t.orderId === ord.orderNumber && t.category === RETURN_CATEGORY
                  );
                  const canCancel = ord.status === 'Order Placed' || ord.status === 'Confirmed';
                  const canReturn =
                    Boolean(returnTicket) ||
                    ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'].includes(ord.status);
                  if (!canCancel && !canReturn) return null;
                  return (
                    <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                      <CancelOrderAction order={ord} onCancel={cancelOrder} />
                      <ReturnOrRefundAction
                        order={ord}
                        existingTicket={returnTicket}
                        customerFallback={{
                          name: styleProfile?.fullName || user.displayName || 'Customer',
                          email: styleProfile?.email || user.email || '',
                          phone: styleProfile?.phone || '',
                        }}
                        onSubmitTicket={submitSupportTicket}
                      />
                    </div>
                  );
                })()}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-serif text-2xl text-[#2C1E18]">Saved Shipping Addresses</h2>
            {addresses.length === 0 ? (
              <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
                You have no saved addresses yet. Add one on the right for faster checkout.
              </p>
            ) : (
              addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 flex items-start justify-between gap-4"
                >
                  <div className="text-sm space-y-1">
                    <p className="font-medium text-[#2C1E18] flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#B89352]" />
                      <span>{addr.label}</span>
                      {addr.isDefault && <span className="text-xs text-[#7A2331]">· Default</span>}
                    </p>
                    <p className="text-[#2C1E18]">{addr.fullName}</p>
                    <p className="text-xs text-[#6B584C]">
                      {addr.line1}
                      {addr.line2 ? `, ${addr.line2}` : ''}, {addr.city}, {addr.state}{' '}
                      {addr.postalCode}
                    </p>
                    <p className="text-xs text-[#6B584C]">{addr.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteAddress(addr.id)}
                    aria-label="Delete address"
                    className="text-[#6B584C] hover:text-[#7A2331]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSaveAddress}
            className="lg:col-span-6 bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4"
          >
            <h3 className="font-serif text-2xl text-[#2C1E18]">Add New Address</h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Label (Home, Office)"
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Recipient Full Name"
                value={addrForm.fullName}
                onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Phone Number"
                value={addrForm.phone}
                onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="PIN Code"
                value={addrForm.postalCode}
                onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Address Line 1"
              value={addrForm.line1}
              onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Address Line 2 (Optional)"
              value={addrForm.line2}
              onChange={(e) => setAddrForm({ ...addrForm, line2: e.target.value })}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="City"
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="State"
                value={addrForm.state}
                onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                className="bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
            >
              Save Shipping Address
            </button>
          </form>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl text-[#2C1E18]">My Support Tickets</h2>
            <button
              type="button"
              onClick={() => onNavigate('/support')}
              className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium"
            >
              Raise New Query
            </button>
          </div>
          {supportTickets.length === 0 ? (
            <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
              You have not raised any support queries yet.
            </p>
          ) : (
            supportTickets.map((t) => (
              <div key={t.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#7A2331] font-medium">{t.ticketNumber}</span>
                  <span className="font-medium text-[#2C1E18]">{t.status}</span>
                </div>
                <h3 className="font-serif text-xl text-[#2C1E18]">{t.subject}</h3>
                <p className="text-sm text-[#6B584C] whitespace-pre-line">{t.message}</p>
                {t.adminReply && (
                  <div className="mt-3 p-4 bg-[#FAF7F2] border border-[#E6DCCE] text-xs text-[#2C1E18]">
                    <p className="font-medium text-[#7A2331] mb-1">StylesIndia Care Response:</p>
                    <p>{t.adminReply}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'privacy' && (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-8 max-w-2xl space-y-4">
          <h2 className="font-serif text-2xl text-[#2C1E18]">Data Protection &amp; Account Deletion</h2>
          <p className="text-sm text-[#6B584C] leading-relaxed">
            Your contact details, saved shipping addresses, and optional style measurements are
            stored exclusively in private, owner-restricted database records. You may erase your
            profile, measurements, wishlist, cart, and saved addresses permanently at any time.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-5 py-2.5 border border-[#7A2331] text-[#7A2331] text-xs font-medium hover:bg-[#7A2331] hover:text-white transition-colors"
            >
              Delete My Personal Data &amp; Sign Out
            </button>
          ) : (
            <div className="p-4 bg-white border border-[#7A2331] space-y-3">
              <p className="text-xs text-[#2C1E18] font-medium">
                Confirm permanent erasure of your Style Profile, measurements, cart, wishlist, and
                saved addresses?
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void deleteMyAccountData()}
                  className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium"
                >
                  Confirm Permanent Deletion
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2 border border-[#E6DCCE] text-xs text-[#6B584C]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const OrdersPage: React.FC<NavProps> = ({ onNavigate }) => {
  const { user, styleProfile, orders, supportTickets, signInWithGoogle, cancelOrder, submitSupportTicket } = useStore();

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DCCE] pb-6 mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-1">Order History</p>
          <h1 className="font-serif text-4xl text-[#2C1E18]">My Orders</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/track-order')}
          className="px-5 py-2.5 border border-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
        >
          Track Order Status
        </button>
      </div>

      {!user ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-12 text-center space-y-4">
          <Package className="w-10 h-10 text-[#B89352] mx-auto" strokeWidth={1.3} />
          <h2 className="font-serif text-2xl text-[#2C1E18]">Sign in to view your order history</h2>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
          >
            Sign In with Google
          </button>
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-12 text-center space-y-4">
          <h2 className="font-serif text-2xl text-[#2C1E18]">No orders yet</h2>
          <p className="text-sm text-[#6B584C]">Your future StylesIndia purchases will appear here.</p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
          >
            Shop Collections
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((ord) => (
            <article key={ord.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DCCE] pb-4">
                <div>
                  <p className="font-mono text-sm font-medium text-[#7A2331]">Order #{ord.orderNumber}</p>
                  <p className="text-xs text-[#6B584C] mt-0.5">
                    {ord.paymentMethod} · Payment {ord.paymentStatus} · Ship to {ord.shippingAddress.city}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right tabular-nums">
                    <p className="text-lg font-semibold text-[#2C1E18]">{formatINR(ord.totalAmount)}</p>
                    <p className="text-xs font-medium text-[#7A2331]">{ord.status}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {ord.items.map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="flex gap-3 bg-white border border-[#E6DCCE]/80 p-3">
                    <div className="w-14 h-18 bg-[#F3ECE1] shrink-0 overflow-hidden">
                      <SmartImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 text-xs">
                      <p className="font-medium text-[#2C1E18] line-clamp-2">{item.title}</p>
                      <p className="text-[#6B584C] mt-0.5">{item.color} · Qty {item.quantity}</p>
                      <p className="font-semibold text-[#2C1E18] mt-1 tabular-nums">
                        {formatINR(item.unitPrice * item.quantity)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <OrderTimeline order={ord} />
              {(() => {
                const returnTicket = supportTickets.find(
                  (t) => t.orderId === ord.orderNumber && t.category === RETURN_CATEGORY
                );
                const canCancel = ord.status === 'Order Placed' || ord.status === 'Confirmed';
                const canReturn =
                  Boolean(returnTicket) ||
                  ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'].includes(ord.status);
                if (!canCancel && !canReturn) return null;
                return (
                  <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                    <CancelOrderAction order={ord} onCancel={cancelOrder} />
                    <ReturnOrRefundAction
                      order={ord}
                      existingTicket={returnTicket}
                      customerFallback={{
                        name: styleProfile?.fullName || user.displayName || 'Customer',
                        email: styleProfile?.email || user.email || '',
                        phone: styleProfile?.phone || '',
                      }}
                      onSubmitTicket={submitSupportTicket}
                    />
                  </div>
                );
              })()}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export const TrackOrderPage: React.FC<NavProps & { initialOrderNum?: string }> = ({
  initialOrderNum = '',
}) => {
  const { user, styleProfile, orders, supportTickets, signInWithGoogle, cancelOrder, submitSupportTicket } = useStore();
  const [queryNum, setQueryNum] = useState(initialOrderNum);

  const matchedOrder = useMemo(() => {
    const clean = queryNum.trim().toLowerCase();
    if (!clean) return orders[0] || null;
    return orders.find((o) => o.orderNumber.toLowerCase().includes(clean)) || null;
  }, [orders, queryNum]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="border-b border-[#E6DCCE] pb-6">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Live Shipment Status</p>
        <h1 className="font-serif text-4xl text-[#2C1E18] mb-2">Track Your Order</h1>
        <p className="text-sm text-[#6B584C]">
          Enter your StylesIndia order number (e.g., SI-2026-123456) to view real-time atelier and
          courier milestones.
        </p>
      </div>

      {!user ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 text-center space-y-4">
          <p className="text-sm text-[#6B584C]">
            For your privacy, sign in with the Google account used at checkout to track your order.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
          >
            Sign In to Track Orders
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B584C] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryNum}
              onChange={(e) => setQueryNum(e.target.value)}
              placeholder="Search by Order Number (e.g., SI-2026-...)"
              className="w-full bg-white border border-[#E6DCCE] pl-11 pr-4 py-3 text-sm font-mono"
            />
          </div>

          {matchedOrder ? (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DCCE] pb-4">
                <div>
                  <p className="font-mono text-sm font-medium text-[#7A2331]">
                    Order #{matchedOrder.orderNumber}
                  </p>
                  <p className="text-xs text-[#6B584C] mt-1">
                    Destination: {matchedOrder.shippingAddress.city}, {matchedOrder.shippingAddress.state}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-base font-semibold text-[#2C1E18]">
                    {formatINR(matchedOrder.totalAmount)}
                  </p>
                  <p className="text-xs font-medium text-[#7A2331]">{matchedOrder.status}</p>
                </div>
              </div>
              <OrderTimeline order={matchedOrder} />
              {(() => {
                const returnTicket = supportTickets.find(
                  (t) => t.orderId === matchedOrder.orderNumber && t.category === RETURN_CATEGORY
                );
                const canCancel = matchedOrder.status === 'Order Placed' || matchedOrder.status === 'Confirmed';
                const canReturn =
                  Boolean(returnTicket) ||
                  ['Processing', 'Shipped', 'Out for Delivery', 'Delivered'].includes(matchedOrder.status);
                if (!canCancel && !canReturn) return null;
                return (
                  <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                    <CancelOrderAction order={matchedOrder} onCancel={cancelOrder} />
                    <ReturnOrRefundAction
                      order={matchedOrder}
                      existingTicket={returnTicket}
                      customerFallback={{
                        name: styleProfile?.fullName || user.displayName || 'Customer',
                        email: styleProfile?.email || user.email || '',
                        phone: styleProfile?.phone || '',
                      }}
                      onSubmitTicket={submitSupportTicket}
                    />
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-8 text-sm text-[#6B584C]">
              No matching order found under your account for “{queryNum}”.
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const WishlistPage: React.FC<NavProps> = ({ onNavigate }) => {
  const { wishlist, products, addToCart, toggleWishlist } = useStore();

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DCCE] pb-6 mb-10">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Saved Ensembles</p>
        <h1 className="font-serif text-4xl text-[#2C1E18]">My Wishlist</h1>
      </div>

      {wishlist.length === 0 ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-14 text-center space-y-4">
          <Heart className="w-10 h-10 text-[#B89352] mx-auto" strokeWidth={1.3} />
          <h2 className="font-serif text-2xl text-[#2C1E18]">Your wishlist is currently empty</h2>
          <p className="text-sm text-[#6B584C]">
            Save your favorite unstitched suits and Kids’ Jodhpuri sets here to compare later.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium"
          >
            Browse Collections
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {wishlist.map((item) => {
            const fullProduct = products.find((p) => p.id === item.productId);
            return (
              <div key={item.productId} className="bg-[#FBF9F5] border border-[#E6DCCE] flex flex-col">
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${fullProduct?.slug || item.productId}`)}
                  className="aspect-[3/4] bg-[#F3ECE1] overflow-hidden block w-full"
                >
                  <SmartImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                </button>
                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <h3 className="font-serif text-lg text-[#2C1E18] line-clamp-2">{item.title}</h3>
                    <p className="text-sm font-semibold text-[#2C1E18] mt-1 tabular-nums">
                      {formatINR(item.sellingPrice)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {fullProduct && (
                      <button
                        type="button"
                        onClick={() =>
                          void addToCart(
                            fullProduct,
                            fullProduct.colors[0] || 'Ivory',
                            fullProduct.categorySlug === 'kids-jodhpuri-suits'
                              ? '6–7 Years'
                              : 'Unstitched 3-Piece Set',
                            1
                          )
                        }
                        className="flex-1 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#5F1924]"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Move to Bag</span>
                      </button>
                    )}
                    {fullProduct && (
                      <button
                        type="button"
                        onClick={() => void toggleWishlist(fullProduct)}
                        aria-label="Remove from wishlist"
                        className="w-10 h-10 border border-[#E6DCCE] bg-white flex items-center justify-center text-[#6B584C] hover:text-[#7A2331]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
