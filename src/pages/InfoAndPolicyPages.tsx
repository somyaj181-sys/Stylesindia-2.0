import React, { useState } from 'react';
import { ChevronDown, Edit3, Mail, MapPin, Phone } from 'lucide-react';
import { FAQ_ITEMS, HERO_BANNER_IMAGE, IMG_WOMEN_IVORY } from '../data/seedCatalog';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';
import { SupportTicketForm } from '../components/AssistantAndSupportWidgets';

export const AboutUsPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { siteSettings, isAdmin } = useStore();
  const paragraphs = (siteSettings.aboutBody || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs tracking-[0.2em] text-[#B89352]">Our Heritage</p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin?tab=settings')}
                className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Content</span>
              </button>
            )}
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18] leading-tight">
            {siteSettings.aboutHeadline || 'Weaving India’s Living Craft Into Family Heirloom Wear'}
          </h1>
          {paragraphs.length > 0 ? (
            paragraphs.map((para, i) => (
              <p key={i} className="text-sm sm:text-base text-[#6B584C] leading-relaxed">
                {para}
              </p>
            ))
          ) : (
            <p className="text-sm sm:text-base text-[#6B584C] leading-relaxed">
              Founded with a singular devotion to authentic Indian textiles, StylesIndia brings
              hand-embroidered unstitched suits and royal Kids’ Jodhpuri sets directly to families.
            </p>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
          >
            Explore Our Collections
          </button>
        </div>
        <div className="lg:col-span-6 aspect-[4/3] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
          <SmartImage
            src={HERO_BANNER_IMAGE}
            alt="StylesIndia Heritage Atelier"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#E6DCCE] pt-12">
        {[
          {
            title: '01. Jaipur Zardozi & Gota Patti',
            desc: 'Hand-knotted metallic dabka, resham florals, and fine gota patti borders crafted in small batches on breathable Chanderi and raw silk.',
          },
          {
            title: '02. Banarasi & Lucknowi Looms',
            desc: 'Authentic katan silk floral jaals from Varanasi and shadow-work chikankari on pure georgette and mulmul from Lucknow.',
          },
          {
            title: '03. Child-First Royal Tailoring',
            desc: 'Every Kids’ Jodhpuri bandhgala features zero-itch cotton mulmul lining, rounded collar edges, and adjustable waist trousers.',
          },
        ].map((pillar) => (
          <div key={pillar.title} className="bg-[#FBF9F5] border border-[#E6DCCE] p-7 space-y-2.5">
            <h2 className="font-serif text-2xl text-[#2C1E18]">{pillar.title}</h2>
            <p className="text-sm text-[#6B584C] leading-relaxed">{pillar.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ContactUsPage: React.FC<{ onNavigate?: (path: string) => void }> = ({ onNavigate }) => {
  const { siteSettings, isAdmin } = useStore();
  const email = siteSettings.contactEmail || 'care@stylesindia.in';
  const phone = siteSettings.contactPhone || '+91 141 402 8890';
  const hours = siteSettings.businessHours || 'Mon–Sat, 10:00 AM – 7:00 PM IST';
  const storeTitle = siteSettings.storeTitle || 'Jaipur Flagship Atelier';
  const storeAddress =
    siteSettings.storeAddress || '42 Johari Heritage Arcade, C-Scheme, Jaipur, Rajasthan 302001';

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs tracking-[0.2em] text-[#B89352]">Atelier Concierge</p>
              {isAdmin && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin?tab=settings')}
                  className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Address &amp; Content</span>
                </button>
              )}
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18] mb-3">Contact Us</h1>
            <p className="text-sm text-[#6B584C] leading-relaxed">
              Questions about unstitched fabric lengths, family wedding color coordination, or an
              existing order? Reach our studio team directly or submit a tracked support ticket.
            </p>
          </div>

          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#B89352] mt-1 shrink-0" />
              <div>
                <p className="font-medium text-[#2C1E18]">Email Concierge</p>
                <a href={`mailto:${email}`} className="text-[#6B584C] hover:text-[#7A2331]">
                  {email}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#B89352] mt-1 shrink-0" />
              <div>
                <p className="font-medium text-[#2C1E18]">Customer Care Line</p>
                <p className="text-[#6B584C]">
                  <a href={`tel:${phone}`} className="hover:text-[#7A2331]">
                    {phone}
                  </a>
                  {hours ? ` · ${hours}` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#B89352] mt-1 shrink-0" />
              <div>
                <p className="font-medium text-[#2C1E18]">{storeTitle}</p>
                <p className="text-[#6B584C] whitespace-pre-line">{storeAddress}</p>
              </div>
            </div>
          </div>

          <div className="aspect-[4/3] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden hidden lg:block">
            <SmartImage
              src={IMG_WOMEN_IVORY}
              alt={storeTitle}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8">
          <h2 className="font-serif text-2xl text-[#2C1E18] mb-5">Send Us a Message</h2>
          <SupportTicketForm />
        </div>
      </div>
    </div>
  );
};

export const CustomerSupportPage: React.FC = () => {
  const { user, supportTickets } = useStore();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="border-b border-[#E6DCCE] pb-6">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Tracked Assistance</p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18] mb-2">Customer Support</h1>
        <p className="text-sm text-[#6B584C]">
          Submit any order, sizing, return, or styling request below to receive a unique support
          ticket number tracked directly by our care specialists.
        </p>
      </div>

      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8">
        <SupportTicketForm />
      </div>

      {user && supportTickets.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-serif text-2xl text-[#2C1E18]">Your Recent Tickets</h2>
          {supportTickets.map((t) => (
            <div key={t.id} className="bg-[#FBF9F5] border border-[#E6DCCE] p-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[#7A2331] font-medium">{t.ticketNumber}</span>
                <span className="font-medium text-[#2C1E18]">{t.status}</span>
              </div>
              <h3 className="font-serif text-xl text-[#2C1E18]">{t.subject}</h3>
              <p className="text-sm text-[#6B584C]">{t.message}</p>
              {t.adminReply && (
                <p className="text-xs bg-[#FAF7F2] border border-[#E6DCCE] p-3 text-[#2C1E18]">
                  <strong>StylesIndia Reply:</strong> {t.adminReply}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const FaqPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="border-b border-[#E6DCCE] pb-6">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Help Center</p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="divide-y divide-[#E6DCCE] border-y border-[#E6DCCE]">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.question} className="py-5">
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left"
              >
                <div>
                  <p className="text-[11px] text-[#B89352] mb-1">{item.category}</p>
                  <h2 className="font-serif text-xl text-[#2C1E18]">{item.question}</h2>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6B584C] shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="mt-3 text-sm text-[#6B584C] leading-relaxed pr-6">{item.answer}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-[#2C1E18]">Still have a question about fabrics or sizing?</p>
        <button
          type="button"
          onClick={() => onNavigate('/support')}
          className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium whitespace-nowrap"
        >
          Contact Customer Support
        </button>
      </div>
    </div>
  );
};

export type PolicySlug = 'privacy' | 'terms' | 'returns' | 'shipping' | 'cookies';

const POLICY_CONTENT: Record<
  PolicySlug,
  { title: string; updated: string; sections: { heading: string; body: string }[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'We collect account details (name, verified email), shipping addresses, order history, and optional style preferences when you complete our Style Quiz or place an order.',
      },
      {
        heading: '2. Consent-Based Optional Measurements',
        body: 'Height and weight fields in the Style Quiz are strictly optional and stored only when you grant explicit consent. They are kept in an owner-isolated private database subcollection solely to improve drape and fit recommendations, and you may edit or erase them at any time.',
      },
      {
        heading: '3. Data Protection & Account Deletion',
        body: 'All personal records are protected by strict owner-only access rules. You may permanently delete your profile, measurements, saved addresses, wishlist, and cart data directly from My Account → Data & Privacy.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Artisanal Handcraft Variations',
        body: 'Because our Ladies’ Unstitched Suits and Kids’ Jodhpuri ensembles feature handloom weaves, zardozi, and hand-embroidered chikankari, subtle variations in thread luster and weave texture are natural hallmarks of authenticity.',
      },
      {
        heading: '2. Pricing, Coupons & Order Confirmation',
        body: 'All prices are listed in Indian Rupees (INR) inclusive of applicable GST. Orders paid via Razorpay are confirmed upon cryptographic signature verification; Cash on Delivery orders are confirmed prior to atelier dispatch.',
      },
      {
        heading: '3. Cancellations',
        body: 'Customers may cancel orders directly from My Orders while the status is Order Placed or Confirmed before shipment dispatch.',
      },
    ],
  },
  returns: {
    title: 'Return & Refund Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. 7-Day Easy Return Window',
        body: 'Unused, unwashed, and unstitched garments with original tags, muslin wrap, and invoice intact may be returned or exchanged within 7 calendar days of delivery.',
      },
      {
        heading: '2. Non-Returnable Conditions',
        body: 'Unstitched suit fabric that has been cut, washed, altered, or tailored cannot be returned unless a manufacturing defect was reported within 48 hours of delivery.',
      },
      {
        heading: '3. Refund Timelines',
        body: 'Once our Jaipur quality team inspects the returned parcel, refunds for Razorpay payments are credited to the original payment source within 5–7 business days; COD refunds are issued via NEFT/UPI transfer.',
      },
    ],
  },
  shipping: {
    title: 'Shipping Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Dispatch & Transit Times',
        body: 'In-stock ensembles dispatch within 24–48 business hours from our Jaipur Atelier. Made-to-Order Kids’ Jodhpuri suits dispatch within 3–4 business days. Insured pan-India courier delivery typically completes in 4–6 business days.',
      },
      {
        heading: '2. Shipping Charges',
        body: 'Orders of ₹4,999 and above enjoy complimentary insured shipping across India. Orders below ₹4,999 carry a flat ₹199 insured courier fee.',
      },
      {
        heading: '3. Live Order Tracking',
        body: 'Track every milestone—from Order Placed and Processing to Shipped, Out for Delivery, and Delivered—inside Track Order or My Orders.',
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Essential Storage',
        body: 'StylesIndia uses essential browser storage strictly to maintain your guest shopping bag, guest wishlist, recently viewed ensembles for recommendations, and secure Firebase authentication state.',
      },
      {
        heading: '2. Zero Third-Party Ad Trackers',
        body: 'We do not sell your browsing behavior or style measurements to third-party advertising networks.',
      },
    ],
  },
};

export const PolicyPage: React.FC<{ slug: PolicySlug }> = ({ slug }) => {
  const content = POLICY_CONTENT[slug];
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="border-b border-[#E6DCCE] pb-6">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">{content.updated}</p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18]">{content.title}</h1>
      </div>

      <div className="space-y-8">
        {content.sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="font-serif text-2xl text-[#2C1E18]">{sec.heading}</h2>
            <p className="text-sm sm:text-base text-[#6B584C] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
};
