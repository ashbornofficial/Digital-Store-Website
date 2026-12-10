import React, { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Check, Copy, Download, KeyRound, LogOut, Search, User } from 'lucide-react';
import type { Order, PushNotification } from '../types';
import { formatCurrency } from '../utils/commerce';

interface CustomerDashboardProps {
  storeName: string;
  currency: string;
  notifications: PushNotification[];
  customerAuth: { token: string; name: string; email: string } | null;
  recentGuestOrder: Order | null;
  onAuthChange: (auth: { token: string; name: string; email: string } | null) => void;
  onBackToStore: () => void;
}

export const CustomerDashboard: React.FC<CustomerDashboardProps> = ({
  storeName,
  currency,
  notifications,
  customerAuth,
  recentGuestOrder,
  onAuthChange,
  onBackToStore,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [lookupCode, setLookupCode] = useState(recentGuestOrder?.orderCode ?? '');
  const [lookupEmail, setLookupEmail] = useState(recentGuestOrder?.customerEmail ?? '');
  const [lookupResult, setLookupResult] = useState<Order | null>(recentGuestOrder);
  const [lookupError, setLookupError] = useState('');

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [browserPushStatus, setBrowserPushStatus] = useState<string>('default');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserPushStatus(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!customerAuth) {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    fetch('/api/customer/orders', {
      headers: { Authorization: `Bearer ${customerAuth.token}` },
    })
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((data) => setOrders(data.orders || []))
      .finally(() => setLoadingOrders(false));
  }, [customerAuth]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authMode === 'login' ? '/api/customer/login' : '/api/customer/register';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authMode === 'login' ? { email, password } : { name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      onAuthChange({
        token: data.token,
        name: data.customer.name,
        email: data.customer.email,
      });
      setPassword('');
    } catch {
      setAuthError('Network error. Please retry.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (customerAuth) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${customerAuth.token}` },
      }).catch(() => undefined);
    }
    onAuthChange(null);
  };

  const handleGuestLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    try {
      const res = await fetch('/api/orders/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: lookupCode, email: lookupEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupResult(null);
        setLookupError(data.error || 'Order not found.');
        return;
      }
      setLookupResult(data.order);
    } catch {
      setLookupError('Lookup request failed.');
    }
  };

  const handleEnableBrowserPush = async () => {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setBrowserPushStatus(perm);
    if (perm === 'granted') {
      new Notification(`${storeName} Alerts Enabled`, {
        body: 'You will receive instant notifications for order deliveries and store updates.',
      });
    }
  };

  const copyPayload = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => undefined);
    setCopiedKey(val);
    window.setTimeout(() => setCopiedKey(''), 2000);
  };

  const downloadReceipt = (order: Order) => {
    const lines = [
      `${storeName} — Verified Digital Receipt`,
      `Order Code: ${order.orderCode}`,
      `Status: ${order.status.toUpperCase()}`,
      `Customer: ${order.customerName} <${order.customerEmail}>`,
      `Payment Method: ${order.gatewayName} (${order.paymentMeta})`,
      `Encrypted Ref: ${order.encryptedTxHash}`,
      `Total Paid: ${formatCurrency(order.totalAmount, currency)}`,
      '',
      'Delivered Items & Keys:',
      ...order.items.map(
        (i) =>
          `- ${i.productName} (${i.variantName}) x${i.quantity}: ${
            i.deliveredPayloads.length ? i.deliveredPayloads.join(', ') : 'Pending manual fulfillment'
          }`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.orderCode}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayedOrders = customerAuth
    ? orders
    : lookupResult
      ? [lookupResult]
      : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] text-[#0F172A] dark:text-[#F1F5F9]">
      <header className="border-b border-[#E2E8F0] dark:border-[#1E2433] bg-white/90 dark:bg-[#090B10]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#4F6EF7] whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {storeName}
          </button>

          <h1 className="text-base font-bold tracking-tight">Customer Order Vault</h1>

          <div className="flex items-center gap-3">
            {customerAuth ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#161B26]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <span className="text-xs text-slate-500 hidden sm:inline">Guest & Account Tracking</span>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        <div className="grid lg:grid-cols-12 gap-8">
          {/* Left: Order Lookup OR Account Auth */}
          <div className="lg:col-span-5 space-y-6">
            {/* Instant Order Tracker */}
            <section className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4">
              <div>
                <h2 className="text-base font-semibold">Track Order by Code</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Look up instant keys or manual fulfillment progress without creating an account.
                </p>
              </div>
              <form onSubmit={handleGuestLookup} className="space-y-3">
                <div>
                  <label htmlFor="lookup-code" className="block text-xs text-slate-500 mb-1">
                    Order Code
                  </label>
                  <input
                    id="lookup-code"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                    placeholder="e.g. KV-8F2A10C4"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                </div>
                <div>
                  <label htmlFor="lookup-email" className="block text-xs text-slate-500 mb-1">
                    Checkout Email
                  </label>
                  <input
                    id="lookup-email"
                    type="email"
                    value={lookupEmail}
                    onChange={(e) => setLookupEmail(e.target.value)}
                    placeholder="arjun.mehta@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                </div>
                {lookupError && <p className="text-xs text-red-500">{lookupError}</p>}
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white text-sm font-medium transition-colors"
                >
                  <Search className="w-4 h-4" />
                  Locate Order
                </button>
              </form>
            </section>

            {/* Customer Account Box */}
            {!customerAuth ? (
              <section className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">Customer Account</h2>
                  <div className="flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#090B10] text-xs">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-3 py-1 rounded-md font-medium ${
                        authMode === 'login' ? 'bg-white dark:bg-[#181E2B] shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-3 py-1 rounded-md font-medium ${
                        authMode === 'register' ? 'bg-white dark:bg-[#181E2B] shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      Register
                    </button>
                  </div>
                </div>
                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  {authMode === 'register' && (
                    <div>
                      <label htmlFor="cust-name" className="block text-xs text-slate-500 mb-1">
                        Full Name
                      </label>
                      <input
                        id="cust-name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="cust-email" className="block text-xs text-slate-500 mb-1">
                      Email Address
                    </label>
                    <input
                      id="cust-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-pass" className="block text-xs text-slate-500 mb-1">
                      Password
                    </label>
                    <input
                      id="cust-pass"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                    />
                  </div>
                  {authError && <p className="text-xs text-red-500">{authError}</p>}
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 px-4 rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E] text-sm font-medium transition-colors"
                  >
                    {authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In to Vault' : 'Create Vault Account'}
                  </button>
                </form>
              </section>
            ) : (
              <section className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[#4F6EF7]/15 text-[#4F6EF7] flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{customerAuth.name}</p>
                  <p className="text-xs text-slate-500">{customerAuth.email}</p>
                </div>
              </section>
            )}
          </div>

          {/* Right: Order History & Push Notifications */}
          <div className="lg:col-span-7 space-y-6">
            <section className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Order History & License Keys</h2>
                <span className="text-xs font-mono text-slate-500">{displayedOrders.length} orders</span>
              </div>

              {loadingOrders ? (
                <p className="text-sm text-slate-500 py-6">Loading order history...</p>
              ) : displayedOrders.length === 0 ? (
                <div className="py-10 text-center space-y-2 border border-dashed border-[#E2E8F0] dark:border-[#1E2433] rounded-lg">
                  <KeyRound className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-sm font-medium">No orders loaded yet</p>
                  <p className="text-xs text-slate-500">
                    Sign in or track an order on the left (demo: <span className="font-mono">KV-8F2A10C4</span> with <span className="font-mono">arjun.mehta@example.com</span>).
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold">{order.orderCode}</span>
                          <span className="text-xs text-slate-500 ml-2">
                            · {new Date(order.createdAt).toLocaleDateString()} · {order.gatewayName.split('(')[0].trim()}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`text-xs font-medium ${
                              order.status === 'delivered'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : order.status === 'pending_manual'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            {order.status === 'delivered'
                              ? 'Delivered'
                              : order.status === 'pending_manual'
                                ? 'Pending Manual Fulfillment'
                                : order.status}
                          </span>
                          <span className="font-mono text-sm font-semibold">
                            {formatCurrency(order.totalAmount, currency)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="text-xs space-y-1.5">
                            <div className="font-medium">
                              {item.productName} ({item.variantName}) × {item.quantity}
                            </div>
                            {item.deliveredPayloads.length > 0 ? (
                              item.deliveredPayloads.map((keyStr, k) => (
                                <div
                                  key={k}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]"
                                >
                                  <code className="font-mono text-emerald-600 dark:text-emerald-400 break-all">
                                    {keyStr}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={() => copyPayload(keyStr)}
                                    className="inline-flex items-center gap-1 text-slate-500 hover:text-[#4F6EF7] shrink-0"
                                  >
                                    {copiedKey === keyStr ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copiedKey === keyStr ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                              ))
                            ) : (
                              <p className="text-amber-600 dark:text-amber-400">
                                Fulfillment in progress — {order.fulfillmentNote}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
                        <span className="font-mono truncate max-w-[65%]">{order.encryptedTxHash}</span>
                        <button
                          type="button"
                          onClick={() => downloadReceipt(order)}
                          className="inline-flex items-center gap-1.5 text-[#4F6EF7] font-medium hover:underline shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Receipt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Push Notifications Feed */}
            <section className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#4F6EF7]" />
                  <h2 className="text-base font-semibold">Store Push Alerts</h2>
                </div>
                <button
                  type="button"
                  onClick={handleEnableBrowserPush}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
                >
                  {browserPushStatus === 'granted' ? 'Browser Push Active' : 'Enable Browser Push'}
                </button>
              </div>
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{n.title}</p>
                      <span className="text-[11px] font-mono text-slate-500">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{n.message}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
