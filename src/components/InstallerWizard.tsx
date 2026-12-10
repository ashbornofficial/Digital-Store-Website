import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Database,
  Lock,
  Server,
  Shield,
  Store,
} from 'lucide-react';
import type { DatabaseDriver, PaymentGateway, StoreSettings } from '../types';

interface InstallerWizardProps {
  onInstalled: (result: {
    adminPath: string;
    settings: StoreSettings;
    token: string | null;
    staff: { id: number; name: string; email: string; role: 'super_admin' } | null;
  }) => void;
  onNavigate: (path: string) => void;
}

export const InstallerWizard: React.FC<InstallerWizardProps> = ({
  onInstalled,
  onNavigate,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [checkingLock, setCheckingLock] = useState(true);
  const [setupLocked, setSetupLocked] = useState(false);

  // Step 1: Database
  const [dbDriver, setDbDriver] = useState<DatabaseDriver>('sqlite');
  const [dbHost, setDbHost] = useState('127.0.0.1');
  const [dbPort, setDbPort] = useState('3306');
  const [dbName, setDbName] = useState('kryptonvault_db');
  const [dbUser, setDbUser] = useState('root');
  const [dbPassword, setDbPassword] = useState('');
  const [dbTestState, setDbTestState] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingDb, setTestingDb] = useState(false);

  // Step 2: Store Identity & SEO
  const [storeName, setStoreName] = useState('KryptonVault');
  const [tagline, setTagline] = useState(
    'Instant digital goods with encrypted checkout and verified key delivery.'
  );
  const [supportEmail, setSupportEmail] = useState('support@kryptonvault.store');
  const [currency, setCurrency] = useState('USD');
  const [defaultTheme, setDefaultTheme] = useState<'dark' | 'light'>('dark');

  // Step 3: Admin Account & Hidden Route
  const [adminName, setAdminName] = useState('Store Owner');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPath, setAdminPath] = useState('/admin');

  // Step 4: Payment Gateways & Finish
  const [enabledGateways, setEnabledGateways] = useState<string[]>([
    'crypto_anon',
    'razorpay',
    'stripe',
    'paypal',
  ]);
  const [availableGateways, setAvailableGateways] = useState<PaymentGateway[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [installedSummary, setInstalledSummary] = useState<{ adminPath: string; storeName: string } | null>(
    null
  );

  useEffect(() => {
    fetch('/api/setup/status')
      .then((r) => r.json())
      .then((data) => {
        if (data.setupLocked || data.isInstalled || data.adminClaimed) {
          setSetupLocked(true);
          onNavigate('/');
          return;
        }
        if (data.settings) {
          setStoreName(data.settings.storeName || 'KryptonVault');
          setTagline(data.settings.tagline || '');
          setSupportEmail(data.settings.supportEmail || 'support@kryptonvault.store');
          setCurrency(data.settings.currency || 'USD');
          setDefaultTheme(data.settings.defaultTheme === 'light' ? 'light' : 'dark');
          setAdminPath(data.settings.adminPath || '/admin');
          setDbDriver(data.settings.dbDriver || 'sqlite');
          setDbHost(data.settings.dbHost || '127.0.0.1');
          setDbPort(data.settings.dbPort || '3306');
          setDbName(data.settings.dbName || 'kryptonvault_db');
          setDbUser(data.settings.dbUser || '');
        }
      })
      .catch(() => undefined)
      .finally(() => setCheckingLock(false));

    fetch('/api/storefront/bootstrap')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.gateways)) {
          setAvailableGateways(data.gateways);
          setEnabledGateways(data.gateways.map((g: PaymentGateway) => g.id));
        }
      })
      .catch(() => undefined);
  }, [onNavigate]);

  const handleTestDb = async () => {
    setTestingDb(true);
    setDbTestState(null);
    try {
      const res = await fetch('/api/setup/test-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dbDriver,
          dbHost,
          dbPort: Number(dbPort) || 3306,
          dbUser,
          dbPassword,
          dbName,
        }),
      });
      const data = await res.json();
      setDbTestState({ ok: Boolean(data.ok), message: data.message || 'Checked.' });
    } catch {
      setDbTestState({ ok: false, message: 'Connection test failed.' });
    } finally {
      setTestingDb(false);
    }
  };

  const toggleGateway = (id: string) => {
    setEnabledGateways((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFinishInstall = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!adminEmail.includes('@') || adminPassword.length < 8) {
      setError('Enter a valid Super Admin email and password (minimum 8 characters) on Step 3.');
      setStep(3);
      return;
    }
    if (enabledGateways.length === 0) {
      setError('Select at least one payment gateway for checkout.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/setup/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName,
          tagline,
          supportEmail,
          currency,
          defaultTheme,
          adminPath,
          dbDriver,
          dbHost,
          dbPort,
          dbName,
          dbUser,
          adminName,
          adminEmail,
          adminPassword,
          enabledGateways,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Setup failed.');
        return;
      }
      setInstalledSummary({ adminPath: data.adminPath, storeName: data.settings.storeName });
      onInstalled({
        adminPath: data.adminPath,
        settings: data.settings,
        token: data.token ?? null,
        staff: data.staff ?? null,
      });
    } catch {
      setError('Network error while saving installation.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepsMeta = [
    { id: 1, label: 'Database', icon: Database },
    { id: 2, label: 'Storefront', icon: Store },
    { id: 3, label: 'Admin Access', icon: Lock },
    { id: 4, label: 'Gateways', icon: Shield },
  ] as const;

  const gatewayChoices =
    availableGateways.length > 0
      ? availableGateways
      : [
          { id: 'crypto_anon', name: 'Anonymous Crypto (BTC / XMR / USDT / LTC)', feePercent: 0 },
          { id: 'razorpay', name: 'Razorpay (UPI, Cards & NetBanking)', feePercent: 2.0 },
          { id: 'stripe', name: 'Stripe (Visa, Mastercard & Apple Pay)', feePercent: 2.9 },
          { id: 'paypal', name: 'PayPal Express', feePercent: 3.4 },
          { id: 'binance_pay', name: 'Binance Pay (Instant USDT)', feePercent: 0 },
          { id: 'cashapp', name: 'Cash App Pay', feePercent: 1.5 },
        ];

  if (checkingLock || setupLocked) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-3xl w-full mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#4F6EF7] mb-1">Guided Store Installer</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Configure Your Digital Storefront
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#161B26] transition-colors whitespace-nowrap shrink-0"
          >
            Back to Store
          </button>
        </div>

        {/* Step Indicator */}
        <nav aria-label="Installation steps" className="grid grid-cols-4 gap-2 mb-6">
          {stepsMeta.map((item) => {
            const Icon = item.icon;
            const active = step === item.id;
            const done = step > item.id || Boolean(installedSummary);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => !installedSummary && setStep(item.id)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#4F6EF7] text-white border-[#4F6EF7]'
                    : done
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                      : 'bg-white dark:bg-[#11141C] text-slate-600 dark:text-slate-400 border-[#E2E8F0] dark:border-[#1E2433]'
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Icon className="w-3.5 h-3.5 shrink-0" />}
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] rounded-xl p-6 sm:p-8">
          {installedSummary ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-2">Installation Complete &amp; Installer Locked</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {installedSummary.storeName} is live. For security, this setup wizard has been permanently disabled so no one else can re-run installation or overwrite your admin account.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 py-4 border-y border-[#E2E8F0] dark:border-[#1E2433] text-sm">
                <div>
                  <span className="block text-xs text-slate-500 mb-1">Public Storefront</span>
                  <span className="font-mono font-medium">/</span>
                </div>
                <div>
                  <span className="block text-xs text-slate-500 mb-1">Hidden Admin Console</span>
                  <span className="font-mono font-medium text-[#4F6EF7]">{installedSummary.adminPath}</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(installedSummary.adminPath)}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors"
                >
                  Open Admin Console
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#161B26] transition-colors"
                >
                  Launch Storefront
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFinishInstall} className="space-y-6">
              {error && (
                <div role="alert" className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              {step === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-semibold">1. Database Configuration</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Select an instant local SQLite database or configure an external MySQL 8.0 / MariaDB server.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    {(
                      [
                        {
                          id: 'sqlite',
                          title: 'SQLite Instant DB',
                          desc: 'Zero-config embedded SQL database active immediately.',
                        },
                        {
                          id: 'mysql',
                          title: 'MySQL 8.0 / MariaDB',
                          desc: 'Connect your cPanel or VPS MySQL instance.',
                        },
                        {
                          id: 'postgresql',
                          title: 'PostgreSQL',
                          desc: 'Enterprise SQL profile for cloud deployments.',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDbDriver(opt.id);
                          setDbTestState(null);
                        }}
                        className={`text-left p-4 rounded-lg border transition-colors ${
                          dbDriver === opt.id
                            ? 'border-[#4F6EF7] bg-[#4F6EF7]/10'
                            : 'border-[#E2E8F0] dark:border-[#1E2433] hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="font-semibold text-sm">{opt.title}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  {dbDriver !== 'sqlite' && (
                    <div className="grid sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label htmlFor="db-host" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Database Host
                        </label>
                        <input
                          id="db-host"
                          value={dbHost}
                          onChange={(e) => setDbHost(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                        />
                      </div>
                      <div>
                        <label htmlFor="db-port" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Port
                        </label>
                        <input
                          id="db-port"
                          value={dbPort}
                          onChange={(e) => setDbPort(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                        />
                      </div>
                      <div>
                        <label htmlFor="db-name" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Database Name
                        </label>
                        <input
                          id="db-name"
                          value={dbName}
                          onChange={(e) => setDbName(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                        />
                      </div>
                      <div>
                        <label htmlFor="db-user" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Database Username
                        </label>
                        <input
                          id="db-user"
                          value={dbUser}
                          onChange={(e) => setDbUser(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="db-pass" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Database Password (used only to test connection; configure via server env in production)
                        </label>
                        <input
                          id="db-pass"
                          type="password"
                          value={dbPassword}
                          onChange={(e) => setDbPassword(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleTestDb}
                      disabled={testingDb}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#161B26] transition-colors"
                    >
                      <Server className="w-3.5 h-3.5" />
                      {testingDb ? 'Testing Connection...' : 'Test Database Connection'}
                    </button>
                    <span className="text-xs text-slate-500">
                      Installer locks automatically once setup completes.
                    </span>
                  </div>

                  {dbTestState && (
                    <p
                      className={`text-xs p-3 rounded-lg border ${
                        dbTestState.ok
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {dbTestState.message}
                    </p>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">2. Store Identity & Defaults</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Define your public storefront name, SEO tagline, currency, and default appearance.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="store-name" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Store Name
                      </label>
                      <input
                        id="store-name"
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="store-tagline" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Store Tagline / SEO Description
                      </label>
                      <input
                        id="store-tagline"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                      />
                    </div>
                    <div>
                      <label htmlFor="store-email" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Support & Alert Email
                      </label>
                      <input
                        id="store-email"
                        type="email"
                        value={supportEmail}
                        onChange={(e) => setSupportEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="store-currency" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Currency
                        </label>
                        <select
                          id="store-currency"
                          value={currency}
                          onChange={(e) => setCurrency(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                        >
                          <option value="USD">USD ($)</option>
                          <option value="INR">INR (₹)</option>
                          <option value="EUR">EUR (€)</option>
                          <option value="GBP">GBP (£)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="store-theme" className="block text-xs font-medium text-slate-500 mb-1.5">
                          Default Theme
                        </label>
                        <select
                          id="store-theme"
                          value={defaultTheme}
                          onChange={(e) => setDefaultTheme(e.target.value === 'light' ? 'light' : 'dark')}
                          className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                        >
                          <option value="dark">Dark Mode</option>
                          <option value="light">Light Mode</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">3. Super Admin Credentials & Hidden Route</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      The admin panel is never linked from your public storefront. Set a custom private route and owner login.
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="admin-name" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Owner Name
                      </label>
                      <input
                        id="admin-name"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-email" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Super Admin Email
                      </label>
                      <input
                        id="admin-email"
                        type="email"
                        required
                        placeholder="owner@yourdomain.com"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="admin-pass" className="block text-xs font-medium text-slate-500 mb-1.5">
                        Super Admin Password (minimum 8 characters, stored via scrypt hash)
                      </label>
                      <input
                        id="admin-pass"
                        type="password"
                        required
                        minLength={8}
                        placeholder="Choose a strong password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="admin-path" className="block text-xs font-medium text-slate-500 mb-1.5">
                      Hidden Admin URL Path
                    </label>
                    <input
                      id="admin-path"
                      value={adminPath}
                      onChange={(e) => setAdminPath(e.target.value)}
                      placeholder="/admin"
                      className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                    />
                  </div>
                </div>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">4. Choose Active Payment Gateways</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      Only checked gateways appear at checkout. You can toggle gateways or update encrypted API secrets anytime inside the Admin Console.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {gatewayChoices.map((gw) => {
                      const checked = enabledGateways.includes(gw.id);
                      return (
                        <label
                          key={gw.id}
                          className={`flex items-center justify-between gap-4 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#4F6EF7] bg-[#4F6EF7]/5'
                              : 'border-[#E2E8F0] dark:border-[#1E2433]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleGateway(gw.id)}
                              className="w-4 h-4 accent-[#4F6EF7]"
                            />
                            <span className="text-sm font-medium">{gw.name}</span>
                          </div>
                          <span className="text-xs font-mono text-slate-500">
                            {gw.feePercent === 0 ? '0% fee' : `${gw.feePercent}% fee`}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0] dark:border-[#1E2433]">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-[#161B26] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Previous
                </button>

                {step < 4 ? (
                  <button
                    type="button"
                    onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3 | 4))}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors"
                  >
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    {submitting ? 'Installing...' : 'Complete Store Setup'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
