import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Phone,
  Mail,
  Truck,
  Package,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Order, OrderStatus, SupportTicket } from '../types/store';
import { formatINR } from '../utils/recommendations';
import { SmartImage } from './SmartImage';
import { apiUrl } from '../lib/api';
import { auth } from '../lib/firebase';

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

const ADMIN_CANCEL_REASONS = [
  'Customer requested cancellation',
  'Item currently out of stock',
  'Unable to verify phone or shipping address',
  'Duplicate order',
  'Other reason',
];

interface ShiprocketTrackingResult {
  awbCode: string;
  currentStatus: string;
  courierName: string;
  etd: string;
  trackingUrl: string;
  activities: { date: string; activity: string; location: string }[];
}

interface AdminOrdersTabProps {
  orders: Order[];
  onUpdateStatus: (orderId: string, status: OrderStatus, trackingNote?: string) => Promise<void>;
  onUpdateShipment: (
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
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  supportTickets?: SupportTicket[];
  onOpenTickets?: () => void;
}

function formatOrderTimestamp(ts: unknown): string {
  if (!ts) return '';
  try {
    if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
      return (ts as { toDate: () => Date }).toDate().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    const d = new Date(ts as string | number);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  } catch {
    // ignore invalid timestamp
  }
  return '';
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  orders,
  onUpdateStatus,
  onUpdateShipment,
  notify,
  supportTickets = [],
  onOpenTickets,
}) => {
  const [shiprocketStatus, setShiprocketStatus] = useState<{
    checked: boolean;
    configured: boolean;
    pickupLocation: string;
  }>({ checked: false, configured: false, pickupLocation: 'Primary' });

  const [orderNotes, setOrderNotes] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [trackingLoadingId, setTrackingLoadingId] = useState<string | null>(null);
  const [trackingData, setTrackingData] = useState<Record<string, ShiprocketTrackingResult>>({});
  const [cancelOpenId, setCancelOpenId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState<string>(ADMIN_CANCEL_REASONS[0]);
  const [cancelNote, setCancelNote] = useState<string>('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [parcelDrafts, setParcelDrafts] = useState<
    Record<string, { weightKg: number; lengthCm: number; breadthCm: number; heightCm: number }>
  >({});

  const [shipmentDrafts, setShipmentDrafts] = useState<
    Record<
      string,
      {
        deliveryPartner: string;
        shiprocketOrderId: string;
        shiprocketShipmentId: string;
        awbCode: string;
        courierName: string;
        trackingUrl: string;
      }
    >
  >({});

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        const token = await user.getIdToken();
        const resp = await fetch(apiUrl('/api/shipping/shiprocket/status'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!resp.ok) return;
        const data = (await resp.json()) as { configured?: boolean; pickupLocation?: string };
        if (active) {
          setShiprocketStatus({
            checked: true,
            configured: Boolean(data.configured),
            pickupLocation: data.pickupLocation || 'Primary',
          });
        }
      } catch {
        if (active) {
          setShiprocketStatus({ checked: true, configured: false, pickupLocation: 'Primary' });
        }
      }
    };
    void checkStatus();
    return () => {
      active = false;
    };
  }, []);

  const getParcel = (orderId: string) =>
    parcelDrafts[orderId] || { weightKg: 0.8, lengthCm: 35, breadthCm: 28, heightCm: 6 };

  const getShipmentDraft = (ord: Order) =>
    shipmentDrafts[ord.id] || {
      deliveryPartner: ord.deliveryPartner || 'Shiprocket',
      shiprocketOrderId: ord.shiprocketOrderId || '',
      shiprocketShipmentId: ord.shiprocketShipmentId || '',
      awbCode: ord.awbCode || '',
      courierName: ord.courierName || '',
      trackingUrl: ord.trackingUrl || '',
    };

  const handleCopyAddress = async (ord: Order) => {
    const a = ord.shippingAddress;
    const text = [
      a.fullName || ord.customerName,
      `Phone: ${a.phone || ord.customerPhone}`,
      `Email: ${ord.customerEmail}`,
      a.line1,
      a.line2 || '',
      `${a.city}, ${a.state} - ${a.postalCode}`,
      ord.orderInstructions ? `Instructions: ${ord.orderInstructions}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(ord.id);
      notify('Shipping address copied.', 'success');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('Unable to copy automatically. Select and copy manually.', 'info');
    }
  };

  const handleBookShiprocket = async (ord: Order) => {
    const user = auth.currentUser;
    if (!user) return;
    setBookingId(ord.id);
    try {
      const token = await user.getIdToken();
      const parcel = getParcel(ord.id);
      const resp = await fetch(apiUrl('/api/shipping/shiprocket/create-shipment'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderNumber: ord.orderNumber,
          customerName: ord.customerName,
          customerEmail: ord.customerEmail,
          customerPhone: ord.customerPhone,
          shippingAddress: ord.shippingAddress,
          items: ord.items,
          subtotal: ord.subtotal,
          totalAmount: ord.totalAmount,
          paymentMethod: ord.paymentMethod,
          orderInstructions: ord.orderInstructions || '',
          ...parcel,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        shiprocketOrderId?: string;
        shipmentId?: string;
        awbCode?: string;
        courierName?: string;
        trackingUrl?: string;
        error?: string;
      };
      if (!resp.ok || !data.shiprocketOrderId) {
        notify(data.error || 'Could not create Shiprocket shipment.', 'error');
        return;
      }

      const nextDraft = {
        deliveryPartner: 'Shiprocket',
        shiprocketOrderId: data.shiprocketOrderId,
        shiprocketShipmentId: data.shipmentId || '',
        awbCode: data.awbCode || '',
        courierName: data.courierName || '',
        trackingUrl: data.trackingUrl || '',
      };
      setShipmentDrafts((prev) => ({ ...prev, [ord.id]: nextDraft }));

      await onUpdateShipment(ord.id, {
        ...nextDraft,
        status: data.awbCode ? 'Shipped' : 'Processing',
        trackingNote: data.awbCode
          ? `Dispatched via Shiprocket${data.courierName ? ` (${data.courierName})` : ''}. AWB: ${data.awbCode}`
          : `Shipment created on Shiprocket (Order ID: ${data.shiprocketOrderId}). Awaiting courier pickup assignment.`,
      });
    } catch {
      notify('Unable to reach Shiprocket service. Please try again.', 'error');
    } finally {
      setBookingId(null);
    }
  };

  const handleTrackShiprocket = async (ord: Order) => {
    const draft = getShipmentDraft(ord);
    const awb = draft.awbCode.trim();
    if (!awb) {
      notify('Enter or generate an AWB number before tracking.', 'info');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;
    setTrackingLoadingId(ord.id);
    try {
      const token = await user.getIdToken();
      const resp = await fetch(apiUrl('/api/shipping/shiprocket/track'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ awbCode: awb }),
      });
      const data = (await resp.json().catch(() => ({}))) as ShiprocketTrackingResult & { error?: string };
      if (!resp.ok) {
        notify(data.error || 'Unable to fetch Shiprocket tracking.', 'error');
        return;
      }
      setTrackingData((prev) => ({ ...prev, [ord.id]: data }));
    } catch {
      notify('Unable to retrieve tracking details right now.', 'error');
    } finally {
      setTrackingLoadingId(null);
    }
  };

  const handleAdminCancelOrder = async (ord: Order) => {
    setCancellingId(ord.id);
    try {
      const detail =
        cancelReason === 'Other reason'
          ? cancelNote.trim() || 'Cancelled by administrator.'
          : cancelNote.trim()
            ? `${cancelReason} — ${cancelNote.trim()}`
            : cancelReason;
      await onUpdateStatus(ord.id, 'Cancelled', `Cancelled by admin: ${detail}`.slice(0, 300));
      setCancelOpenId(null);
      setCancelNote('');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#2C1E18]">Order Management</h2>
          <p className="text-xs text-[#6B584C]">
            Full customer shipping address, order instructions, item breakdown, and Shiprocket dispatch.
          </p>
        </div>
        <div
          className={`px-3 py-1.5 border text-xs font-medium inline-flex items-center gap-2 ${
            shiprocketStatus.configured
              ? 'border-[#2E5A44]/30 bg-[#2E5A44]/8 text-[#2E5A44]'
              : 'border-[#B89352]/40 bg-[#FAF7F2] text-[#6B584C]'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>
            {!shiprocketStatus.checked
              ? 'Checking Shiprocket...'
              : shiprocketStatus.configured
                ? `Shiprocket API Connected (${shiprocketStatus.pickupLocation})`
                : 'Shiprocket Manual Mode (Add API Keys on Server)'}
          </span>
        </div>
      </div>

      {!shiprocketStatus.configured && shiprocketStatus.checked && (
        <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-4 text-xs text-[#6B584C] leading-relaxed">
          To enable one-click automated Shiprocket shipment booking and live courier tracking, add{' '}
          <strong className="text-[#2C1E18]">SHIPROCKET_EMAIL</strong>,{' '}
          <strong className="text-[#2C1E18]">SHIPROCKET_PASSWORD</strong>, and{' '}
          <strong className="text-[#2C1E18]">SHIPROCKET_PICKUP_LOCATION</strong> to your Hostinger
          environment variables and restart. You can still save Shiprocket Order ID, Courier, AWB, and
          tracking links manually below.
        </div>
      )}

      {orders.length === 0 ? (
        <p className="text-sm text-[#6B584C] bg-[#FBF9F5] border border-[#E6DCCE] p-6">
          No orders have been placed yet.
        </p>
      ) : (
        orders.map((ord) => {
          const addr = ord.shippingAddress;
          const parcel = getParcel(ord.id);
          const ship = getShipmentDraft(ord);
          const liveTrack = trackingData[ord.id];
          const placedAt = formatOrderTimestamp(ord.createdAt);

          return (
            <article key={ord.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 sm:p-6 space-y-5">
              {/* Order Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DCCE] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-[#7A2331]">
                      #{ord.orderNumber}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 border border-[#7A2331]/30 bg-[#7A2331]/8 text-[#7A2331] font-medium">
                      {ord.status}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 border border-[#E6DCCE] bg-white text-[#2C1E18]">
                      {ord.paymentMethod} · {ord.paymentStatus}
                    </span>
                  </div>
                  {placedAt && <p className="text-xs text-[#6B584C]">Placed: {placedAt}</p>}
                  {(ord.razorpayOrderId || ord.razorpayPaymentId) && (
                    <p className="text-[11px] font-mono text-[#6B584C]">
                      {ord.razorpayOrderId ? `RZP Order: ${ord.razorpayOrderId}` : ''}
                      {ord.razorpayOrderId && ord.razorpayPaymentId ? ' · ' : ''}
                      {ord.razorpayPaymentId ? `Payment: ${ord.razorpayPaymentId}` : ''}
                    </p>
                  )}
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-xs text-[#6B584C]">Order Total</p>
                  <p className="text-xl font-semibold text-[#2C1E18]">{formatINR(ord.totalAmount)}</p>
                </div>
              </div>

              {(() => {
                const returnReq = supportTickets.find(
                  (t) =>
                    t.orderId === ord.orderNumber &&
                    t.category === 'Returns, Exchanges & Refunds'
                );
                if (!returnReq) return null;
                return (
                  <div className="bg-[#FFF9ED] border border-[#D9B87A] p-4 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[#7A2331] inline-flex items-center gap-1.5">
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>
                          Customer {returnReq.subject} ({returnReq.ticketNumber})
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 border border-[#B89352]/40 bg-white text-[#2C1E18] font-medium">
                          {returnReq.status}
                        </span>
                        {onOpenTickets && (
                          <button
                            type="button"
                            onClick={onOpenTickets}
                            className="text-[#7A2331] font-medium underline hover:text-[#5F1924]"
                          >
                            Manage in Support →
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[#4A3B32] whitespace-pre-line leading-relaxed">
                      {returnReq.message}
                    </p>
                  </div>
                );
              })()}

              {/* Customer, Shipping Address & Order Instructions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-[#E6DCCE] p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-[#2C1E18] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#7A2331]" />
                      <span>Customer &amp; Shipping Address</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyAddress(ord)}
                      className="text-[11px] text-[#7A2331] inline-flex items-center gap-1 hover:underline"
                    >
                      {copiedId === ord.id ? (
                        <>
                          <Check className="w-3 h-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-1 text-[#2C1E18]">
                    <p className="font-medium">{addr.fullName || ord.customerName}</p>
                    <p className="leading-relaxed text-[#4A3B32]">
                      {addr.line1}
                      {addr.line2 ? <>, {addr.line2}</> : null}
                      <br />
                      {addr.city}, {addr.state} — <span className="font-mono font-medium">{addr.postalCode}</span>
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E6DCCE]/60 flex flex-wrap gap-x-4 gap-y-1 text-[#6B584C]">
                    <a
                      href={`tel:${addr.phone || ord.customerPhone}`}
                      className="inline-flex items-center gap-1 hover:text-[#7A2331]"
                    >
                      <Phone className="w-3 h-3" />
                      <span className="font-mono">{addr.phone || ord.customerPhone}</span>
                    </a>
                    <a
                      href={`mailto:${ord.customerEmail}`}
                      className="inline-flex items-center gap-1 hover:text-[#7A2331]"
                    >
                      <Mail className="w-3 h-3" />
                      <span>{ord.customerEmail}</span>
                    </a>
                  </div>
                </div>

                <div className="space-y-3">
                  <div
                    className={`border p-4 text-xs space-y-1.5 ${
                      ord.orderInstructions
                        ? 'bg-[#FFF9ED] border-[#D9B87A]'
                        : 'bg-white border-[#E6DCCE]'
                    }`}
                  >
                    <p className="font-medium text-[#2C1E18] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#B89352]" />
                      <span>Customer Order Instructions</span>
                    </p>
                    <p className={ord.orderInstructions ? 'text-[#2C1E18] leading-relaxed' : 'text-[#6B584C]'}>
                      {ord.orderInstructions || 'No special tailoring or delivery instructions provided.'}
                    </p>
                  </div>

                  <div className="bg-white border border-[#E6DCCE] p-4 text-xs space-y-1.5 tabular-nums">
                    <div className="flex justify-between text-[#6B584C]">
                      <span>Subtotal</span>
                      <span>{formatINR(ord.subtotal)}</span>
                    </div>
                    {ord.discountAmount > 0 && (
                      <div className="flex justify-between text-[#2E5A44]">
                        <span>Discount {ord.couponCode ? `(${ord.couponCode})` : ''}</span>
                        <span>-{formatINR(ord.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#6B584C]">
                      <span>Delivery Charge</span>
                      <span>{ord.deliveryCharge === 0 ? 'Free' : formatINR(ord.deliveryCharge)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#2C1E18] border-t border-[#E6DCCE]/60 pt-1.5">
                      <span>Grand Total</span>
                      <span>{formatINR(ord.totalAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ordered Items */}
              <div className="bg-white border border-[#E6DCCE] p-4 space-y-3">
                <p className="text-xs font-medium text-[#2C1E18] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#7A2331]" />
                  <span>Ordered Items ({ord.items.reduce((s, i) => s + i.quantity, 0)})</span>
                </p>
                <div className="divide-y divide-[#E6DCCE]/60">
                  {ord.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-12 bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden">
                          <SmartImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-[#2C1E18] truncate">{item.title}</p>
                          <p className="text-[#6B584C]">
                            <span className="font-mono">{item.sku}</span> · {item.color} · {item.sizeOrCut}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-medium text-[#2C1E18]">
                          {formatINR(item.unitPrice * item.quantity)}
                        </p>
                        <p className="text-[#6B584C]">
                          {item.quantity} × {formatINR(item.unitPrice)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fulfillment Status & Tracking Note */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <select
                    value={ord.status}
                    onChange={(e) =>
                      void onUpdateStatus(ord.id, e.target.value as OrderStatus, orderNotes[ord.id])
                    }
                    className="sm:col-span-3 bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-medium"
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
                    onChange={(e) => setOrderNotes((prev) => ({ ...prev, [ord.id]: e.target.value }))}
                    className="sm:col-span-5 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void onUpdateStatus(ord.id, ord.status, orderNotes[ord.id])}
                    className="sm:col-span-2 py-2 bg-[#2C1E18] text-white text-xs font-medium hover:bg-[#7A2331]"
                  >
                    Save Note
                  </button>
                  {ord.status !== 'Cancelled' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelOpenId(cancelOpenId === ord.id ? null : ord.id);
                        setCancelReason(ADMIN_CANCEL_REASONS[0]);
                        setCancelNote('');
                      }}
                      className="sm:col-span-2 py-2 border border-[#7A2331]/40 bg-white text-[#7A2331] text-xs font-medium hover:bg-[#7A2331] hover:text-white transition-colors inline-flex items-center justify-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  ) : (
                    <span className="sm:col-span-2 py-2 text-center border border-[#7A2331]/25 bg-[#7A2331]/8 text-[#7A2331] text-xs font-medium">
                      Cancelled
                    </span>
                  )}
                </div>

                {cancelOpenId === ord.id && ord.status !== 'Cancelled' && (
                  <div className="bg-[#FFF7F5] border border-[#7A2331]/35 p-4 space-y-3 text-xs">
                    <p className="font-medium text-[#7A2331]">
                      Confirm cancellation for Order #{ord.orderNumber}?
                    </p>
                    {ord.paymentMethod === 'RAZORPAY' && ord.paymentStatus === 'PAID' && (
                      <p className="text-[#6B584C]">
                        This order was paid via Razorpay — remember to issue the refund from your Razorpay dashboard.
                      </p>
                    )}
                    {(ord.shiprocketOrderId || ord.awbCode) && (
                      <p className="text-[#6B584C]">
                        Shiprocket shipment detected ({ord.awbCode || ord.shiprocketOrderId}) — remember to cancel the pickup inside Shiprocket if not yet handed over.
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        className="bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
                      >
                        {ADMIN_CANCEL_REASONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={180}
                        placeholder="Optional cancellation note shown to customer..."
                        value={cancelNote}
                        onChange={(e) => setCancelNote(e.target.value)}
                        className="bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={cancellingId === ord.id}
                        onClick={() => void handleAdminCancelOrder(ord)}
                        className="px-4 py-2 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] disabled:opacity-60"
                      >
                        {cancellingId === ord.id ? 'Cancelling...' : 'Confirm Cancellation'}
                      </button>
                      <button
                        type="button"
                        disabled={cancellingId === ord.id}
                        onClick={() => setCancelOpenId(null)}
                        className="px-4 py-2 border border-[#E6DCCE] bg-white text-xs text-[#6B584C] hover:text-[#2C1E18]"
                      >
                        Keep Order
                      </button>
                    </div>
                  </div>
                )}

                {ord.status === 'Cancelled' && (
                  <div className="bg-[#FFF7F5] border border-[#7A2331]/25 px-4 py-2.5 text-xs text-[#7A2331]">
                    <strong>Cancelled:</strong> {ord.trackingNote || 'Order was cancelled.'}
                  </div>
                )}
              </div>

              {/* Shiprocket Delivery Agent Panel */}
              <div className={`bg-white border border-[#E6DCCE] p-4 space-y-4 ${ord.status === 'Cancelled' ? 'opacity-70' : ''}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE]/60 pb-2.5">
                  <p className="text-xs font-medium text-[#2C1E18] flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#7A2331]" />
                    <span>Delivery Agent — Shiprocket</span>
                  </p>
                  <div className="flex items-center gap-2">
                    {ship.awbCode && (
                      <button
                        type="button"
                        disabled={trackingLoadingId === ord.id}
                        onClick={() => void handleTrackShiprocket(ord)}
                        className="px-3 py-1 border border-[#E6DCCE] text-[11px] font-medium text-[#2C1E18] hover:border-[#7A2331] hover:text-[#7A2331] inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        {trackingLoadingId === ord.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : null}
                        <span>Track Live</span>
                      </button>
                    )}
                    {ship.trackingUrl && (
                      <a
                        href={ship.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1 bg-[#FAF7F2] border border-[#E6DCCE] text-[11px] font-medium text-[#7A2331] inline-flex items-center gap-1 hover:border-[#7A2331]"
                      >
                        <span>Open Tracking</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* One-Click Booking Dimensions */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                  <div>
                    <label className="block text-[10px] text-[#6B584C] mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={parcel.weightKg}
                      onChange={(e) =>
                        setParcelDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...parcel, weightKg: Number(e.target.value) },
                        }))
                      }
                      className="w-full bg-[#FBF9F5] border border-[#E6DCCE] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B584C] mb-1">Length (cm)</label>
                    <input
                      type="number"
                      min="1"
                      value={parcel.lengthCm}
                      onChange={(e) =>
                        setParcelDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...parcel, lengthCm: Number(e.target.value) },
                        }))
                      }
                      className="w-full bg-[#FBF9F5] border border-[#E6DCCE] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B584C] mb-1">Breadth (cm)</label>
                    <input
                      type="number"
                      min="1"
                      value={parcel.breadthCm}
                      onChange={(e) =>
                        setParcelDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...parcel, breadthCm: Number(e.target.value) },
                        }))
                      }
                      className="w-full bg-[#FBF9F5] border border-[#E6DCCE] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B584C] mb-1">Height (cm)</label>
                    <input
                      type="number"
                      min="1"
                      value={parcel.heightCm}
                      onChange={(e) =>
                        setParcelDrafts((prev) => ({
                          ...prev,
                          [ord.id]: { ...parcel, heightCm: Number(e.target.value) },
                        }))
                      }
                      className="w-full bg-[#FBF9F5] border border-[#E6DCCE] px-2.5 py-1.5 text-xs tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={bookingId === ord.id || ord.status === 'Cancelled'}
                    onClick={() => void handleBookShiprocket(ord)}
                    className="col-span-2 py-2 px-3 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {bookingId === ord.id ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Booking...</span>
                      </>
                    ) : (
                      <>
                        <Truck className="w-3.5 h-3.5" />
                        <span>{ship.shiprocketOrderId ? 'Re-send to Shiprocket' : 'Create Shiprocket Shipment'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Saved / Editable Shiprocket Dispatch Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    placeholder="Shiprocket Order ID"
                    value={ship.shiprocketOrderId}
                    onChange={(e) =>
                      setShipmentDrafts((prev) => ({
                        ...prev,
                        [ord.id]: { ...ship, shiprocketOrderId: e.target.value },
                      }))
                    }
                    className="bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Shipment ID"
                    value={ship.shiprocketShipmentId}
                    onChange={(e) =>
                      setShipmentDrafts((prev) => ({
                        ...prev,
                        [ord.id]: { ...ship, shiprocketShipmentId: e.target.value },
                      }))
                    }
                    className="bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Courier (e.g. Delhivery, Blue Dart)"
                    value={ship.courierName}
                    onChange={(e) =>
                      setShipmentDrafts((prev) => ({
                        ...prev,
                        [ord.id]: { ...ship, courierName: e.target.value },
                      }))
                    }
                    className="bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="AWB Tracking Number"
                    value={ship.awbCode}
                    onChange={(e) =>
                      setShipmentDrafts((prev) => ({
                        ...prev,
                        [ord.id]: { ...ship, awbCode: e.target.value },
                      }))
                    }
                    className="bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-1.5 text-xs font-mono"
                  />
                  <input
                    type="url"
                    placeholder="Tracking URL (https://shiprocket.co/tracking/...)"
                    value={ship.trackingUrl}
                    onChange={(e) =>
                      setShipmentDrafts((prev) => ({
                        ...prev,
                        [ord.id]: { ...ship, trackingUrl: e.target.value },
                      }))
                    }
                    className="bg-[#FBF9F5] border border-[#E6DCCE] px-3 py-1.5 text-xs sm:col-span-2 font-mono"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void onUpdateShipment(ord.id, ship)}
                    className="px-4 py-1.5 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
                  >
                    Save Dispatch Details
                  </button>
                </div>

                {/* Live Tracking Scan Events */}
                {liveTrack && (
                  <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium text-[#2C1E18]">
                        Live Status: {liveTrack.currentStatus}
                        {liveTrack.courierName ? ` (${liveTrack.courierName})` : ''}
                      </span>
                      {liveTrack.etd && <span className="text-[#6B584C]">ETA: {liveTrack.etd}</span>}
                    </div>
                    {liveTrack.activities.length > 0 && (
                      <ul className="space-y-1 text-[#6B584C]">
                        {liveTrack.activities.map((act, idx) => (
                          <li key={idx}>
                            <span className="font-mono text-[11px]">{act.date}</span> — {act.activity}
                            {act.location ? ` (${act.location})` : ''}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
};
