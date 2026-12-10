import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import {
  BarChart3,
  Bell,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Package,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Sun,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import type {
  AdminLanguage,
  AnalyticsSummary,
  ChatThread,
  Coupon,
  CustomerProfile,
  EmailLog,
  Order,
  PaymentGateway,
  Product,
  PushNotification,
  StaffMember,
  StaffRole,
  StoreSettings,
  Supplier,
} from '../types';
import { ADMIN_I18N } from '../utils/adminI18n';
import { formatCurrency } from '../utils/commerce';
import { exportOrdersToExcel, exportOrdersToPdf } from '../utils/exporters';
import { AdminCouponManager } from './AdminCouponManager';
import { AdminSeoManager } from './AdminSeoManager';
import { AdminGatewaysTab, AdminOperationsSection, AdminOrdersTab, AdminProductsTab } from './AdminSubViews';

interface AdminPanelProps {
  token: string | null;
  staff: { id: number; name: string; email: string; role: StaffRole } | null;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onAuthSuccess: (token: string, staff: { id: number; name: string; email: string; role: StaffRole }) => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onStoreChanged: () => void;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'seo'
  | 'orders'
  | 'gateways'
  | 'coupons'
  | 'suppliers'
  | 'customers'
  | 'chat'
  | 'notifications'
  | 'staff'
  | 'settings';

interface DashboardPayload {
  settings: StoreSettings;
  analytics: AnalyticsSummary;
  products: Product[];
  orders: Order[];
  gateways: PaymentGateway[];
  coupons: Coupon[];
  suppliers: Supplier[];
  customers: CustomerProfile[];
  emailLogs: EmailLog[];
  pushNotifications: PushNotification[];
  chatThreads: ChatThread[];
  staffMembers: StaffMember[];
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  token,
  staff,
  theme,
  onToggleTheme,
  onAuthSuccess,
  onLogout,
  onNavigate,
  onStoreChanged,
}) => {
  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [loginName, setLoginName] = useState('Store Owner');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [lang, setLang] = useState<AdminLanguage>('en');
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  const t = ADMIN_I18N[lang];

  const getHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    }),
    [token]
  );

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoadingData(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    if (!token) {
      fetch('/api/setup/status')
        .then((r) => r.json())
        .then((s) => setAdminClaimed(Boolean(s.adminClaimed)))
        .catch(() => setAdminClaimed(true));
    } else {
      fetchDashboard();
    }
  }, [token, fetchDashboard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = adminClaimed === false ? '/api/admin/claim' : '/api/admin/login';
      const body =
        adminClaimed === false
          ? { name: loginName, email: loginEmail, password: loginPassword }
          : { email: loginEmail, password: loginPassword };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || 'Authentication failed.');
        return;
      }
      setLoginPassword('');
      onAuthSuccess(json.token, json.staff);
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!token || !staff) {
    const isClaimMode = adminClaimed === false;
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] text-[#0F172A] dark:text-[#F1F5F9] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] p-7 space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#4F6EF7]">
              <Lock className="w-3.5 h-3.5" />
              Private Store Management Console
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {isClaimMode ? 'Claim Super Admin Account' : 'Admin Console Sign In'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {isClaimMode
                ? 'First-run security gate: set your Super Admin email and password (8+ chars). Once claimed, this setup locks automatically.'
                : 'Sign in with your store staff credentials to manage inventory, orders, gateways, and reports.'}
            </p>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authError && (
              <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                {authError}
              </div>
            )}
            {isClaimMode && (
              <div>
                <label htmlFor="adm-name" className="block text-xs text-slate-500 mb-1">
                  Owner Name
                </label>
                <input
                  id="adm-name"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                />
              </div>
            )}
            <div>
              <label htmlFor="adm-email" className="block text-xs text-slate-500 mb-1">
                Admin Email
              </label>
              <input
                id="adm-email"
                type="email"
                required
                placeholder="owner@kryptonvault.store"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label htmlFor="adm-pass" className="block text-xs text-slate-500 mb-1">
                Password
              </label>
              <input
                id="adm-pass"
                type="password"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {authSubmitting
                ? 'Verifying...'
                : isClaimMode
                  ? 'Claim Admin & Open Console'
                  : 'Sign In to Console'}
            </button>
          </form>

          <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
            {isClaimMode ? (
              <button type="button" onClick={() => onNavigate('/setup')} className="text-[#4F6EF7] hover:underline">
                Open Installer Wizard
              </button>
            ) : (
              <span>Setup installer locked</span>
            )}
            <button type="button" onClick={() => onNavigate('/')} className="hover:text-slate-900 dark:hover:text-white">
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: t.nav.overview, icon: BarChart3 },
    { id: 'products', label: t.nav.products, icon: Package },
    { id: 'seo', label: t.nav.seo, icon: Search },
    { id: 'orders', label: t.nav.orders, icon: ShoppingCart },
    { id: 'gateways', label: t.nav.gateways, icon: CreditCard },
    { id: 'coupons', label: t.nav.coupons, icon: Tag },
    { id: 'suppliers', label: t.nav.suppliers, icon: Truck },
    { id: 'customers', label: t.nav.customers, icon: Users },
    { id: 'chat', label: t.nav.chat, icon: MessageSquare },
    { id: 'notifications', label: t.nav.notifications, icon: Bell },
    { id: 'staff', label: t.nav.staff, icon: Shield },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const handleRefreshAll = () => {
    fetchDashboard();
    onStoreChanged();
  };

  return (
    <div
      dir={t.dir}
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] text-[#0F172A] dark:text-[#F1F5F9] flex"
    >
      {/* Left Sidebar (SellAuth-style Command Navigation) */}
      <aside className="w-60 shrink-0 border-r border-[#E2E8F0] dark:border-[#1E2433] bg-white dark:bg-[#0D1018] hidden lg:flex flex-col justify-between">
        <div className="p-4 space-y-6">
          <div className="px-2 pt-1">
            <p className="font-display text-base font-bold tracking-tight">
              {data?.settings.storeName || 'KryptonVault'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{t.brandLabel}</p>
          </div>

          <nav aria-label="Admin sidebar navigation" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#4F6EF7] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B26] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#E2E8F0] dark:border-[#1E2433] space-y-2 text-xs">
          <div className="px-2">
            <p className="font-semibold truncate">{staff.name}</p>
            <p className="text-slate-500 font-mono">
              {t.labels.role}: {staff.role}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B26]"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t.actions.signOut}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Admin Header */}
        <header className="h-16 px-6 border-b border-[#E2E8F0] dark:border-[#1E2433] bg-white dark:bg-[#0D1018] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <select
              aria-label="Mobile admin section selector"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value as AdminTab)}
              className="lg:hidden px-2.5 py-1.5 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              {navItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
            <span className="hidden lg:inline text-xs text-slate-500">
              {t.brandLabel} / <strong className="text-[#0F172A] dark:text-white">{navItems.find((i) => i.id === activeTab)?.label}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Multilingual Switcher */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] bg-[#F8FAFC] dark:bg-[#11141C]">
              <Globe className="w-3.5 h-3.5 text-[#4F6EF7]" />
              <select
                aria-label="Admin panel language"
                value={lang}
                onChange={(e) => setLang(e.target.value as AdminLanguage)}
                className="text-xs bg-transparent focus:outline-none"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
                <option value="es">Español</option>
                <option value="ar">العربية</option>
              </select>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle admin theme"
              className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#181E2B]"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#181E2B] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.actions.openStorefront}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          {loadingData && !data ? (
            <p className="text-sm text-slate-500">Loading store telemetry...</p>
          ) : data ? (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="font-display text-xl font-bold">{t.nav.overview}</h1>
                      <p className="text-xs text-slate-500">
                        Live encrypted sales, fulfillment velocity, and stock alerts.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportOrdersToPdf(data.settings.storeName, data.orders, data.analytics)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t.actions.exportPdf}
                      </button>
                      <button
                        type="button"
                        onClick={() => exportOrdersToExcel(data.settings.storeName, data.orders)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t.actions.exportExcel}
                      </button>
                    </div>
                  </div>

                  {/* 6-KPI Metric Strip */}
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                    {[
                      { label: t.kpi.revenue, value: formatCurrency(data.analytics.totalRevenue, data.settings.currency) },
                      { label: t.kpi.orders, value: String(data.analytics.totalOrders) },
                      { label: t.kpi.delivered, value: String(data.analytics.deliveredOrders) },
                      { label: t.kpi.pendingManual, value: String(data.analytics.pendingManualOrders), warn: data.analytics.pendingManualOrders > 0 },
                      { label: t.kpi.avgOrder, value: formatCurrency(data.analytics.avgOrderValue, data.settings.currency) },
                      { label: t.kpi.lowStock, value: String(data.analytics.lowStockProducts), warn: data.analytics.lowStockProducts > 0 },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]"
                      >
                        <p className="text-xs text-slate-500">{kpi.label}</p>
                        <p
                          className={`text-xl font-bold font-mono mt-1.5 ${
                            kpi.warn ? 'text-amber-600 dark:text-amber-400' : ''
                          }`}
                        >
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Charts */}
                  <div className="grid lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
                      <h2 className="text-sm font-semibold mb-4">{t.labels.revenueTrend}</h2>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={data.analytics.revenueByDay}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#262F44" opacity={0.35} />
                            <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                            <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#11141C',
                                borderColor: '#1E2433',
                                borderRadius: 8,
                                fontSize: 12,
                              }}
                            />
                            <Area
                              type="monotone"
                              dataKey="revenue"
                              stroke="#4F6EF7"
                              fill="#4F6EF7"
                              fillOpacity={0.18}
                              strokeWidth={2}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
                      <h2 className="text-sm font-semibold mb-4">{t.labels.gatewayMix}</h2>
                      <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data.analytics.gatewayBreakdown}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#262F44" opacity={0.35} />
                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                            <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#11141C',
                                borderColor: '#1E2433',
                                borderRadius: 8,
                                fontSize: 12,
                              }}
                            />
                            <Bar dataKey="revenue" fill="#4F6EF7" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'products' && (
                <AdminProductsTab
                  products={data.products}
                  suppliers={data.suppliers}
                  currency={data.settings.currency}
                  storeName={data.settings.storeName}
                  role={staff.role}
                  t={t}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                />
              )}

              {activeTab === 'seo' && (
                <AdminSeoManager
                  products={data.products}
                  storeName={data.settings.storeName}
                  role={staff.role}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                />
              )}

              {activeTab === 'orders' && (
                <AdminOrdersTab
                  orders={data.orders}
                  currency={data.settings.currency}
                  storeName={data.settings.storeName}
                  role={staff.role}
                  t={t}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                />
              )}

              {activeTab === 'gateways' && (
                <AdminGatewaysTab
                  gateways={data.gateways}
                  role={staff.role}
                  t={t}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                />
              )}

              {activeTab === 'coupons' && (
                <AdminCouponManager
                  coupons={data.coupons}
                  orders={data.orders}
                  currency={data.settings.currency}
                  role={staff.role}
                  t={t}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                />
              )}

              {(activeTab === 'suppliers' ||
                activeTab === 'customers' ||
                activeTab === 'chat' ||
                activeTab === 'notifications' ||
                activeTab === 'staff' ||
                activeTab === 'settings') && (
                <AdminOperationsSection
                  tab={activeTab}
                  suppliers={data.suppliers}
                  products={data.products}
                  customers={data.customers}
                  chatThreads={data.chatThreads}
                  emailLogs={data.emailLogs}
                  pushNotifications={data.pushNotifications}
                  staffMembers={data.staffMembers}
                  settings={data.settings}
                  role={staff.role}
                  t={t}
                  getHeaders={getHeaders}
                  onRefresh={handleRefreshAll}
                  onNavigate={onNavigate}
                />
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
};
