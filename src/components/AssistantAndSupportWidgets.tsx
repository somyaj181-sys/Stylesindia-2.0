import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Headphones, MessageSquare, Send, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { apiUrl } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { ChatMessage, SupportTicket } from '../types/store';
import { formatINR } from '../utils/recommendations';

const QUICK_QUESTIONS = [
  'Show me wedding unstitched suits under ₹8,000',
  'What sizes are available for Kids’ Jodhpuri Suits?',
  'Tell me about fabric care and shipping times',
  'What payment methods & return policy do you offer?',
];

const QUERY_CATEGORIES = [
  'Order & Delivery Status',
  'Product Fabric & Sizing Inquiry',
  'Returns, Exchanges & Refunds',
  'Payment & Razorpay Assistance',
  'Bulk / Family Wedding Order',
  'General Inquiry',
];

export const SupportTicketForm: React.FC<{
  prefillSubject?: string;
  prefillMessage?: string;
  onSubmitted?: (ticket: SupportTicket) => void;
}> = ({ prefillSubject = '', prefillMessage = '', onSubmitted }) => {
  const { user, styleProfile, orders, submitSupportTicket } = useStore();

  const [customerName, setCustomerName] = useState(styleProfile?.fullName || user?.displayName || '');
  const [email, setEmail] = useState(styleProfile?.email || user?.email || '');
  const [phone, setPhone] = useState(styleProfile?.phone || '');
  const [category, setCategory] = useState(QUERY_CATEGORIES[0]);
  const [orderId, setOrderId] = useState(orders[0]?.orderNumber || '');
  const [subject, setSubject] = useState(prefillSubject);
  const [message, setMessage] = useState(prefillMessage);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<SupportTicket | null>(null);

  useEffect(() => {
    if (prefillSubject) setSubject(prefillSubject);
    if (prefillMessage) setMessage(prefillMessage);
  }, [prefillSubject, prefillMessage]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ticket = await submitSupportTicket({
        customerName,
        email,
        phone,
        category,
        orderId,
        subject,
        message,
      });
      setCreatedTicket(ticket);
      setSubject('');
      setMessage('');
      onSubmitted?.(ticket);
    } finally {
      setSubmitting(false);
    }
  };

  if (createdTicket) {
    return (
      <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-6 text-center space-y-3">
        <CheckCircle2 className="w-9 h-9 text-[#7A2331] mx-auto" strokeWidth={1.4} />
        <p className="text-xs tracking-[0.18em] text-[#B89352]">Support Ticket Logged</p>
        <h3 className="font-serif text-2xl text-[#2C1E18]">Ticket #{createdTicket.ticketNumber}</h3>
        <p className="text-xs text-[#6B584C] leading-relaxed">
          Thank you, {createdTicket.customerName}. Our customer care team has received your query
          and will respond to <strong>{createdTicket.email}</strong> within 4 business hours.
        </p>
        <button
          type="button"
          onClick={() => setCreatedTicket(null)}
          className="px-5 py-2 border border-[#2C1E18] text-xs font-medium text-[#2C1E18] hover:bg-[#2C1E18] hover:text-white transition-colors"
        >
          Submit Another Query
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Customer Name *</label>
          <input
            type="text"
            required
            maxLength={120}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Your full name"
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Email Address *</label>
          <input
            type="email"
            required
            maxLength={160}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Phone Number (Optional)</label>
          <input
            type="tel"
            maxLength={32}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Query Category *</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
          >
            {QUERY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Order ID (Optional)</label>
          <input
            type="text"
            maxLength={64}
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            placeholder="SI-2026-XXXXXX"
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#2C1E18] mb-1">Subject *</label>
          <input
            type="text"
            required
            maxLength={160}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of your request"
            className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#2C1E18] mb-1">Message *</label>
        <textarea
          required
          rows={4}
          maxLength={3000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Please share details so our atelier support specialist can assist you promptly..."
          className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] transition-colors disabled:opacity-60"
      >
        {submitting ? 'Submitting Ticket...' : 'Submit Support Query'}
      </button>
    </form>
  );
};

export const AssistantAndSupportWidgets: React.FC = () => {
  const {
    user,
    products,
    styleProfile,
    orders,
    siteSettings,
    chatOpen,
    setChatOpen,
    supportOpen,
    setSupportOpen,
    setTryOnOpen,
  } = useStore();

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: siteSettings.chatbotWelcomeMessage,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [escalationPrefill, setEscalationPrefill] = useState({ subject: '', message: '' });
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === 'welcome'
        ? [{ ...prev[0], content: siteSettings.chatbotWelcomeMessage }]
        : prev
    );
  }, [siteSettings.chatbotWelcomeMessage]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatOpen]);

  const catalogSummary = useMemo(
    () =>
      products
        .slice(0, 24)
        .map(
          (p) =>
            `- ${p.title} (${p.categoryName}): ${formatINR(p.sellingPrice)} | ${p.availabilityStatus} | ${p.fabric} | Colors: ${p.colors.slice(0, 4).join(', ')}`
        )
        .join('\n'),
    [products]
  );

  const styleProfileSummary = useMemo(() => {
    if (!styleProfile) return '';
    return `Preferred Category: ${styleProfile.preferredCategory}; Colors: ${styleProfile.preferredColors.join(', ')}; Styles: ${styleProfile.preferredStyles.join(', ')}; Occasions: ${styleProfile.occasionPreferences.join(', ')}; Budget: ${styleProfile.budgetRange}; Fit: ${styleProfile.fitPreference}.`;
  }, [styleProfile]);

  const orderSummary = useMemo(() => {
    if (orders.length === 0) return '';
    return orders
      .slice(0, 5)
      .map(
        (o) =>
          `Order #${o.orderNumber}: ${o.status} (${o.paymentMethod}/${o.paymentStatus}, Total ${formatINR(o.totalAmount)}) — ${o.trackingNote || ''}`
      )
      .join('\n');
  }, [orders]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 25000);
    const streamMsgId = `a-${Date.now()}`;
    let hasInsertedStreamBubble = false;

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome' && !m.id.startsWith('err-'))
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await fetch(apiUrl('/api/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          stream: true,
          messages: apiMessages,
          catalogSummary,
          styleProfileSummary,
          orderSummary,
          chatbotTone: siteSettings.chatbotTone,
          siteInfo: {
            contactEmail: siteSettings.contactEmail,
            contactPhone: siteSettings.contactPhone,
            storeAddress: siteSettings.storeAddress,
            businessHours: siteSettings.businessHours,
            freeShippingThreshold: siteSettings.freeShippingThreshold,
            flatDeliveryCharge: siteSettings.flatDeliveryCharge,
          },
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      let replyText = '';
      let isOkReply = false;
      let suggestEscalation = false;

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let streamErrMsg = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const line = rawEvent
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const evt = JSON.parse(jsonStr) as {
                delta?: string;
                done?: boolean;
                reply?: string;
                suggestEscalation?: boolean;
                error?: string;
              };
              if (evt.error) {
                streamErrMsg = evt.error;
              } else if (evt.delta) {
                replyText += evt.delta;
                isOkReply = true;
                if (!hasInsertedStreamBubble) {
                  hasInsertedStreamBubble = true;
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: streamMsgId,
                      role: 'assistant',
                      content: replyText,
                      suggestEscalation: false,
                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    },
                  ]);
                } else {
                  setMessages((prev) =>
                    prev.map((m) => (m.id === streamMsgId ? { ...m, content: replyText } : m))
                  );
                }
              } else if (evt.done) {
                if (evt.reply) replyText = evt.reply;
                suggestEscalation = Boolean(evt.suggestEscalation);
                isOkReply = Boolean(replyText.trim());
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }

        if (streamErrMsg && !replyText.trim()) {
          isOkReply = false;
          replyText = streamErrMsg;
        }
        if (hasInsertedStreamBubble) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamMsgId
                ? {
                    ...m,
                    content: streamErrMsg ? `${replyText}\n\n(${streamErrMsg})` : replyText,
                    suggestEscalation: Boolean(suggestEscalation || streamErrMsg),
                  }
                : m
            )
          );
        }
      } else {
        const rawText = await res.text();
        let data: {
          reply?: string;
          suggestEscalation?: boolean;
          error?: string;
        } = {};
        if (rawText) {
          try {
            data = JSON.parse(rawText) as typeof data;
          } catch {
            data = {};
          }
        }
        isOkReply = Boolean(res.ok && data.reply);
        suggestEscalation = !isOkReply || Boolean(data.suggestEscalation);
        replyText = isOkReply
          ? data.reply!
          : res.status === 404
          ? data.error ||
            'The StylesIndia Assistant endpoint (/api/chat) was not found on this server. Please rebuild and restart the Node.js server (server.js).'
          : data.error ||
            'I had trouble reaching our concierge service right now. Would you like to raise a support ticket instead?';
      }

      if (!hasInsertedStreamBubble) {
        setMessages((prev) => [
          ...prev,
          {
            id: isOkReply ? streamMsgId : `err-${Date.now()}`,
            role: 'assistant',
            content: replyText,
            suggestEscalation: !isOkReply || suggestEscalation,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }

      // Log conversation metadata in Firestore for authenticated users
      if (user && replyText) {
        const convId = `chat_${user.uid.slice(0, 12)}_${Date.now()}`;
        void setDoc(doc(db, 'chatConversations', convId), {
          userId: user.uid,
          lastPrompt: trimmed.slice(0, 500),
          lastReply: replyText.slice(0, 2000),
          escalated: Boolean(!isOkReply || suggestEscalation),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // Non-blocking audit log
        });
      }
    } catch (err) {
      const timedOut = err instanceof Error && err.name === 'AbortError';
      if (!hasInsertedStreamBubble) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: timedOut
              ? 'StylesIndia Assistant took too long to respond. Please try again or open a support ticket below.'
              : 'Unable to connect to StylesIndia Assistant right now. You can escalate directly to our human support desk below.',
            suggestEscalation: true,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setSending(false);
    }
  };

  const handleEscalateToHuman = () => {
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
    setEscalationPrefill({
      subject: 'Escalation from StylesIndia Assistant',
      message: lastUserMessage
        ? `Customer inquiry escalated from AI Assistant:\n"${lastUserMessage}"`
        : 'I would like to speak with a StylesIndia human support specialist.',
    });
    setChatOpen(false);
    setSupportOpen(true);
  };

  return (
    <>
      {/* Floating Action Dock (Bottom Right, compact so mobile sticky cap is respected) */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setChatOpen(false);
            setTryOnOpen(false);
            setSupportOpen(!supportOpen);
          }}
          aria-label="Open Customer Support"
          className="h-11 px-4 bg-[#FAF7F2] text-[#2C1E18] border border-[#2C1E18]/25 shadow-md hover:border-[#7A2331] hover:text-[#7A2331] transition-colors flex items-center gap-2 text-xs font-medium whitespace-nowrap"
        >
          <Headphones className="w-4 h-4 text-[#7A2331]" />
          <span className="hidden sm:inline">Customer Support</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSupportOpen(false);
            setTryOnOpen(false);
            setChatOpen(!chatOpen);
          }}
          aria-label="Open StylesIndia Assistant"
          className="h-11 px-4 bg-[#7A2331] text-white shadow-md hover:bg-[#5F1924] transition-colors flex items-center gap-2 text-xs font-medium whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4" />
          <span>StylesIndia Assistant</span>
        </button>
      </div>

      {/* Expandable StylesIndia Assistant Chat Window */}
      {chatOpen && (
        <div
          role="dialog"
          aria-label="StylesIndia Assistant"
          className="fixed bottom-18 right-4 z-50 w-[calc(100vw-2rem)] max-w-md bg-[#FAF7F2] border border-[#E6DCCE] shadow-2xl flex flex-col max-h-[75vh]"
        >
          <div className="px-5 py-4 bg-[#2C1E18] text-[#FAF7F2] flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl leading-none">StylesIndia Assistant</h2>
              <p className="text-[11px] text-[#E6DCCE]/80 mt-1">
                Product styling, fabrics, orders &amp; care advice
              </p>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Close assistant"
              className="p-1.5 text-[#E6DCCE] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 min-h-[260px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] px-4 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#7A2331] text-white'
                      : 'bg-white border border-[#E6DCCE] text-[#2C1E18]'
                  }`}
                >
                  {msg.content}
                </div>
                {msg.suggestEscalation && (
                  <button
                    type="button"
                    onClick={handleEscalateToHuman}
                    className="mt-1.5 text-[11px] font-medium text-[#7A2331] underline hover:text-[#5F1924]"
                  >
                    Connect with Human Customer Support →
                  </button>
                )}
                <span className="text-[10px] text-[#6B584C] mt-1">{msg.timestamp}</span>
              </div>
            ))}

            {sending && messages[messages.length - 1]?.role === 'user' && (
              <div className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#E6DCCE] text-xs text-[#6B584C]">
                <span>Thinking</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B89352] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B89352] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B89352] animate-bounce" />
                </span>
              </div>
            )}

            {/* Quick question suggestions on fresh chat */}
            {messages.length <= 2 && !sending && (
              <div className="pt-2 space-y-1.5">
                <p className="text-[11px] text-[#6B584C]">Quick questions:</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-left text-[11px] px-2.5 py-1.5 bg-[#F3ECE1] border border-[#E6DCCE] text-[#2C1E18] hover:border-[#7A2331]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-[#E6DCCE] p-3 bg-[#FBF9F5] space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about fabrics, sizes, orders..."
                className="flex-1 bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="w-9 h-9 bg-[#7A2331] text-white flex items-center justify-center hover:bg-[#5F1924] disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex items-center justify-between text-[11px] text-[#6B584C]">
              <span>Need human help?</span>
              <button
                type="button"
                onClick={handleEscalateToHuman}
                className="text-[#7A2331] font-medium hover:underline"
              >
                Open Support Ticket
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Customer Support Drawer Modal */}
      {supportOpen && (
        <div
          role="dialog"
          aria-label="Customer Support Query Form"
          className="fixed bottom-18 right-4 z-50 w-[calc(100vw-2rem)] max-w-lg bg-[#FAF7F2] border border-[#E6DCCE] shadow-2xl max-h-[82vh] overflow-y-auto"
        >
          <div className="px-6 py-4 bg-[#2C1E18] text-[#FAF7F2] flex items-center justify-between sticky top-0">
            <div>
              <h2 className="font-serif text-xl leading-none">Customer Support Desk</h2>
              <p className="text-[11px] text-[#E6DCCE]/80 mt-1">
                Submit a query and receive a tracked ticket number
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSupportOpen(false)}
              aria-label="Close customer support"
              className="p-1.5 text-[#E6DCCE] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6">
            <SupportTicketForm
              prefillSubject={escalationPrefill.subject}
              prefillMessage={escalationPrefill.message}
            />
          </div>
        </div>
      )}
    </>
  );
};
