import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ATELIER_EASE } from './components/AtelierMotion';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AssistantAndSupportWidgets } from './components/AssistantAndSupportWidgets';
import { VirtualTryOnWidget } from './components/VirtualTryOnModal';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StyleProfilePage } from './pages/StyleProfilePage';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartCheckoutPages';
import { AccountPage, OrdersPage, TrackOrderPage, WishlistPage } from './pages/AccountOrdersPages';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { EditContentPage } from './pages/EditContentPage';
import { BlogDetailPage, BlogHomePage } from './pages/BlogPages';
import { WholesalePage } from './pages/WholesalePage';
import {
  AboutUsPage,
  ContactUsPage,
  CustomerSupportPage,
  FaqPage,
  PolicyPage,
} from './pages/InfoAndPolicyPages';
import { Order } from './types/store';

function parseHashRoute(): { path: string; params: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [pathname, search] = raw.split('?');
  return {
    path: pathname.startsWith('/') ? pathname : `/${pathname}`,
    params: new URLSearchParams(search || ''),
  };
}

function ToastContainer() {
  const { toasts, dismissToast } = useStore();

  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 40, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 30, scale: 0.96 }}
            transition={{ duration: 0.28, ease: ATELIER_EASE }}
            className={`pointer-events-auto px-4 py-3 border shadow-lg text-xs flex items-center justify-between gap-3 ${
              t.type === 'error'
                ? 'bg-[#7A2331] text-white border-[#5F1924]'
                : 'bg-[#2C1E18] text-[#FAF7F2] border-[#B89352]/40'
            }`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-75 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function StylesIndiaShell() {
  const [route, setRoute] = useState(() => parseHashRoute());
  const [checkoutCoupon, setCheckoutCoupon] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const clean = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    window.location.hash = `#${clean}`;
    setRoute(parseHashRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Sync dynamic document title for SEO
  useEffect(() => {
    const titleMap: Record<string, string> = {
      '/': "StylesIndia — Discover Your Style. Wear Your Elegance.",
      '/shop': 'Shop All Ethnic Wear — StylesIndia',
      '/women': "Women's Unstitched Embroidered Suits — StylesIndia",
      '/kids': "Kids' Royal Jodhpuri Suits — StylesIndia",
      '/new-arrivals': 'New Arrivals — StylesIndia',
      '/style-profile': 'My Style Profile & Style Quiz — StylesIndia',
      '/account': 'My Account — StylesIndia',
      '/cart': 'Shopping Cart — StylesIndia',
      '/checkout': 'Secure Checkout — StylesIndia',
      '/order-confirmation': 'Order Confirmation — StylesIndia',
      '/orders': 'My Orders — StylesIndia',
      '/track-order': 'Track Your Order — StylesIndia',
      '/wishlist': 'My Wishlist — StylesIndia',
      '/support': 'Customer Support — StylesIndia',
      '/about': 'About Us — StylesIndia',
      '/contact': 'Contact Us — StylesIndia',
      '/faqs': 'FAQs — StylesIndia',
      '/privacy-policy': 'Privacy Policy — StylesIndia',
      '/terms': 'Terms & Conditions — StylesIndia',
      '/return-refund-policy': 'Return & Refund Policy — StylesIndia',
      '/shipping-policy': 'Shipping Policy — StylesIndia',
      '/cookie-policy': 'Cookie Policy — StylesIndia',
      '/blog': 'The StylesIndia Journal — Ethnic Fashion Trends & Guides',
      '/wholesale': 'Wholesale & Bulk Orders — StylesIndia B2B Partnerships',
      '/edit-content': 'Edit Page Content — StylesIndia',
      '/admin': 'Admin Dashboard — StylesIndia',
    };
    if (route.path.startsWith('/blog/')) {
      return;
    }
    document.title =
      titleMap[route.path] ||
      (route.path.startsWith('/product/')
        ? 'Product Details — StylesIndia'
        : 'StylesIndia — Luxury Indian Ethnic Wear');
  }, [route.path]);

  const pageContent = useMemo(() => {
    const { path, params } = route;

    if (path === '/' || path === '') return <HomePage onNavigate={navigate} />;
    if (path === '/shop') {
      return (
        <CatalogPage
          mode="all"
          initialQuery={params.get('q') || ''}
          initialCategory={params.get('category') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/women') return <CatalogPage mode="women" onNavigate={navigate} />;
    if (path === '/kids') return <CatalogPage mode="kids" onNavigate={navigate} />;
    if (path === '/new-arrivals') return <CatalogPage mode="new" onNavigate={navigate} />;
    if (path.startsWith('/product/')) {
      const slug = decodeURIComponent(path.replace('/product/', ''));
      return <ProductDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (path === '/style-profile') return <StyleProfilePage onNavigate={navigate} />;
    if (path === '/cart') {
      return (
        <CartPage
          onNavigate={navigate}
          onApplyCouponForCheckout={(code) => setCheckoutCoupon(code)}
        />
      );
    }
    if (path === '/checkout') {
      return (
        <CheckoutPage
          onNavigate={navigate}
          initialCouponCode={checkoutCoupon}
          onOrderCreated={(ord) => setConfirmedOrder(ord)}
        />
      );
    }
    if (path === '/order-confirmation') {
      return <OrderConfirmationPage order={confirmedOrder} onNavigate={navigate} />;
    }
    if (path === '/account') return <AccountPage onNavigate={navigate} />;
    if (path === '/orders') return <OrdersPage onNavigate={navigate} />;
    if (path === '/track-order') {
      return <TrackOrderPage initialOrderNum={params.get('order') || ''} onNavigate={navigate} />;
    }
    if (path === '/wishlist') return <WishlistPage onNavigate={navigate} />;
    if (path === '/about') return <AboutUsPage onNavigate={navigate} />;
    if (path === '/contact') return <ContactUsPage onNavigate={navigate} />;
    if (path === '/support') return <CustomerSupportPage />;
    if (path === '/faqs') return <FaqPage onNavigate={navigate} />;
    if (path === '/privacy-policy') return <PolicyPage slug="privacy" onNavigate={navigate} />;
    if (path === '/terms') return <PolicyPage slug="terms" onNavigate={navigate} />;
    if (path === '/return-refund-policy') return <PolicyPage slug="returns" onNavigate={navigate} />;
    if (path === '/shipping-policy') return <PolicyPage slug="shipping" onNavigate={navigate} />;
    if (path === '/cookie-policy') return <PolicyPage slug="cookies" onNavigate={navigate} />;
    if (path === '/blog') {
      return (
        <BlogHomePage
          initialQuery={params.get('q') || ''}
          initialCategory={params.get('category') || ''}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/blog/')) {
      const slug = decodeURIComponent(path.replace('/blog/', ''));
      return <BlogDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (path === '/wholesale') return <WholesalePage onNavigate={navigate} />;
    if (path === '/edit-content') {
      return (
        <EditContentPage
          onNavigate={navigate}
          initialPage={params.get('page') || undefined}
        />
      );
    }
    if (path === '/admin') {
      return (
        <AdminDashboardPage
          onNavigate={navigate}
          initialTab={params.get('tab') || undefined}
          initialEditId={params.get('edit') || undefined}
        />
      );
    }

    return <HomePage onNavigate={navigate} />;
  }, [route, navigate, checkoutCoupon, confirmedOrder]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C1E18]">
      <Header currentPath={route.path} onNavigate={navigate} />
      <ToastContainer />
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route.path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: ATELIER_EASE }}
          >
            {pageContent}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer onNavigate={navigate} />
      <CartDrawer onNavigate={navigate} />
      <VirtualTryOnWidget />
      <AssistantAndSupportWidgets />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <StoreProvider>
          <StylesIndiaShell />
        </StoreProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
