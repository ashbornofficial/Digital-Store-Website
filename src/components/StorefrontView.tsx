import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  Check,
  ChevronDown,
  LayoutGrid,
  List,
  Lock,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type {
  CartItem,
  PaymentGateway,
  Product,
  ProductVariant,
  PushNotification,
  ReviewItem,
} from '../types';
import {
  formatCurrency,
  getDiscountPercent,
  resolveProductSeo,
  sortCatalogProducts,
  type CatalogSortOption,
} from '../utils/commerce';

interface StorefrontViewProps {
  storeName: string;
  tagline: string;
  supportEmail: string;
  currency: string;
  seoTitle?: string;
  seoDescription?: string;
  announcementText: string;
  products: Product[];
  gateways: PaymentGateway[];
  reviews: ReviewItem[];
  notifications: PushNotification[];
  cart: CartItem[];
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAddToCart: (product: Product, variant: ProductVariant, quantity: number, openCheckout?: boolean) => void;
  onOpenCheckout: () => void;
  onOpenDashboard: () => void;
}

const FAQS = [
  {
    q: 'How do Automatic and Manual delivery modes work?',
    a: 'Automatic delivery items dispense a verified license key or download token from our encrypted stock pool within seconds of payment confirmation. Manual items are custom-provisioned by our operations team and delivered directly to your email and Customer Vault.',
  },
  {
    q: 'Are there any recurring subscriptions or hidden fees?',
    a: 'No. Every software license, design kit, and security package on this storefront is a one-time purchase with clear gateway fees displayed before you confirm checkout.',
  },
  {
    q: 'Which payment methods are supported for privacy and global buyers?',
    a: 'Checkout dynamically displays every processor enabled by the store, including Anonymous Cryptocurrency (BTC, XMR, USDT, LTC), Razorpay (UPI, Cards, NetBanking), Stripe 3D-Secure cards, and PayPal.',
  },
  {
    q: 'How are payment records and license keys protected?',
    a: 'All checkout requests run over TLS with server-side AES-256-GCM encryption for transaction references and gateway credentials. Unsold license keys never leave the server.',
  },
  {
    q: 'Where can I access past orders and receipts?',
    a: 'Open Track Order / Dashboard from the navigation bar to sign in or look up any guest order instantly using your Order Code and checkout email.',
  },
];

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  storeName,
  tagline,
  supportEmail,
  currency,
  seoTitle,
  seoDescription,
  announcementText,
  products,
  gateways,
  reviews,
  notifications,
  cart,
  theme,
  onToggleTheme,
  onAddToCart,
  onOpenCheckout,
  onOpenDashboard,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'auto' | 'manual'>('all');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [cardVariants, setCardVariants] = useState<Record<number, string>>({});
  const [addedProductId, setAddedProductId] = useState<number | null>(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [modalQty, setModalQty] = useState(1);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const { categories, categoryCounts, instantCount } = useMemo(() => {
    const counts: Record<string, number> = { All: products.length };
    let autoTotal = 0;
    products.forEach((p) => {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
      if (p.deliveryMode === 'auto') autoTotal += 1;
    });
    return {
      categories: Object.keys(counts),
      categoryCounts: counts,
      instantCount: autoTotal,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matches = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (deliveryFilter !== 'all' && p.deliveryMode !== deliveryFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !p.shortDescription.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return sortCatalogProducts(matches, sortBy);
  }, [products, selectedCategory, deliveryFilter, searchQuery, sortBy]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategory !== 'All' || deliveryFilter !== 'all';

  const getSelectedCardVariant = (product: Product): ProductVariant => {
    const chosenId = cardVariants[product.id];
    return (
      product.variants.find((v) => v.id === chosenId) ??
      product.variants[0] ?? { id: 'standard', name: 'Standard', priceDelta: 0 }
    );
  };

  const handleQuickAdd = (product: Product, variant: ProductVariant) => {
    onAddToCart(product, variant, 1, false);
    setAddedProductId(product.id);
    window.setTimeout(() => {
      setAddedProductId((current) => (current === product.id ? null : current));
    }, 1400);
  };

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const openProductDetail = (product: Product) => {
    setActiveProduct(product);
    const preferredVariant = cardVariants[product.id] ?? product.variants[0]?.id ?? 'standard';
    setSelectedVariantId(preferredVariant);
    setModalQty(1);
  };

  const activeVariant = useMemo(() => {
    if (!activeProduct) return null;
    return (
      activeProduct.variants.find((v) => v.id === selectedVariantId) ??
      activeProduct.variants[0] ?? { id: 'standard', name: 'Standard', priceDelta: 0 }
    );
  }, [activeProduct, selectedVariantId]);

  useEffect(() => {
    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let tag = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    const defaultTitle = seoTitle || `${storeName} — Digital Product Store & Instant Delivery`;
    const defaultDescription = seoDescription || tagline;

    if (activeProduct) {
      const seo = resolveProductSeo(activeProduct, storeName);
      document.title = seo.metaTitle;
      upsertMeta('name', 'description', seo.metaDescription);
      upsertMeta('property', 'og:title', seo.ogTitle);
      upsertMeta('property', 'og:description', seo.ogDescription);
      upsertMeta('property', 'og:image', seo.ogImage);
      return;
    }

    document.title = defaultTitle;
    upsertMeta('name', 'description', defaultDescription);
    upsertMeta('property', 'og:title', defaultTitle);
    upsertMeta('property', 'og:description', defaultDescription);
  }, [activeProduct, storeName, seoTitle, seoDescription, tagline]);

  const gatewayLabels = gateways.map((g) => g.name.split('(')[0].trim()).join(' · ');

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Slim Dismissible Announcement Bar (<= 36px) */}
      {showAnnouncement && announcementText && (
        <div className="bg-[#0F172A] dark:bg-[#111624] text-slate-200 border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-4 text-xs">
            <p className="truncate">{announcementText}</p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="Dismiss announcement"
              className="p-1 text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract (NO Admin Link Anywhere!) */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] dark:border-[#1E2433] bg-white/90 dark:bg-[#090B10]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0"
          >
            {storeName}
          </a>

          {/* Zone 2: 5 Concise Single-Line Nav Links */}
          <nav
            aria-label="Primary storefront navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#catalog" className="hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Catalog
            </a>
            <a href="#delivery" className="hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Delivery
            </a>
            <a href="#reviews" className="hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Reviews
            </a>
            <a href="#faq" className="hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Track Order
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action (+ mobile menu button on small screens) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCheckout}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="relative inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors whitespace-nowrap shrink-0"
            >
              <motion.span
                key={`bag-${cartCount}`}
                initial={prefersReducedMotion || cartCount === 0 ? false : { scale: 0.82, rotate: -10 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 18 }}
                className="inline-flex items-center"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
              </motion.span>
              <span>Cart</span>
              <AnimatePresence mode="popLayout" initial={false}>
                {cartCount > 0 && (
                  <motion.span
                    key={cartCount}
                    data-testid="cart-badge-count"
                    initial={prefersReducedMotion ? false : { scale: 0.45, opacity: 0, y: -4 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { scale: 0.45, opacity: 0, y: 4 }}
                    transition={{ type: 'spring', stiffness: 540, damping: 22, mass: 0.65 }}
                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-white text-[#4F6EF7] font-mono text-[11px] font-bold tabular-nums shadow-xs"
                  >
                    {cartCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle mobile menu"
              className="md:hidden p-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] dark:border-[#1E2433] bg-white dark:bg-[#0C0F16] px-4 py-3 flex flex-col gap-2 text-sm">
            <a href="#catalog" onClick={() => setMobileNavOpen(false)} className="py-2">
              Catalog
            </a>
            <a href="#delivery" onClick={() => setMobileNavOpen(false)} className="py-2">
              Delivery
            </a>
            <a href="#reviews" onClick={() => setMobileNavOpen(false)} className="py-2">
              Reviews
            </a>
            <a href="#faq" onClick={() => setMobileNavOpen(false)} className="py-2">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenDashboard();
              }}
              className="py-2 text-left font-medium text-[#4F6EF7]"
            >
              Track Order / Vault
            </button>
          </div>
        )}
      </header>

      <main id="top">
        {/* Section 1: Minimal Editorial Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-14 sm:pt-24 sm:pb-16 text-center">
          <p className="text-xs font-medium tracking-wide text-[#4F6EF7] mb-5">
            Instant Digital Delivery · One-Time Ownership · Zero Subscriptions
          </p>

          <h1
            className="font-display font-semibold tracking-[-0.03em] text-balance text-[#0F172A] dark:text-white leading-[1.06] max-w-3xl mx-auto"
            style={{ fontSize: 'clamp(2.4rem, 5vw, 3.9rem)' }}
          >
            Digital goods, delivered the moment you pay.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-xl mx-auto mt-5 leading-relaxed">
            {tagline}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
            <a
              href="#catalog"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Browse Catalog
              <ArrowRight className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="px-5 py-3 rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#141925] text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              Track Order
            </button>
          </div>

          {/* Minimal Hairline Trust Strip */}
          <div
            id="delivery"
            className="scroll-mt-20 grid grid-cols-2 lg:grid-cols-4 gap-6 text-left border-t border-[#E2E8F0] dark:border-[#1E2433] pt-8 mt-16"
          >
            <div>
              <p className="font-mono text-xs text-[#4F6EF7]">Auto Delivery</p>
              <p className="text-sm font-medium mt-1">Keys released in under 5s</p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#4F6EF7]">Manual Desk</p>
              <p className="text-sm font-medium mt-1">Custom staff provisioning</p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#4F6EF7]">Encrypted Checkout</p>
              <p className="text-sm font-medium mt-1 truncate" title={gatewayLabels || 'Crypto · Card'}>
                {gatewayLabels || 'Crypto · Card'}
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#4F6EF7]">One-Time Purchase</p>
              <p className="text-sm font-medium mt-1">No recurring subscriptions</p>
            </div>
          </div>
        </section>

        {/* Section 2: SellAuth-Style Digital Storefront Catalog */}
        <section
          id="catalog"
          className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#E2E8F0] dark:border-[#1E2433]"
        >
          {/* Catalog Header + Storefront Utility Controls */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Products
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono tabular-nums text-[#0F172A] dark:text-slate-200 font-medium">
                  {products.length} items
                </span>
                <span aria-hidden="true">·</span>
                <span>{instantCount} instant auto-delivery</span>
                <span aria-hidden="true">·</span>
                <span>One-time encrypted licenses</span>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAlertsOpen((v) => !v)}
                  aria-label="View store notifications"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#0F131D] border border-[#E2E8F0] dark:border-[#1E2433] hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 text-[#4F6EF7]" />
                  <span>Alerts ({notifications.length})</span>
                </button>

                {alertsOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] shadow-2xl p-4 z-30 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Broadcast Alerts</span>
                      <button
                        type="button"
                        onClick={() => setAlertsOpen(false)}
                        aria-label="Close alerts"
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433] max-h-60 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                          <p className="text-xs font-semibold">{n.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#0F131D] border border-[#E2E8F0] dark:border-[#1E2433] hover:border-slate-300 dark:hover:border-slate-700 transition-colors whitespace-nowrap"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>
            </div>
          </div>

          {/* Unified SellAuth Storefront Command Bar */}
          <div className="rounded-xl bg-white dark:bg-[#0E121B] border border-[#E2E8F0] dark:border-[#1E2433] p-3.5 mb-8">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              {/* Search Input */}
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Search digital products"
                  placeholder="Search software, license keys, kits, or categories..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#4F6EF7]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Delivery Filter, Sort, and Grid/List Switch */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div
                  role="group"
                  aria-label="Filter by delivery mode"
                  className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'auto', label: 'Instant Auto' },
                      { id: 'manual', label: 'Manual Desk' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDeliveryFilter(m.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        deliveryFilter === m.id
                          ? 'bg-white dark:bg-[#1B2233] text-[#0F172A] dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CatalogSortOption)}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] text-[#0F172A] dark:text-slate-200 focus:outline-none focus:border-[#4F6EF7]"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="bestselling">Sort: Best Selling</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Sort: Top Rated</option>
                </select>

                <div
                  role="group"
                  aria-label="Catalog layout view"
                  className="hidden sm:inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    aria-pressed={viewMode === 'grid'}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white dark:bg-[#1B2233] text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'list'
                        ? 'bg-white dark:bg-[#1B2233] text-[#0F172A] dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Category Tab Rail with Live Item Counts */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-[#E2E8F0] dark:border-[#1E2433]">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {categories.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#4F6EF7] text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C29]'
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'text-white/80' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {categoryCounts[cat] ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>

              {hasActiveFilters && (
                <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                  <span className="font-mono tabular-nums">
                    {filteredProducts.length} of {products.length} shown
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      setDeliveryFilter('all');
                    }}
                    className="text-[#4F6EF7] hover:underline font-medium whitespace-nowrap"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Product Grid / List */}
          {filteredProducts.length === 0 ? (
            <div className="py-16 px-4 text-center rounded-xl bg-white dark:bg-[#0E121B] border border-dashed border-[#E2E8F0] dark:border-[#1E2433]">
              <p className="text-base font-display font-semibold text-[#0F172A] dark:text-white">
                No matching digital products
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Try another keyword or clear your active category and delivery filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setDeliveryFilter('all');
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
                const chosenVariant = getSelectedCardVariant(product);
                const activePrice = product.price + chosenVariant.priceDelta;
                const activeCompareAt =
                  product.compareAtPrice && product.compareAtPrice > product.price
                    ? product.compareAtPrice + chosenVariant.priceDelta
                    : null;
                const discountPct = getDiscountPercent(activePrice, activeCompareAt);
                const inStock = product.stockCount > 0;
                const isLow = inStock && product.stockCount <= product.lowStockThreshold;
                const justAdded = addedProductId === product.id;

                return (
                  <article
                    key={product.id}
                    className="group rounded-xl bg-white dark:bg-[#0F131D] border border-[#E2E8F0] dark:border-[#1E2433] hover:border-[#4F6EF7]/60 dark:hover:border-[#4F6EF7]/60 overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5 dark:hover:shadow-black/40"
                  >
                    {/* 4:3 Product Media with Measured Contrast Scrim */}
                    <button
                      type="button"
                      onClick={() => openProductDetail(product)}
                      className="block relative aspect-[4/3] w-full overflow-hidden bg-[#141925] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6EF7]"
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#090B10]/90 via-[#090B10]/40 to-transparent"
                      />
                      <div className="absolute inset-x-0 bottom-0 px-4 py-3 flex items-center justify-between gap-2 text-xs text-white">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          <span>{product.rating.toFixed(1)}</span>
                          <span className="text-white/50" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-white/85">{product.salesCount} sold</span>
                        </span>
                        {discountPct > 0 ? (
                          <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                            Save {discountPct}%
                          </span>
                        ) : product.featured ? (
                          <span className="font-medium text-indigo-200">Featured</span>
                        ) : null}
                      </div>
                    </button>

                    {/* Card Details & Purchase Controls */}
                    <div className="p-5 flex-1 flex flex-col">
                      {/* Clean Unboxed Metadata Line */}
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {product.category}
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          {product.deliveryMode === 'auto' ? 'Instant Auto' : 'Manual Desk'}
                        </span>
                        <span
                          className={`font-mono tabular-nums font-medium shrink-0 ${
                            !inStock
                              ? 'text-rose-600 dark:text-rose-400'
                              : isLow
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {!inStock
                            ? 'Out of stock'
                            : isLow
                              ? `${product.stockCount} left`
                              : `${product.stockCount} in stock`}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-semibold tracking-tight text-[#0F172A] dark:text-white leading-snug">
                        <button
                          type="button"
                          onClick={() => openProductDetail(product)}
                          className="text-left hover:text-[#4F6EF7] transition-colors"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                        {product.shortDescription}
                      </p>

                      {/* SellAuth Inline Edition Switcher */}
                      {product.variants.length > 1 && (
                        <div
                          role="group"
                          aria-label={`Select edition for ${product.name}`}
                          className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                        >
                          {product.variants.slice(0, 2).map((variant) => {
                            const selected = chosenVariant.id === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() =>
                                  setCardVariants((prev) => ({ ...prev, [product.id]: variant.id }))
                                }
                                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md truncate transition-colors ${
                                  selected
                                    ? 'bg-white dark:bg-[#1B2233] text-[#0F172A] dark:text-white shadow-xs'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                                }`}
                                title={variant.name}
                              >
                                {variant.name}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Purchase Footer */}
                      <div className="mt-auto pt-4">
                        <div className="pt-4 border-t border-[#E2E8F0] dark:border-[#1E2433] flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                                {formatCurrency(activePrice, currency)}
                              </span>
                              {activeCompareAt && (
                                <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                                  {formatCurrency(activeCompareAt, currency)}
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                              One-time license
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => handleQuickAdd(product, chosenVariant)}
                              aria-label={`Add ${product.name} to cart`}
                              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors disabled:opacity-40 whitespace-nowrap ${
                                justAdded
                                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'border-[#E2E8F0] dark:border-[#1E2433] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#181F2E]'
                              }`}
                            >
                              {justAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Added</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="w-3.5 h-3.5" />
                                  <span>Add</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={!inStock}
                              onClick={() => onAddToCart(product, chosenVariant, 1, true)}
                              aria-label={`Buy ${product.name} now`}
                              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-40 whitespace-nowrap"
                            >
                              Buy Now
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* SellAuth Compact List View */
            <div className="space-y-4">
              {filteredProducts.map((product) => {
                const chosenVariant = getSelectedCardVariant(product);
                const activePrice = product.price + chosenVariant.priceDelta;
                const activeCompareAt =
                  product.compareAtPrice && product.compareAtPrice > product.price
                    ? product.compareAtPrice + chosenVariant.priceDelta
                    : null;
                const discountPct = getDiscountPercent(activePrice, activeCompareAt);
                const inStock = product.stockCount > 0;
                const isLow = inStock && product.stockCount <= product.lowStockThreshold;
                const justAdded = addedProductId === product.id;

                return (
                  <article
                    key={product.id}
                    className="group rounded-xl bg-white dark:bg-[#0F131D] border border-[#E2E8F0] dark:border-[#1E2433] hover:border-[#4F6EF7]/60 dark:hover:border-[#4F6EF7]/60 overflow-hidden grid md:grid-cols-12 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => openProductDetail(product)}
                      className="md:col-span-3 relative aspect-[4/3] md:aspect-auto md:min-h-[168px] overflow-hidden bg-[#141925] text-left"
                    >
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="md:col-span-6 p-5 flex flex-col justify-center">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.deliveryMode === 'auto' ? 'Instant Auto' : 'Manual Desk'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-[#0F172A] dark:text-slate-200">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                          {product.rating.toFixed(1)} ({product.salesCount} sold)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono tabular-nums font-medium ${
                            !inStock
                              ? 'text-rose-600 dark:text-rose-400'
                              : isLow
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {!inStock ? 'Out of stock' : `${product.stockCount} in stock`}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-semibold tracking-tight text-[#0F172A] dark:text-white">
                        <button
                          type="button"
                          onClick={() => openProductDetail(product)}
                          className="text-left hover:text-[#4F6EF7] transition-colors"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                        {product.shortDescription}
                      </p>

                      {product.variants.length > 1 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-3">
                          {product.variants.map((variant) => {
                            const selected = chosenVariant.id === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() =>
                                  setCardVariants((prev) => ({ ...prev, [product.id]: variant.id }))
                                }
                                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                                  selected
                                    ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7] dark:text-indigo-300'
                                    : 'border-[#E2E8F0] dark:border-[#1E2433] text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                                }`}
                              >
                                {variant.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-3 p-5 border-t md:border-t-0 md:border-l border-[#E2E8F0] dark:border-[#1E2433] flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-3">
                      <div className="md:text-right">
                        <div className="flex items-baseline md:justify-end gap-1.5">
                          <span className="text-xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                            {formatCurrency(activePrice, currency)}
                          </span>
                          {activeCompareAt && (
                            <span className="text-xs font-mono tabular-nums text-slate-400 line-through">
                              {formatCurrency(activeCompareAt, currency)}
                            </span>
                          )}
                        </div>
                        <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {discountPct > 0 ? `Save ${discountPct}% · One-time` : 'One-time license'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => handleQuickAdd(product, chosenVariant)}
                          aria-label={`Add ${product.name} to cart`}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors disabled:opacity-40 whitespace-nowrap ${
                            justAdded
                              ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'border-[#E2E8F0] dark:border-[#1E2433] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#181F2E]'
                          }`}
                        >
                          {justAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                          <span>{justAdded ? 'Added' : 'Add'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!inStock}
                          onClick={() => onAddToCart(product, chosenVariant, 1, true)}
                          aria-label={`Buy ${product.name} now`}
                          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-40 whitespace-nowrap"
                        >
                          Buy Now
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Quiet Encrypted Gateways Trust Strip */}
          <div className="mt-10 pt-6 border-t border-[#E2E8F0] dark:border-[#1E2433] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-[#4F6EF7] shrink-0" />
              <span>AES-256-GCM encrypted checkout · Instant vault access after payment</span>
            </span>
            <span className="truncate">{gatewayLabels || 'Crypto · Cards · UPI'}</span>
          </div>
        </section>

        {/* Section 3: Verified Buyer Reviews */}
        <section id="reviews" className="scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-[#E2E8F0] dark:border-[#1E2433]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight">Verified Buyer Feedback</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Reviews linked to confirmed orders fulfilled through our encrypted checkout.
              </p>
            </div>
            <p className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              4.9 / 5.0 average across {reviews.length + 640} orders
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <div className="flex items-center gap-1 text-amber-500" aria-label={`${rev.rating} out of 5 stars`}>
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <span>Verified Purchase · {rev.productName}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <div className="text-xs pt-1">
                  <span className="font-semibold text-[#0F172A] dark:text-white">{rev.authorName}</span>
                  <span className="text-slate-500"> · {rev.authorRole}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 4: Interactive FAQ */}
        <section id="faq" className="scroll-mt-20 max-w-4xl mx-auto px-4 sm:px-6 py-14 border-t border-[#E2E8F0] dark:border-[#1E2433]">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold tracking-tight">Frequently Asked Questions</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Clear answers on instant delivery, anonymous crypto, and perpetual digital licenses.
            </p>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433] border-y border-[#E2E8F0] dark:border-[#1E2433]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left text-sm font-semibold hover:text-[#4F6EF7] transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer (Zero Admin Links!) */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#1E2433] bg-white dark:bg-[#0B0E15] mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold text-[#0F172A] dark:text-white">{storeName}</p>
            <p>
              © {new Date().getFullYear()} {storeName}. Encrypted digital delivery · Support: {supportEmail}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#catalog" className="hover:text-[#0F172A] dark:hover:text-white">
              Catalog
            </a>
            <button type="button" onClick={onOpenDashboard} className="hover:text-[#0F172A] dark:hover:text-white">
              Track Order
            </button>
            <a href="#faq" className="hover:text-[#0F172A] dark:hover:text-white">
              FAQ
            </a>
            <button type="button" onClick={onToggleTheme} className="hover:text-[#0F172A] dark:hover:text-white">
              {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>
        </div>
      </footer>

      {/* Contiguous Product Detail Modal (PDP) */}
      {activeProduct && activeVariant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeProduct.name}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-4xl rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-hidden my-auto">
            <div className="grid md:grid-cols-12">
              <div className="md:col-span-5 bg-[#151A26] relative min-h-[260px]">
                <img
                  src={activeProduct.imageUrl}
                  alt={activeProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="md:col-span-7 p-6 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      {activeProduct.category} ·{' '}
                      {activeProduct.deliveryMode === 'auto' ? 'Instant Auto Delivery' : 'Manual Fulfillment'} ·{' '}
                      {activeProduct.stockCount} available
                    </p>
                    <h2 className="font-display text-xl font-bold mt-1">{activeProduct.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveProduct(null)}
                    aria-label="Close product details"
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A202E]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activeProduct.description}
                </p>

                <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#4F6EF7] shrink-0 mt-0.5" />
                  <span>{activeProduct.deliveryNote}</span>
                </div>

                {activeProduct.variants.length > 0 && (
                  <div className="space-y-2">
                    <span className="block text-xs font-medium text-slate-500">Select Edition</span>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {activeProduct.variants.map((v) => {
                        const selected = activeVariant.id === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariantId(v.id)}
                            className={`p-3 rounded-lg border text-left transition-colors ${
                              selected
                                ? 'border-[#4F6EF7] bg-[#4F6EF7]/10'
                                : 'border-[#E2E8F0] dark:border-[#1E2433]'
                            }`}
                          >
                            <div className="text-xs font-semibold">{v.name}</div>
                            <div className="text-xs font-mono text-slate-500 mt-0.5">
                              {formatCurrency(activeProduct.price + v.priceDelta, currency)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2E8F0] dark:border-[#1E2433]">
                  <div>
                    <span className="text-xs text-slate-500 block">One-Time Total</span>
                    <span className="text-2xl font-bold font-mono">
                      {formatCurrency((activeProduct.price + activeVariant.priceDelta) * modalQty, currency)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <select
                      aria-label="Quantity"
                      value={modalQty}
                      onChange={(e) => setModalQty(Number(e.target.value))}
                      className="px-3 py-2.5 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                    >
                      {Array.from({ length: Math.min(5, Math.max(1, activeProduct.stockCount)) }).map((_, i) => (
                        <option key={i + 1} value={i + 1}>
                          Qty {i + 1}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={activeProduct.stockCount <= 0}
                      onClick={() => {
                        onAddToCart(activeProduct, activeVariant, modalQty, false);
                        setActiveProduct(null);
                      }}
                      className="px-4 py-2.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E] disabled:opacity-40"
                    >
                      Add to Cart
                    </button>
                    <button
                      type="button"
                      disabled={activeProduct.stockCount <= 0}
                      onClick={() => {
                        onAddToCart(activeProduct, activeVariant, modalQty, true);
                        setActiveProduct(null);
                      }}
                      className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white disabled:opacity-40"
                    >
                      Buy Now
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
