import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Edit3 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { CUSTOMER_TESTIMONIALS, HERO_BANNER_IMAGE } from '../data/seedCatalog';
import { getPersonalizedRecommendations } from '../utils/recommendations';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { PromoDiscountPopup } from '../components/PromoDiscountPopup';
import {
  ATELIER_EASE,
  CraftMarquee,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
  TrustMarquee,
} from '../components/AtelierMotion';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

type ShowcaseTab = 'trending' | 'new' | 'bestsellers';

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const {
    products,
    categories,
    isAdmin,
    siteSettings,
    pageContent,
    promoPopup,
    styleProfile,
    cart,
    wishlist,
    recentlyViewedIds,
    subscribeNewsletter,
  } = useStore();
  const homeContent = pageContent.home;
  const homeExtras = homeContent.extras || {};

  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('trending');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSent, setNewsletterSent] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);

  const showcasedProducts = useMemo(() => {
    if (showcaseTab === 'trending') return products.filter((p) => p.isTrending).slice(0, 4);
    if (showcaseTab === 'new') return products.filter((p) => p.isNewArrival).slice(0, 4);
    return products.filter((p) => p.isBestSeller).slice(0, 4);
  }, [products, showcaseTab]);

  const recommendations = useMemo(
    () =>
      getPersonalizedRecommendations({
        products,
        profile: styleProfile,
        cartItems: cart,
        wishlistItems: wishlist,
        recentlyViewedIds,
        boostCategorySlug: siteSettings.recommendationBoostCategory,
        limit: 4,
      }),
    [products, styleProfile, cart, wishlist, recentlyViewedIds, siteSettings.recommendationBoostCategory]
  );

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) return;
    setNewsletterLoading(true);
    try {
      await subscribeNewsletter(newsletterEmail);
      setNewsletterSent(true);
      setNewsletterEmail('');
    } finally {
      setNewsletterLoading(false);
    }
  };

  return (
    <div>
      {/* 1. Editorial Hero Banner */}
      <section className="relative w-full min-h-[540px] lg:min-h-[640px] flex items-end overflow-hidden bg-[#2C1E18]">
        <SmartImage
          src={homeContent.images?.[0] || HERO_BANNER_IMAGE}
          alt={
            homeExtras.heroImageAlt ||
            'StylesIndia heritage ethnic wear campaign featuring ivory Chanderi silk unstitched suit and royal maroon kids Jodhpuri suit'
          }
          fallbackTitle="StylesIndia Couture"
          className="absolute inset-0 w-full h-full object-cover object-center atelier-hero-zoom"
          loading="eager"
          decoding="sync"
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1F1410]/90 via-[#2C1E18]/45 to-[#2C1E18]/15" />

        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/edit-content?page=home')}
              className="mb-4 px-3.5 py-1.5 bg-[#FAF7F2]/95 text-[#2C1E18] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-white transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#7A2331]" />
              <span>Edit Content</span>
            </button>
          )}
          <div className="max-w-2xl">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05, ease: ATELIER_EASE }}
              className="text-xs tracking-[0.22em] text-[#E6DCCE] mb-3"
            >
              {siteSettings.heroEyebrow || 'Jaipur · Varanasi · Lucknow Atelier'}
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.14, ease: ATELIER_EASE }}
              className="font-serif text-4xl sm:text-5xl lg:text-[60px] leading-[1.08] font-medium text-[#FAF7F2] mb-5"
            >
              {siteSettings.heroHeadline}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.68, delay: 0.24, ease: ATELIER_EASE }}
              className="text-sm sm:text-base text-[#F3ECE1]/90 leading-relaxed mb-8 max-w-xl"
            >
              {siteSettings.heroSubheadline}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.64, delay: 0.34, ease: ATELIER_EASE }}
              className="flex flex-wrap items-center gap-4"
            >
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="atelier-cta-sheen px-7 py-3.5 bg-[#7A2331] text-white text-sm font-medium tracking-wide hover:bg-[#5F1924] transition-colors inline-flex items-center gap-2 whitespace-nowrap group"
              >
                <span>{homeContent.primaryCtaLabel || 'Shop Now'}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/style-profile')}
                className="px-6 py-3.5 bg-[#FAF7F2]/95 text-[#2C1E18] text-sm font-medium tracking-wide hover:bg-white transition-colors whitespace-nowrap"
              >
                {styleProfile?.quizCompleted ? 'View My Style Profile' : 'Take the Style Quiz'}
              </button>
            </motion.div>
          </div>
        </div>
      </section>

      <CraftMarquee />

      {/* 2. Featured Product Categories */}
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">
              {homeExtras.categoriesEyebrow || 'Signature Collections'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">
              {homeExtras.categoriesHeadline || 'Crafted for Every Family Celebration'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="text-sm font-medium text-[#7A2331] hover:text-[#5F1924] inline-flex items-center gap-1.5 self-start md:self-auto whitespace-nowrap group"
          >
            <span>Explore Full Catalog</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </ScrollReveal>

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch" stagger={0.12}>
          {categories.filter((c) => c.isActive).slice(0, 2).map((cat) => {
            const targetPath =
              cat.slug === 'kids-jodhpuri-suits'
                ? '/kids'
                : cat.slug === 'ladies-unstitched-suits'
                ? '/women'
                : `/shop?category=${cat.slug}`;
            const count = products.filter((p) => p.categorySlug === cat.slug).length;

            return (
              <StaggerItem key={cat.id}>
                <div className="group h-full bg-[#FBF9F5] border border-[#E6DCCE] grid grid-cols-1 sm:grid-cols-12 overflow-hidden transition-shadow duration-500 hover:shadow-[0_18px_40px_-24px_rgba(44,30,24,0.38)]">
                  <div className="sm:col-span-5 aspect-[4/5] sm:aspect-auto bg-[#F3ECE1] overflow-hidden">
                    <SmartImage
                      src={cat.heroImage}
                      alt={cat.name}
                      fallbackTitle={cat.name}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                    />
                  </div>
                  <div className="sm:col-span-7 p-7 flex flex-col justify-between gap-6">
                    <div>
                      <p className="text-xs text-[#6B584C] mb-2 tabular-nums">
                        {count} Curated Ensembles
                      </p>
                      <h3 className="font-serif text-2xl sm:text-3xl text-[#2C1E18] mb-3 leading-snug">
                        {cat.name}
                      </h3>
                      <p className="text-sm text-[#6B584C] leading-relaxed">{cat.description}</p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => onNavigate(targetPath)}
                        className="atelier-cta-sheen px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium tracking-wide hover:bg-[#5F1924] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <span>Explore Collection</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>

      {/* 3. Curated Showcase (Trending · New Arrivals · Best Sellers) */}
      <section className="atelier-defer-section bg-[#F3ECE1]/60 border-y border-[#E6DCCE]/80 py-16 lg:py-20">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">
                {homeExtras.showcaseEyebrow || 'Atelier Edit'}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">
                {homeExtras.showcaseHeadline || 'Most Sought-After Pieces'}
              </h2>
            </div>

            <div className="inline-flex items-center bg-[#FAF7F2] border border-[#E6DCCE] p-1 self-start sm:self-auto">
              {[
                { key: 'trending' as const, label: 'Trending' },
                { key: 'new' as const, label: 'New Arrivals' },
                { key: 'bestsellers' as const, label: 'Best Sellers' },
              ].map((tab) => {
                const active = showcaseTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setShowcaseTab(tab.key)}
                    className={`relative px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      active ? 'text-white' : 'text-[#6B584C] hover:text-[#2C1E18]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="showcase-tab-pill"
                        transition={{ duration: 0.3, ease: ATELIER_EASE }}
                        className="absolute inset-0 bg-[#7A2331]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </ScrollReveal>

          <AnimatePresence mode="wait">
            <motion.div
              key={showcaseTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: ATELIER_EASE }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
            >
              {showcasedProducts.map((product) => (
                <ProductCard key={product.id} product={product} onNavigate={onNavigate} />
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 4. Personalized Recommendations ("Picked for Your Style") */}
      <section className="atelier-defer-section max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">
              {styleProfile?.quizCompleted
                ? 'Personalized to Your Style Profile'
                : homeExtras.recsEyebrow || 'Tailored Curation'}
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">
              {homeExtras.recsHeadline || 'Picked for Your Style'}
            </h2>
            <p className="text-sm text-[#6B584C] mt-2 max-w-2xl">
              {styleProfile?.quizCompleted
                ? `Curated around your preferences for ${styleProfile.preferredCategory || 'ethnic wear'}, ${styleProfile.preferredColors.slice(0, 2).join(' & ') || 'heritage hues'}, and ${styleProfile.occasionPreferences.slice(0, 2).join(' & ') || 'festive occasions'}.`
                : 'Take our two-minute Style Quiz to receive personalized unstitched fabric, color palette, budget, and family-coordination recommendations.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/style-profile')}
            className="px-5 py-2.5 border border-[#7A2331] text-[#7A2331] text-xs font-medium hover:bg-[#7A2331] hover:text-white transition-colors self-start md:self-auto whitespace-nowrap"
          >
            {styleProfile?.quizCompleted ? 'Refine Style Profile' : 'Personalize My Picks'}
          </button>
        </ScrollReveal>

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" stagger={0.07}>
          {recommendations.map((rec) => (
            <StaggerItem key={rec.product.id}>
              <ProductCard
                product={rec.product}
                onNavigate={onNavigate}
                recommendationReason={rec.reason}
                isComplementary={rec.isComplementary}
              />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </section>

      <TrustMarquee />

      {/* 5. Customer Testimonials & Newsletter */}
      <section className="atelier-defer-section bg-[#F3ECE1]/70 border-t border-[#E6DCCE]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <ScrollReveal className="mb-12">
            <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Verified Patrons</p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">
              Stories from Our Community
            </h2>
          </ScrollReveal>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16" stagger={0.1}>
            {CUSTOMER_TESTIMONIALS.map((item) => (
              <StaggerItem key={item.id}>
                <blockquote className="h-full bg-[#FAF7F2] border border-[#E6DCCE] p-7 flex flex-col justify-between gap-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#B89352]">
                  <p className="text-sm text-[#2C1E18] leading-relaxed">“{item.quote}”</p>
                  <footer className="border-t border-[#E6DCCE]/70 pt-4">
                    <p className="font-serif text-lg text-[#2C1E18]">{item.name}</p>
                    <p className="text-xs text-[#6B584C]">{item.role}</p>
                    <p className="text-xs text-[#B89352] mt-1">{item.product}</p>
                  </footer>
                </blockquote>
              </StaggerItem>
            ))}
          </StaggerGrid>

          {/* Newsletter Subscription */}
          <ScrollReveal>
          <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl">
              <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">
                {homeExtras.newsletterEyebrow || 'The StylesIndia Journal'}
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#2C1E18] mb-2">
                {homeExtras.newsletterHeadline || 'Receive Seasonal Loom Previews & Private Invitations'}
              </h3>
              <p className="text-sm text-[#6B584C]">
                {homeExtras.newsletterSubheadline ||
                  'Be the first to view limited-run Chanderi weaves, festive Kids’ Jodhpuri edits, and subscriber-only offers.'}
              </p>
            </div>

            {newsletterSent ? (
              <div className="flex items-center gap-2 text-sm text-[#2C1E18] font-medium">
                <Check className="w-4 h-4 text-[#7A2331]" />
                <span>You are subscribed to the StylesIndia Journal.</span>
              </div>
            ) : (
              <form
                onSubmit={handleNewsletter}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="bg-white border border-[#E6DCCE] px-4 py-3 text-sm text-[#2C1E18] min-w-[260px]"
                />
                <button
                  type="submit"
                  disabled={newsletterLoading}
                  className="px-6 py-3 bg-[#7A2331] text-white text-sm font-medium hover:bg-[#5F1924] transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  {newsletterLoading ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
            )}
          </div>
          </ScrollReveal>
        </div>
      </section>

      <PromoDiscountPopup config={promoPopup} onNavigate={onNavigate} />
    </div>
  );
};
