import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ATELIER_EASE } from './components/AtelierMotion';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AssistantAndSupportWidgets } from './components/AssistantAndSupportWidgets';
import { AutoSeoManager } from './components/AutoSeoManager';
import { HomePage } from './pages/HomePage';
import { Order } from './types/store';

// Code-split secondary routes so mobile/tablet visitors download only the homepage bundle initially
const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const StyleProfilePage = lazy(() =>
  import('./pages/StyleProfilePage').then((m) => ({ default: m.StyleProfilePage }))
);
const CartPage = lazy(() =>
  import('./pages/CartCheckoutPages').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/CartCheckoutPages').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = lazy(() =>
  import('./pages/CartCheckoutPages').then((m) => ({ default: m.OrderConfirmationPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountOrdersPages').then((m) => ({ default: m.AccountPage }))
);
const OrdersPage = lazy(() =>
  import('./pages/AccountOrdersPages').then((m) => ({ default: m.OrdersPage }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/AccountOrdersPages').then((m) => ({ default: m.TrackOrderPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/AccountOrdersPages').then((m) => ({ default: m.WishlistPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const EditContentPage = lazy(() =>
  import('./pages/EditContentPage').then((m) => ({ default: m.EditContentPage }))
);
const BlogHomePage = lazy(() =>
  import('./pages/BlogPages').then((m) => ({ default: m.BlogHomePage }))
);
const BlogDetailPage = lazy(() =>
  import('./pages/BlogPages').then((m) => ({ default: m.BlogDetailPage }))
);
const WholesalePage = lazy(() =>
  import('./pages/WholesalePage').then((m) => ({ default: m.WholesalePage }))
);
const AboutUsPage = lazy(() =>
  import('./pages/InfoAndPolicyPages').then((m) => ({ default: m.AboutUsPage }))
);
const ContactUsPage = lazy(() =>
  import('./pages/InfoAndPolicyPages').then((m) => ({ default: m.ContactUsPage }))
);
const CustomerSupportPage = lazy(() =>
  import('./pages/InfoAndPolicyPages').then((m) => ({ default: m.CustomerSupportPage }))
);
const FaqPage = lazy(() =>
  import('./pages/InfoAndPolicyPages').then((m) => ({ default: m.FaqPage }))
);
const PolicyPage = lazy(() =>
  import('./pages/InfoAndPolicyPages').then((m) => ({ default: m.PolicyPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      className="min-h-[55vh] flex flex-col items-center justify-center bg-[#FAF7F2] text-[#6B584C] gap-3"
      role="status"
      aria-live="polite"
    >
      <span className="w-6 h-6 rounded-full border-2 border-[#E6DCCE] border-t-[#7A2331] animate-spin" />
      <span className="text-xs tracking-[0.18em] uppercase">Loading...</span>
    </div>
  );
}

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

  // Dynamic SEO metadata, canonical URLs, OG/Twitter tags & JSON-LD handled by <AutoSeoManager />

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
      <AutoSeoManager path={route.path} params={route.params} />
      <Header currentPath={route.path} onNavigate={navigate} />
      <ToastContainer />
      <main className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route.path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: ATELIER_EASE }}
          >
            <Suspense fallback={<RouteLoadingFallback />}>
              {pageContent}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer onNavigate={navigate} />
      <CartDrawer onNavigate={navigate} />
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
