import React, { useState } from 'react';
import {
  ChevronDown,
  Edit3,
  Heart,
  Menu,
  Search,
  Shield,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/recommendations';
import { PromoMarquee, PromoTickerItem } from './AtelierMotion';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentPath, onNavigate }) => {
  const {
    user,
    isAdmin,
    cart,
    wishlist,
    coupons,
    siteSettings,
    setCartDrawerOpen,
    notify,
  } = useStore();

  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistCount = wishlist.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    if (q) {
      onNavigate(`/shop?q=${encodeURIComponent(q)}`);
    } else {
      onNavigate('/shop');
    }
  };

  const navGo = (path: string) => {
    setCollectionsOpen(false);
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  const promoItems: PromoTickerItem[] = [
    ...(siteSettings.announcementText
      ? [{ id: 'announce', text: siteSettings.announcementText }]
      : []),
    ...coupons
      .filter((c) => c.isActive)
      .slice(0, 3)
      .map((c) => ({
        id: `cpn-${c.id}`,
        text:
          c.discountType === 'PERCENT'
            ? `Get ${c.discountValue}% off orders above ${formatINR(c.minOrderValue)} with code`
            : `Save ${formatINR(c.discountValue)} on orders above ${formatINR(c.minOrderValue)} with code`,
        code: c.code,
      })),
    {
      id: 'ship',
      text: `Complimentary Insured Shipping on orders above ${formatINR(siteSettings.freeShippingThreshold || 4999)}`,
    },
    { id: 'wholesale', text: 'Wholesale & Bulk Orders Open — GST Invoicing Available' },
  ];

  const handleCopyPromoCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Promo code "${code}" copied! Apply it at checkout.`, 'success');
    } catch {
      notify(`Use promo code "${code}" at checkout.`, 'info');
    }
  };

  return (
    <div className="sticky top-0 z-40">
      {/* Slim dismissible right-to-left sliding promo ticker */}
      {!announcementDismissed && promoItems.length > 0 && (
        <div className="bg-[#2C1E18] text-[#FAF7F2] text-xs h-9 flex items-center relative border-b border-[#B89352]/25">
          <PromoMarquee items={promoItems} onCopyCode={(code) => void handleCopyPromoCode(code)} />
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-0 top-0 bottom-0 px-3 bg-gradient-to-l from-[#2C1E18] via-[#2C1E18] to-transparent text-[#E6DCCE] hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Single-Row Top Bar */}
      <header className="bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6DCCE]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden w-10 h-10 -ml-2 flex items-center justify-center text-[#2C1E18]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => navGo('/')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
              aria-label="StylesIndia Home"
            >
              <span className="w-11 h-11 rounded-full overflow-hidden shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/assets/aistudio/stylesindia_80468ad8.png"
                  alt="StylesIndia logo"
                  className="w-full h-full object-contain scale-[1.38] mix-blend-multiply"
                />
              </span>
              <span className="font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-[#2C1E18]">
                StylesIndia
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm text-[#6B584C]" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => navGo('/')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath === '/'
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => navGo('/shop')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath.startsWith('/shop')
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Shop All
            </button>

            {/* Collections Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCollectionsOpen(true)}
              onMouseLeave={() => setCollectionsOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCollectionsOpen((v) => !v)}
                className={`whitespace-nowrap shrink-0 py-1 flex items-center gap-1 border-b transition-colors ${
                  currentPath === '/women' || currentPath === '/kids' || currentPath === '/new-arrivals'
                    ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                    : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
                }`}
              >
                <span>Collections</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {collectionsOpen && (
                <div className="absolute left-0 top-full pt-2 w-64 z-50">
                  <div className="bg-[#FAF7F2] border border-[#E6DCCE] shadow-sm py-2">
                    <button
                      type="button"
                      onClick={() => navGo('/women')}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3ECE1] transition-colors"
                    >
                      <span className="block text-sm font-medium text-[#2C1E18]">Women’s Collection</span>
                      <span className="block text-xs text-[#6B584C]">Unstitched Embroidered Suits</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navGo('/kids')}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3ECE1] transition-colors"
                    >
                      <span className="block text-sm font-medium text-[#2C1E18]">Kids’ Collection</span>
                      <span className="block text-xs text-[#6B584C]">Tailored Royal Jodhpuri Suits</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navGo('/new-arrivals')}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F3ECE1] transition-colors border-t border-[#E6DCCE]/70"
                    >
                      <span className="block text-sm font-medium text-[#2C1E18]">New Arrivals</span>
                      <span className="block text-xs text-[#6B584C]">Latest Atelier Releases</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navGo('/style-profile')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath === '/style-profile'
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Style Quiz
            </button>

            <button
              type="button"
              onClick={() => navGo('/blog')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath.startsWith('/blog')
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Blog
            </button>

            <button
              type="button"
              onClick={() => navGo('/wholesale')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath === '/wholesale'
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Wholesale
            </button>

            <button
              type="button"
              onClick={() => navGo('/about')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath === '/about'
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              About Us
            </button>

            <button
              type="button"
              onClick={() => navGo('/contact')}
              className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                currentPath === '/contact'
                  ? 'text-[#2C1E18] font-medium border-[#7A2331]'
                  : 'border-transparent hover:text-[#2C1E18] hover:border-[#B89352]'
              }`}
            >
              Contact Us
            </button>
          </nav>

          {/* Zone 3: Functional Shopping Utilities */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search catalog"
              className="w-10 h-10 flex items-center justify-center text-[#2C1E18] hover:text-[#7A2331] transition-colors"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => navGo('/wishlist')}
              aria-label="Wishlist"
              className="h-10 px-2 flex items-center gap-1 text-[#2C1E18] hover:text-[#7A2331] transition-colors"
            >
              <Heart className="w-[18px] h-[18px]" />
              {wishlistCount > 0 && (
                <span className="text-xs font-medium tabular-nums text-[#7A2331]">{wishlistCount}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navGo('/account')}
              aria-label="My Account"
              className="h-10 px-2 flex items-center gap-1.5 text-[#2C1E18] hover:text-[#7A2331] transition-colors"
            >
              <User className="w-[18px] h-[18px]" />
              <span className="hidden xl:inline text-xs font-medium whitespace-nowrap">
                {user ? user.displayName?.split(' ')[0] || 'Account' : 'Account'}
              </span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => navGo('/edit-content')}
                  aria-label="Edit Content"
                  className="hidden xl:flex h-10 px-2.5 items-center gap-1.5 text-xs font-medium text-[#2C1E18] hover:text-[#7A2331] transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Content</span>
                </button>
                <button
                  type="button"
                  onClick={() => navGo('/admin')}
                  aria-label="Admin Dashboard"
                  className="hidden sm:flex h-10 px-2.5 items-center gap-1.5 text-xs font-medium text-[#7A2331] hover:text-[#5F1924] transition-colors whitespace-nowrap"
                >
                  <Shield className="w-4 h-4" />
                  <span>Admin</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Open shopping bag"
              className="h-10 px-3 bg-[#7A2331] text-white text-xs font-medium flex items-center gap-2 hover:bg-[#5F1924] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E6DCCE] bg-[#F3ECE1]/60 px-4 py-3">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-2xl mx-auto flex items-center gap-2"
            >
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Chanderi suits, Banarasi silk, Kids' Jodhpuri, maroon, zardozi..."
                className="flex-1 bg-white border border-[#E6DCCE] px-4 py-2.5 text-sm text-[#2C1E18] placeholder:text-[#6B584C]/70"
                autoFocus
              />
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors whitespace-nowrap"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2.5 text-[#6B584C] hover:text-[#2C1E18]"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E6DCCE] bg-[#FAF7F2] px-6 py-5 space-y-4">
            <div className="grid grid-cols-1 gap-2.5 text-sm">
              {[
                { label: 'Home', path: '/' },
                { label: 'Shop All', path: '/shop' },
                { label: "Women's Collection (Unstitched Suits)", path: '/women' },
                { label: "Kids' Collection (Jodhpuri Suits)", path: '/kids' },
                { label: 'New Arrivals', path: '/new-arrivals' },
                { label: 'My Style Profile & Quiz', path: '/style-profile' },
                { label: 'Blog & Styling Journal', path: '/blog' },
                { label: 'Wholesale & Bulk Orders', path: '/wholesale' },
                { label: 'Track Order', path: '/track-order' },
                { label: 'My Orders', path: '/orders' },
                { label: 'About Us', path: '/about' },
                { label: 'Contact Us', path: '/contact' },
                { label: 'Customer Support', path: '/support' },
              ].map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navGo(link.path)}
                  className="text-left py-2 border-b border-[#E6DCCE]/60 text-[#2C1E18] hover:text-[#7A2331]"
                >
                  {link.label}
                </button>
              ))}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => navGo('/edit-content')}
                    className="text-left py-2 border-b border-[#E6DCCE]/60 font-medium text-[#7A2331]"
                  >
                    Edit Page Content
                  </button>
                  <button
                    type="button"
                    onClick={() => navGo('/admin')}
                    className="text-left py-2 font-medium text-[#7A2331]"
                  >
                    Admin Dashboard
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
