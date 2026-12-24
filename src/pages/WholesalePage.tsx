import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  FileText,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SmartImage } from '../components/SmartImage';
import { SupportTicket } from '../types/store';
import { motion } from 'motion/react';
import { ATELIER_EASE, ScrollReveal, StaggerGrid, StaggerItem } from '../components/AtelierMotion';

interface WholesalePageProps {
  onNavigate: (path: string) => void;
}

const BUSINESS_TYPES = [
  'Boutique / Independent Retailer',
  'Multi-Brand Ethnic Store',
  'Wedding Planner / Bridal Stylist',
  'Online Reseller / Marketplace Seller',
  'Exporter / International Stockist',
  'Corporate / Festive Gifting',
];

const QUANTITY_RANGES = [
  '10–24 sets (Boutique Starter)',
  '25–49 sets',
  '50–99 sets (Retail Partner)',
  '100–249 sets (Distributor)',
  '250+ sets (Large Volume / Custom)',
];

const TIMELINE_OPTIONS = [
  'Urgent (Within 2–3 weeks)',
  'Within 1 month',
  '1–3 months (Upcoming wedding/festive season)',
  'Ongoing seasonal stock planning',
];

const PRODUCT_INTEREST_OPTIONS = [
  "Women's Unstitched Embroidered Suits (Chanderi / Banarasi / Chikankari)",
  "Kids' Royal Jodhpuri Suits (Sizes 2–14 yrs)",
  'Coordinated Family Wedding & Festive Packs',
  'Custom Colors / Private Label Embroidery',
];

export const WholesalePage: React.FC<WholesalePageProps> = ({ onNavigate }) => {
  const { user, siteSettings, isAdmin, submitSupportTicket, notify } = useStore();
  const formSectionRef = useRef<HTMLDivElement | null>(null);

  const email = siteSettings.contactEmail || 'care@stylesindia.in';
  const phone = siteSettings.contactPhone || '+91 141 402 8890';
  const hours = siteSettings.businessHours || 'Mon–Sat, 10:00 AM – 7:00 PM IST';
  const storeTitle = siteSettings.storeTitle || 'Jaipur Flagship Atelier';
  const storeAddress =
    siteSettings.storeAddress || '42 Johari Heritage Arcade, C-Scheme, Jaipur, Rajasthan 302001';

  const whatsappDigits = useMemo(() => phone.replace(/[^\d]/g, ''), [phone]);

  const [contactName, setContactName] = useState(user?.displayName || '');
  const [companyName, setCompanyName] = useState('');
  const [businessType, setBusinessType] = useState(BUSINESS_TYPES[0]);
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');
  const [location, setLocation] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [quantityRange, setQuantityRange] = useState(QUANTITY_RANGES[0]);
  const [timeline, setTimeline] = useState(TIMELINE_OPTIONS[1]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([
    PRODUCT_INTEREST_OPTIONS[0],
  ]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(null);

  useEffect(() => {
    document.title = 'Wholesale & Bulk Orders — StylesIndia B2B Partnerships';
    let descTag = document.head.querySelector('meta[name="description"]') as HTMLMetaElement | null;
    if (!descTag) {
      descTag = document.createElement('meta');
      descTag.setAttribute('name', 'description');
      document.head.appendChild(descTag);
    }
    descTag.setAttribute(
      'content',
      "Partner with StylesIndia for wholesale Ladies' Unstitched Embroidered Suits and Kids' Jodhpuri Suits. Competitive B2B pricing, low MOQ, GST billing, and pan-India & global dispatch."
    );
  }, []);

  useEffect(() => {
    if (user?.displayName && !contactName) setContactName(user.displayName);
    if (user?.email && !contactEmail) setContactEmail(user.email);
  }, [user, contactName, contactEmail]);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleProductInterest = (item: string) => {
    setSelectedProducts((prev) =>
      prev.includes(item) ? prev.filter((p) => p !== item) : [...prev, item]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (contactName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (companyName.trim().length < 2) {
      setErrorMsg('Please enter your business, boutique, or organization name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setErrorMsg('Please enter a valid business email address.');
      return;
    }
    if (contactPhone.trim().length < 7) {
      setErrorMsg('Please enter a valid phone or WhatsApp number.');
      return;
    }
    if (location.trim().length < 2) {
      setErrorMsg('Please enter your city and state (or country).');
      return;
    }
    if (selectedProducts.length === 0) {
      setErrorMsg('Please select at least one product category of interest.');
      return;
    }

    const structuredMessage = [
      `Business / Boutique: ${companyName.trim()}`,
      `Business Type: ${businessType}`,
      `City / Region: ${location.trim()}`,
      `Phone / WhatsApp: ${contactPhone.trim()}`,
      gstNumber.trim() ? `GSTIN: ${gstNumber.trim().toUpperCase()}` : null,
      `Estimated Quantity: ${quantityRange}`,
      `Target Timeline: ${timeline}`,
      `Product Interests:\n${selectedProducts.map((p) => `- ${p}`).join('\n')}`,
      notes.trim() ? `\nAdditional Requirements:\n${notes.trim()}` : null,
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3000);

    const subject = `Bulk Order Inquiry: ${companyName.trim()} (${quantityRange})`.slice(0, 160);

    setSubmitting(true);
    try {
      const ticket = await submitSupportTicket({
        customerName: `${contactName.trim()} — ${companyName.trim()}`.slice(0, 120),
        email: contactEmail.trim(),
        phone: contactPhone.trim(),
        category: 'Wholesale & Bulk Orders',
        subject,
        message: structuredMessage,
      });
      setSubmittedTicket(ticket);
      notify('Wholesale inquiry submitted! Our B2B desk will contact you shortly.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not submit your inquiry right now. Please try emailing or calling us directly.';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedTicket(null);
    setCompanyName('');
    setLocation('');
    setGstNumber('');
    setNotes('');
    setErrorMsg(null);
  };

  const whatsappInquiryText = submittedTicket
    ? `Namaste StylesIndia Wholesale Desk, I submitted bulk inquiry ${submittedTicket.ticketNumber} for ${companyName} (${quantityRange}). Looking forward to your catalog and rate card.`
    : `Namaste StylesIndia Wholesale Desk, I am interested in bulk orders / wholesale pricing for ethnic wear.`;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-16">
      {/* 1. Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center border-b border-[#E6DCCE] pb-14">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs tracking-[0.22em] uppercase text-[#B89352]">
              B2B &amp; Trade Partnerships
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin?tab=settings')}
                className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Contact Info</span>
              </button>
            )}
          </div>

          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[52px] font-medium text-[#2C1E18] leading-[1.08]">
            Wholesale &amp; Bulk Order Partnerships
          </h1>
          <p className="text-sm sm:text-base text-[#6B584C] leading-relaxed max-w-xl">
            Bring authentic Jaipur zardozi, Banarasi katan silk, Lucknowi chikankari unstitched
            suits, and tailored Kids&apos; Royal Jodhpuri sets to your boutique, multi-brand store,
            wedding clientele, or international market.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-1 max-w-lg text-xs text-[#2C1E18]">
            <div className="flex items-start gap-2">
              <PackageCheck className="w-4 h-4 text-[#7A2331] shrink-0 mt-0.5" />
              <span>Low MOQ starting at 10 sets</span>
            </div>
            <div className="flex items-start gap-2">
              <FileText className="w-4 h-4 text-[#7A2331] shrink-0 mt-0.5" />
              <span>Proper GST invoicing for B2B</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7A2331] shrink-0 mt-0.5" />
              <span>Tiered wholesale rate cards</span>
            </div>
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#7A2331] shrink-0 mt-0.5" />
              <span>Pan-India &amp; global dispatch</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={scrollToForm}
              className="atelier-cta-sheen px-6 py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase inline-flex items-center gap-2 hover:bg-[#5F1924] transition-colors group"
            >
              <span>Request Wholesale Rate Card</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappInquiryText)}`}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-3 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium inline-flex items-center gap-2 hover:bg-[#2C1E18] hover:text-[#FAF7F2] transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp Trade Desk</span>
              </a>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.1, ease: ATELIER_EASE }}
            className="aspect-[3/4] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden group"
          >
            <SmartImage
              src="/assets/blog/blog_embroidery_craft.jpg"
              alt="Women's unstitched embroidered Chanderi and Banarasi suits for wholesale orders"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.22, ease: ATELIER_EASE }}
            className="aspect-[3/4] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden mt-6 group"
          >
            <SmartImage
              src="/assets/blog/blog_kids_jodhpuri.jpg"
              alt="Kids' tailored royal Jodhpuri suits available in bulk sets"
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05]"
            />
          </motion.div>
        </div>
      </section>

      {/* 2. Wholesale Order Tiers */}
      <section className="space-y-8">
        <ScrollReveal className="max-w-2xl">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B89352] mb-1">
            Flexible Volume Structure
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">
            Tailored Terms for Every Stage of Business
          </h2>
        </ScrollReveal>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6" stagger={0.1}>
          {[
            {
              tier: 'Boutique Starter',
              moq: '10 – 24 Sets',
              desc: 'Ideal for emerging boutiques, Instagram curators, and seasonal trunk shows testing our signature weaves.',
              perks: [
                'Mixed designs & color assortments',
                'High-resolution lookbook imagery access',
                'Priority quality inspection before dispatch',
                'Dedicated account contact',
              ],
            },
            {
              tier: 'Retail Partner',
              moq: '25 – 99 Sets',
              desc: 'Built for multi-brand showrooms, bridal studios, and wedding planners requiring reliable festive restocks.',
              perks: [
                'Preferred wholesale slab pricing',
                'Fabric swatch cards on request',
                'Custom size-run allocation for Kids’ Jodhpuri',
                'Scheduled batch dispatch & GST billing',
              ],
              highlight: true,
            },
            {
              tier: 'Distributor & Custom',
              moq: '100+ Sets',
              desc: 'Designed for regional distributors, export buyers, and private-label collections needing bespoke production.',
              perks: [
                'Best factory-direct B2B quote',
                'Custom dye palettes & motif adjustments',
                'Co-branded or neutral boutique packaging',
                'Dedicated logistics coordination worldwide',
              ],
            },
          ].map((plan) => (
            <StaggerItem key={plan.tier}>
              <div
                className={`h-full border p-7 flex flex-col justify-between space-y-6 transition-all duration-300 hover:-translate-y-1 ${
                  plan.highlight
                    ? 'bg-[#2C1E18] text-[#FAF7F2] border-[#B89352] hover:shadow-[0_18px_40px_-20px_rgba(44,30,24,0.45)]'
                    : 'bg-[#FBF9F5] text-[#2C1E18] border-[#E6DCCE] hover:border-[#B89352]'
                }`}
              >
              <div className="space-y-3">
                <p
                  className={`text-[11px] tracking-[0.2em] uppercase ${
                    plan.highlight ? 'text-[#B89352]' : 'text-[#7A2331]'
                  }`}
                >
                  {plan.moq}
                </p>
                <h3 className="font-serif text-2xl">{plan.tier}</h3>
                <p
                  className={`text-sm leading-relaxed ${
                    plan.highlight ? 'text-[#E6DCCE]/80' : 'text-[#6B584C]'
                  }`}
                >
                  {plan.desc}
                </p>
                <ul className="pt-2 space-y-2 text-xs">
                  {plan.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                          plan.highlight ? 'text-[#B89352]' : 'text-[#7A2331]'
                        }`}
                      />
                      <span className={plan.highlight ? 'text-[#FAF7F2]/90' : 'text-[#2C1E18]'}>
                        {perk}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuantityRange(
                    plan.tier === 'Boutique Starter'
                      ? QUANTITY_RANGES[0]
                      : plan.tier === 'Retail Partner'
                      ? QUANTITY_RANGES[2]
                      : QUANTITY_RANGES[3]
                  );
                  scrollToForm();
                }}
                className={`w-full py-2.5 text-xs font-medium tracking-wider uppercase transition-colors ${
                  plan.highlight
                    ? 'bg-[#B89352] text-[#2C1E18] hover:bg-[#FAF7F2]'
                    : 'border border-[#7A2331] text-[#7A2331] hover:bg-[#7A2331] hover:text-white'
                }`}
              >
                Inquire for {plan.tier}
              </button>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      {/* 3. How B2B Ordering Works */}
      <section className="bg-[#F3ECE1]/60 border border-[#E6DCCE] p-8 sm:p-10 space-y-6">
        <div className="max-w-xl">
          <p className="text-xs tracking-[0.2em] uppercase text-[#B89352] mb-1">Simple Process</p>
          <h2 className="font-serif text-3xl text-[#2C1E18]">How Bulk Ordering Works</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Share Requirements',
              desc: 'Submit your boutique details, preferred categories, and approximate order quantity below.',
            },
            {
              step: '02',
              title: 'Receive Rate Card',
              desc: 'Our wholesale desk shares the latest lookbook, tiered prices, and fabric/dispatch lead times within 1 business day.',
            },
            {
              step: '03',
              title: 'Approve & Invoice',
              desc: 'Confirm designs, optional color customization, or swatch samples. Receive a formal GST-compliant invoice.',
            },
            {
              step: '04',
              title: 'Quality Check & Ship',
              desc: 'Every suit is individually checked, neatly packed, and dispatched via insured courier or transport.',
            },
          ].map((item) => (
            <div key={item.step} className="space-y-2 border-t border-[#B89352]/40 pt-4">
              <p className="font-serif text-3xl text-[#7A2331]">{item.step}</p>
              <h3 className="font-serif text-xl text-[#2C1E18]">{item.title}</h3>
              <p className="text-xs text-[#6B584C] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Wholesale Inquiry Form & Direct Trade Desk Contact */}
      <section ref={formSectionRef} id="wholesale-inquiry" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Form */}
        <div className="lg:col-span-8 bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-9 space-y-6">
          <div className="border-b border-[#E6DCCE] pb-4">
            <p className="text-xs tracking-[0.2em] uppercase text-[#B89352] mb-1">
              Bulk Order Inquiry
            </p>
            <h2 className="font-serif text-3xl text-[#2C1E18]">
              Start a Business Conversation With Us
            </h2>
            <p className="text-xs sm:text-sm text-[#6B584C] mt-1">
              Tell us about your store and order requirements. You&apos;ll receive a unique inquiry
              reference ID right away.
            </p>
          </div>

          {submittedTicket ? (
            <div className="bg-white border border-[#B89352] p-7 space-y-5 text-center">
              <CheckCircle2 className="w-10 h-10 text-[#7A2331] mx-auto" />
              <div className="space-y-1">
                <p className="text-xs tracking-[0.18em] uppercase text-[#B89352]">
                  Inquiry Received
                </p>
                <h3 className="font-serif text-3xl text-[#2C1E18]">
                  Thank You, {contactName.split(' ')[0]}!
                </h3>
                <p className="text-sm text-[#6B584C] max-w-lg mx-auto">
                  Your wholesale inquiry has been logged for our Jaipur B2B desk. We typically
                  respond with our catalog and tiered rate card within 1 business day.
                </p>
              </div>
              <div className="inline-block bg-[#FAF7F2] border border-[#E6DCCE] px-5 py-2.5 text-xs">
                Reference ID:{' '}
                <strong className="font-mono text-[#7A2331]">{submittedTicket.ticketNumber}</strong>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappInquiryText)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-2 hover:bg-[#5F1924]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Follow Up on WhatsApp</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-5 py-2.5 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium hover:bg-[#F3ECE1]"
                >
                  Submit Another Inquiry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="bg-[#7A2331]/10 border border-[#7A2331] px-4 py-3 text-xs text-[#7A2331]">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Contact Person Name <span className="text-[#7A2331]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Business / Boutique Name <span className="text-[#7A2331]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Royal Heritage Boutique"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Business Email <span className="text-[#7A2331]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="buyer@yourbusiness.com"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Phone / WhatsApp Number <span className="text-[#7A2331]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+91 98XXX XXXXX"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">Business Type</label>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2.5 text-xs text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  >
                    {BUSINESS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    City &amp; State / Country <span className="text-[#7A2331]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Mumbai, Maharashtra"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-xs text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.slice(0, 20))}
                    placeholder="22AAAAA0000A1Z5"
                    className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-xs text-[#2C1E18] uppercase focus:outline-none focus:border-[#7A2331]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Estimated Order Quantity
                  </label>
                  <select
                    value={quantityRange}
                    onChange={(e) => setQuantityRange(e.target.value)}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2.5 text-xs text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  >
                    {QUANTITY_RANGES.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#2C1E18]">Delivery Timeline</label>
                  <select
                    value={timeline}
                    onChange={(e) => setTimeline(e.target.value)}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2.5 text-xs text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                  >
                    {TIMELINE_OPTIONS.map((tm) => (
                      <option key={tm} value={tm}>
                        {tm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#2C1E18]">
                  Product Categories of Interest <span className="text-[#7A2331]">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PRODUCT_INTEREST_OPTIONS.map((option) => {
                    const checked = selectedProducts.includes(option);
                    return (
                      <label
                        key={option}
                        className={`flex items-start gap-2.5 p-3 border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#7A2331]/5 border-[#7A2331] text-[#2C1E18]'
                            : 'bg-white border-[#E6DCCE] text-[#6B584C] hover:border-[#B89352]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProductInterest(option)}
                          className="accent-[#7A2331] mt-0.5 shrink-0"
                        />
                        <span>{option}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#2C1E18]">
                  Specific Designs, Colors, Sizes or Customization Notes
                </label>
                <textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value.slice(0, 1500))}
                  placeholder="Share preferred fabrics (Chanderi, Banarasi, Chikankari), color palettes, Kids' age range breakdown, or custom branding needs..."
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <p className="text-[11px] text-[#6B584C]">
                  Your details are shared only with the StylesIndia wholesale team.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase hover:bg-[#5F1924] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Submitting Inquiry...' : 'Submit Bulk Order Inquiry'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Direct Wholesale Contact Card */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-5">
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#B89352] mb-1">
                Direct Trade Desk
              </p>
              <h3 className="font-serif text-2xl text-[#2C1E18]">Speak With Our B2B Team</h3>
            </div>

            <div className="space-y-4 text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#B89352] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-[#2C1E18]">Wholesale Email</p>
                  <a href={`mailto:${email}?subject=Wholesale%20%26%20Bulk%20Order%20Inquiry`} className="text-[#6B584C] hover:text-[#7A2331]">
                    {email}
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#B89352] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-[#2C1E18]">Phone / WhatsApp</p>
                  <a href={`tel:${phone}`} className="text-[#6B584C] hover:text-[#7A2331]">
                    {phone}
                  </a>
                  {hours && <p className="text-[11px] text-[#6B584C] mt-0.5">{hours}</p>}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#B89352] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-[#2C1E18]">{storeTitle}</p>
                  <p className="text-[#6B584C] whitespace-pre-line">{storeAddress}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#B89352] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-[#2C1E18]">Registered Entity</p>
                  <p className="text-[#6B584C]">
                    {siteSettings.businessName || 'StylesIndia Couture Private Limited'}
                  </p>
                </div>
              </div>
            </div>

            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappInquiryText)}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 bg-[#2C1E18] text-[#FAF7F2] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[#7A2331] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>
            )}
          </div>

          <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-6 space-y-3">
            <h3 className="font-serif text-xl text-[#2C1E18]">Want to Inspect Our Catalog First?</h3>
            <p className="text-xs text-[#6B584C] leading-relaxed">
              Browse our retail collection to explore embroidery detailing, Chanderi and Banarasi
              fabric finishes, and Kids&apos; Jodhpuri silhouettes before placing a bulk request.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('/women')}
                className="px-3.5 py-2 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331]"
              >
                Women&apos;s Suits
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/kids')}
                className="px-3.5 py-2 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331]"
              >
                Kids&apos; Jodhpuri
              </button>
            </div>
          </div>
        </aside>
      </section>
    </div>
  );
};
