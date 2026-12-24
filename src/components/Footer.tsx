import React from 'react';
import { Edit3 } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const { siteSettings, isAdmin } = useStore();
  const email = siteSettings.contactEmail || 'care@stylesindia.in';
  const phone = siteSettings.contactPhone || '+91 141 402 8890';
  const address =
    siteSettings.storeAddress || '42 Johari Heritage Arcade, C-Scheme, Jaipur, Rajasthan 302001';
  const tagline =
    siteSettings.footerTagline ||
    'Discover Your Style. Wear Your Elegance. Artisanal Ladies’ Unstitched Embroidered Suits and tailored Kids’ Jodhpuri Suits crafted across Jaipur, Varanasi, and Lucknow.';
  const businessName = siteSettings.businessName || 'StylesIndia Couture Private Limited';
  const ig = siteSettings.instagramUrl || 'https://instagram.com';
  const pin = siteSettings.pinterestUrl || 'https://pinterest.com';
  const fb = siteSettings.facebookUrl || 'https://facebook.com';

  return (
    <footer className="bg-[#2C1E18] text-[#E6DCCE] border-t border-[#B89352]/25 mt-20">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#E6DCCE]/15">
          {/* Column 1: Brand & Heritage */}
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-3.5 text-left group"
              aria-label="StylesIndia Home"
            >
              <span className="w-16 h-16 rounded-full bg-[#FAF7F2] border border-[#B89352]/70 overflow-hidden shrink-0 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/assets/aistudio/stylesindia_80468ad8.png"
                  alt="StylesIndia logo"
                  className="w-full h-full object-contain scale-[1.32] mix-blend-multiply"
                />
              </span>
              <div>
                <h2 className="font-serif text-3xl text-[#FAF7F2] leading-none">StylesIndia</h2>
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#B89352] mt-1.5">
                  World of Style &amp; Fashion
                </p>
              </div>
            </button>
            <p className="text-sm text-[#E6DCCE]/80 leading-relaxed">{tagline}</p>
            <div className="space-y-1 text-xs text-[#E6DCCE]/75">
              <p>{address}</p>
              <p className="text-[#B89352]">
                <a href={`mailto:${email}`} className="underline hover:text-white">
                  {email}
                </a>
                {phone ? ` · ${phone}` : ''}
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin?tab=settings')}
                className="px-3 py-1.5 border border-[#B89352]/50 text-[#FAF7F2] text-xs inline-flex items-center gap-1.5 hover:bg-[#B89352] hover:text-[#2C1E18] transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Content &amp; Address</span>
              </button>
            )}
          </div>

          {/* Column 2: Collections & Account */}
          <div>
            <h3 className="font-serif text-lg text-[#FAF7F2] mb-4">Atelier Collections</h3>
            <ul className="space-y-2.5 text-sm text-[#E6DCCE]/80">
              <li>
                <button type="button" onClick={() => onNavigate('/shop')} className="hover:text-white transition-colors">
                  Shop All
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/women')} className="hover:text-white transition-colors">
                  Ladies’ Unstitched Suits
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/kids')} className="hover:text-white transition-colors">
                  Kids’ Jodhpuri Suits
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/new-arrivals')} className="hover:text-white transition-colors">
                  New Arrivals
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/style-profile')} className="hover:text-white transition-colors">
                  My Style Profile &amp; Quiz
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/blog')} className="hover:text-white transition-colors">
                  Journal / Blog
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/wholesale')} className="hover:text-white transition-colors">
                  Wholesale &amp; Bulk Orders
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care */}
          <div>
            <h3 className="font-serif text-lg text-[#FAF7F2] mb-4">Customer Care</h3>
            <ul className="space-y-2.5 text-sm text-[#E6DCCE]/80">
              <li>
                <button type="button" onClick={() => onNavigate('/about')} className="hover:text-white transition-colors">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/contact')} className="hover:text-white transition-colors">
                  Contact Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/support')} className="hover:text-white transition-colors">
                  Customer Support
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/track-order')} className="hover:text-white transition-colors">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/faqs')} className="hover:text-white transition-colors">
                  FAQs
                </button>
              </li>
            </ul>
          </div>

          {/* Column 4: Policies & Social */}
          <div>
            <h3 className="font-serif text-lg text-[#FAF7F2] mb-4">Policies &amp; Connect</h3>
            <ul className="space-y-2.5 text-sm text-[#E6DCCE]/80">
              <li>
                <button type="button" onClick={() => onNavigate('/shipping-policy')} className="hover:text-white transition-colors">
                  Shipping Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/return-refund-policy')} className="hover:text-white transition-colors">
                  Return &amp; Refund Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/privacy-policy')} className="hover:text-white transition-colors">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/terms')} className="hover:text-white transition-colors">
                  Terms &amp; Conditions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('/cookie-policy')} className="hover:text-white transition-colors">
                  Cookie Policy
                </button>
              </li>
            </ul>
            <div className="mt-5 pt-4 border-t border-[#E6DCCE]/15 flex items-center gap-4 text-xs text-[#B89352]">
              <a href={ig} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">
                Instagram
              </a>
              <span aria-hidden="true">·</span>
              <a href={pin} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">
                Pinterest
              </a>
              <span aria-hidden="true">·</span>
              <a href={fb} target="_blank" rel="noreferrer" className="hover:text-white transition-colors">
                Facebook
              </a>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E6DCCE]/65">
          <p>© {new Date().getFullYear()} {businessName}. All rights reserved.</p>
          <p>Handcrafted Indian Ethnic Wear · Secure COD &amp; Razorpay Checkout</p>
        </div>
      </div>
    </footer>
  );
};
