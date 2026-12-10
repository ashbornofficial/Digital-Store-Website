import { useCallback, useEffect, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { CheckoutModal } from './components/CheckoutModal';
import { CustomerDashboard } from './components/CustomerDashboard';
import { InstallerWizard } from './components/InstallerWizard';
import { LiveChatWidget } from './components/LiveChatWidget';
import { StorefrontView } from './components/StorefrontView';
import type {
  CartItem,
  Order,
  PaymentGateway,
  Product,
  ProductVariant,
  PushNotification,
  ReviewItem,
  StaffRole,
} from './types';

interface BootstrapData {
  settings: {
    isInstalled: boolean;
    setupLocked?: boolean;
    storeName: string;
    tagline: string;
    supportEmail: string;
    currency: string;
    defaultTheme: 'dark' | 'light';
    seoTitle: string;
    seoDescription: string;
    announcementText: string;
    pushEnabled: boolean;
    adminPath: string;
  };
  products: Product[];
  gateways: PaymentGateway[];
  reviews: ReviewItem[];
  notifications: PushNotification[];
}

export default function App() {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = window.localStorage.getItem('kv_theme');
    return saved === 'light' ? 'light' : 'dark';
  });
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [recentGuestOrder, setRecentGuestOrder] = useState<Order | null>(null);

  // Tokens strictly held in React memory (never persisted to localStorage)
  const [customerAuth, setCustomerAuth] = useState<{ token: string; name: string; email: string } | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStaff, setAdminStaff] = useState<{ id: number; name: string; email: string; role: StaffRole } | null>(
    null
  );

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        const targetAdminPath = bootstrap?.settings.adminPath || '/admin';
        navigate(targetAdminPath);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bootstrap?.settings.adminPath, navigate]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('kv_theme', theme);
  }, [theme]);

  const loadStorefront = useCallback(async () => {
    try {
      const res = await fetch('/api/storefront/bootstrap');
      if (res.ok) {
        const data: BootstrapData = await res.json();
        setBootstrap(data);
        if (data.settings.seoTitle) {
          document.title = data.settings.seoTitle;
        }
      }
    } catch {
      // Keep previous state on transient network error
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const handleAddToCart = (
    product: Product,
    variant: ProductVariant,
    quantity: number,
    openCheckoutNow: boolean = false
  ) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.product.id === product.id && item.variant.id === variant.id
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(product.stockCount, next[idx].quantity + quantity),
        };
        return next;
      }
      return [...prev, { product, variant, quantity }];
    });
    if (openCheckoutNow) {
      setCheckoutOpen(true);
    }
  };

  const handleUpdateCartQty = (productId: number, variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId && item.variant.id === variantId) {
            const nextQty = Math.min(item.product.stockCount, item.quantity + delta);
            return { ...item, quantity: nextQty };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: number, variantId: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variant.id === variantId))
    );
  };

  const handleOrderCompleted = (order: Order) => {
    setCart([]);
    setRecentGuestOrder(order);
    loadStorefront();
  };

  const adminPath = bootstrap?.settings.adminPath || '/admin';
  const setupLocked = Boolean(bootstrap?.settings.setupLocked || bootstrap?.settings.isInstalled);
  const normalizedRoute = route.replace(/\/+$/, '') || '/';
  const isSetupRoute = normalizedRoute === '/setup';
  const isAccountRoute = normalizedRoute === '/account';
  const isAdminRoute = normalizedRoute === '/admin' || normalizedRoute === adminPath;

  useEffect(() => {
    if (isSetupRoute && setupLocked) {
      window.history.replaceState({}, '', '/');
      setRoute('/');
    }
  }, [isSetupRoute, setupLocked]);

  if (isSetupRoute && !setupLocked) {
    return (
      <InstallerWizard
        onNavigate={navigate}
        onInstalled={({ token, staff }) => {
          if (token && staff) {
            setAdminToken(token);
            setAdminStaff(staff);
          }
          loadStorefront();
        }}
      />
    );
  }

  if (isAdminRoute) {
    return (
      <AdminPanel
        token={adminToken}
        staff={adminStaff}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onAuthSuccess={(token, staff) => {
          setAdminToken(token);
          setAdminStaff(staff);
        }}
        onLogout={() => {
          if (adminToken) {
            fetch('/api/auth/logout', {
              method: 'POST',
              headers: { Authorization: `Bearer ${adminToken}` },
            }).catch(() => undefined);
          }
          setAdminToken(null);
          setAdminStaff(null);
        }}
        onNavigate={navigate}
        onStoreChanged={loadStorefront}
      />
    );
  }

  if (isAccountRoute && bootstrap) {
    return (
      <>
        <CustomerDashboard
          storeName={bootstrap.settings.storeName}
          currency={bootstrap.settings.currency}
          notifications={bootstrap.notifications}
          customerAuth={customerAuth}
          recentGuestOrder={recentGuestOrder}
          onAuthChange={setCustomerAuth}
          onBackToStore={() => navigate('/')}
        />
        <LiveChatWidget
          storeName={bootstrap.settings.storeName}
          defaultEmail={customerAuth?.email || recentGuestOrder?.customerEmail}
          defaultName={customerAuth?.name || recentGuestOrder?.customerName}
        />
      </>
    );
  }

  if (!bootstrap) {
    return (
      <div className="min-h-screen bg-[#090B10] text-slate-300 flex items-center justify-center text-sm">
        Loading storefront...
      </div>
    );
  }

  return (
    <>
      <StorefrontView
        storeName={bootstrap.settings.storeName}
        tagline={bootstrap.settings.tagline}
        supportEmail={bootstrap.settings.supportEmail}
        currency={bootstrap.settings.currency}
        seoTitle={bootstrap.settings.seoTitle}
        seoDescription={bootstrap.settings.seoDescription}
        announcementText={bootstrap.settings.announcementText}
        products={bootstrap.products}
        gateways={bootstrap.gateways}
        reviews={bootstrap.reviews}
        notifications={bootstrap.notifications}
        cart={cart}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onAddToCart={handleAddToCart}
        onOpenCheckout={() => setCheckoutOpen(true)}
        onOpenDashboard={() => navigate('/account')}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        cart={cart}
        gateways={bootstrap.gateways}
        currency={bootstrap.settings.currency}
        defaultName={customerAuth?.name}
        defaultEmail={customerAuth?.email}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onOrderCompleted={handleOrderCompleted}
        onOpenDashboard={() => navigate('/account')}
      />

      <LiveChatWidget
        storeName={bootstrap.settings.storeName}
        defaultEmail={customerAuth?.email || recentGuestOrder?.customerEmail}
        defaultName={customerAuth?.name || recentGuestOrder?.customerName}
      />
    </>
  );
}
