import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { Coupon, Order, StaffRole } from '../types';
import type { AdminTranslations } from '../utils/adminI18n';
import {
  formatCurrency,
  generatePromoCode,
  hasPermission,
  summarizeCouponPerformance,
  type CouponLifecycleStatus,
} from '../utils/commerce';

interface AdminCouponManagerProps {
  coupons: Coupon[];
  orders: Order[];
  currency: string;
  role: StaffRole;
  t: AdminTranslations;
  getHeaders: () => Record<string, string>;
  onRefresh: () => void;
}

const PERCENT_PRESETS = [10, 15, 20, 25, 50];

function toDateInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function formatShortDate(iso: string | null): string {
  if (!iso) return 'No expiry';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'No expiry';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export const AdminCouponManager: React.FC<AdminCouponManagerProps> = ({
  coupons,
  orders,
  currency,
  role,
  t,
  getHeaders,
  onRefresh,
}) => {
  const canWrite = hasPermission(role, 'coupons:write');

  // Create form state
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountValue, setDiscountValue] = useState('15');
  const [minOrderAmount, setMinOrderAmount] = useState('20');
  const [maxUses, setMaxUses] = useState('100');
  const [expiresAt, setExpiresAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Filtering & interaction state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CouponLifecycleStatus>('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Edit drawer state
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [editType, setEditType] = useState<'percent' | 'fixed'>('percent');
  const [editValue, setEditValue] = useState('15');
  const [editMinOrder, setEditMinOrder] = useState('0');
  const [editMaxUses, setEditMaxUses] = useState('100');
  const [editExpiresAt, setEditExpiresAt] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const performance = useMemo(
    () => summarizeCouponPerformance(coupons, orders),
    [coupons, orders]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | CouponLifecycleStatus, number> = {
      all: coupons.length,
      active: 0,
      paused: 0,
      expired: 0,
      depleted: 0,
    };
    for (const c of coupons) {
      const m = performance.byCode[c.code.trim().toUpperCase()];
      if (m) counts[m.status] += 1;
    }
    return counts;
  }, [coupons, performance]);

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toUpperCase();
    return coupons.filter((c) => {
      const metric = performance.byCode[c.code.trim().toUpperCase()];
      if (statusFilter !== 'all' && metric?.status !== statusFilter) return false;
      if (q && !c.code.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [coupons, performance, searchQuery, statusFilter]);

  const handleGenerateCode = () => {
    const prefix = discountType === 'percent' ? `SAVE${Math.round(Number(discountValue) || 15)}` : 'DEAL';
    setCode(generatePromoCode(prefix, 5));
    setErrorMsg('');
  };

  const handleCopyCode = (promoCode: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(promoCode).catch(() => undefined);
    }
    setCopiedCode(promoCode);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === promoCode ? null : curr));
    }, 1600);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setErrorMsg('');
    setFeedbackMsg('');

    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const numericVal = Number(discountValue);
    if (cleanCode.length < 3) {
      setErrorMsg('Enter or generate a promo code with at least 3 characters.');
      return;
    }
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      setErrorMsg('Discount value must be greater than zero.');
      return;
    }
    if (discountType === 'percent' && numericVal > 100) {
      setErrorMsg('Percentage discount cannot exceed 100%.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          code: cleanCode,
          discountType,
          discountValue: numericVal,
          minOrderAmount: Math.max(0, Number(minOrderAmount) || 0),
          maxUses: Math.max(1, Math.floor(Number(maxUses) || 100)),
          expiresAt: expiresAt ? `${expiresAt}T23:59:59.000Z` : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not create coupon.');
        return;
      }
      setCode('');
      setExpiresAt('');
      setFeedbackMsg(`Promo code ${cleanCode} created and ready for checkout.`);
      onRefresh();
    } catch {
      setErrorMsg('Network error while creating coupon.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setEditType(coupon.discountType);
    setEditValue(String(coupon.discountValue));
    setEditMinOrder(String(coupon.minOrderAmount));
    setEditMaxUses(String(coupon.maxUses));
    setEditExpiresAt(toDateInputValue(coupon.expiresAt));
    setErrorMsg('');
    setFeedbackMsg('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon || !canWrite) return;
    setErrorMsg('');
    setFeedbackMsg('');

    const numericVal = Number(editValue);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      setErrorMsg('Discount value must be greater than zero.');
      return;
    }
    if (editType === 'percent' && numericVal > 100) {
      setErrorMsg('Percentage discount cannot exceed 100%.');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/coupons/${editingCoupon.id}`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({
          discountType: editType,
          discountValue: numericVal,
          minOrderAmount: Math.max(0, Number(editMinOrder) || 0),
          maxUses: Math.max(1, Math.floor(Number(editMaxUses) || 1)),
          expiresAt: editExpiresAt ? `${editExpiresAt}T23:59:59.000Z` : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Failed to update coupon.');
        return;
      }
      setFeedbackMsg(`Updated rules for ${editingCoupon.code}.`);
      setEditingCoupon(null);
      onRefresh();
    } catch {
      setErrorMsg('Network error while saving coupon.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    if (!canWrite) return;
    setErrorMsg('');
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ active: !coupon.active }),
    });
    if (res.ok) {
      setFeedbackMsg(`${coupon.code} is now ${!coupon.active ? 'active' : 'paused'}.`);
      onRefresh();
    }
  };

  const handleDeleteCoupon = async (coupon: Coupon) => {
    if (!canWrite) return;
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    if (res.ok) {
      setDeletingId(null);
      if (editingCoupon?.id === coupon.id) setEditingCoupon(null);
      setFeedbackMsg(`Deleted promo code ${coupon.code}.`);
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight">{t.nav.coupons}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate promotional codes, configure percentage or fixed discounts, and track live checkout redemptions.
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {performance.activeCount} / {coupons.length} active
        </span>
      </div>

      {/* 4-KPI Performance Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
          <p className="text-xs text-slate-500">Active Promo Codes</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1.5" data-testid="coupon-kpi-active">
            {performance.activeCount}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
          <p className="text-xs text-slate-500">Total Redemptions</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1.5" data-testid="coupon-kpi-redemptions">
            {performance.totalRedemptions}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
          <p className="text-xs text-slate-500">Discounts Granted</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1.5 text-amber-600 dark:text-amber-400">
            {formatCurrency(performance.totalDiscountGranted, currency)}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]">
          <p className="text-xs text-slate-500">Attributed Revenue</p>
          <p className="text-xl font-bold font-mono tabular-nums mt-1.5 text-emerald-600 dark:text-emerald-400">
            {formatCurrency(performance.attributedRevenue, currency)}
          </p>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div role="alert" className="px-4 py-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} aria-label="Dismiss error">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {feedbackMsg && (
        <div role="status" className="px-4 py-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 flex items-center justify-between gap-3">
          <span>{feedbackMsg}</span>
          <button type="button" onClick={() => setFeedbackMsg('')} aria-label="Dismiss notification">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Promo Code Generator & Creator Card */}
      {canWrite && (
        <form
          onSubmit={handleCreateCoupon}
          className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Generate &amp; Create Promo Code</h2>
              <p className="text-xs text-slate-500">
                Create a custom code or auto-generate a secure uppercase campaign code.
              </p>
            </div>
            {discountType === 'percent' && (
              <div className="flex items-center gap-1.5" role="group" aria-label="Quick percentage presets">
                <span className="text-[11px] text-slate-500 mr-1">Quick %:</span>
                {PERCENT_PRESETS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setDiscountValue(String(pct))}
                    className={`px-2.5 py-1 text-[11px] font-mono rounded-md border transition-colors ${
                      Number(discountValue) === pct
                        ? 'border-[#4F6EF7] bg-[#4F6EF7]/10 text-[#4F6EF7] dark:text-indigo-300 font-semibold'
                        : 'border-[#E2E8F0] dark:border-[#1E2433] text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="sm:col-span-2">
              <label htmlFor="coupon-code-input" className="block text-xs text-slate-500 mb-1">
                Promo Code
              </label>
              <div className="flex gap-1.5">
                <input
                  id="coupon-code-input"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  placeholder="SPRING25"
                  maxLength={32}
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                />
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  aria-label="Generate random promo code"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E] whitespace-nowrap shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#4F6EF7]" />
                  Generate
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="coupon-type-select" className="block text-xs text-slate-500 mb-1">
                Discount Type
              </label>
              <select
                id="coupon-type-select"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              >
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed ({currency})</option>
              </select>
            </div>

            <div>
              <label htmlFor="coupon-value-input" className="block text-xs text-slate-500 mb-1">
                {discountType === 'percent' ? 'Discount (%)' : `Amount (${currency})`}
              </label>
              <input
                id="coupon-value-input"
                type="number"
                required
                min={1}
                max={discountType === 'percent' ? 100 : 10000}
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <div>
              <label htmlFor="coupon-min-input" className="block text-xs text-slate-500 mb-1">
                Min. Order ({currency})
              </label>
              <input
                id="coupon-min-input"
                type="number"
                min={0}
                step="1"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <div>
              <label htmlFor="coupon-max-input" className="block text-xs text-slate-500 mb-1">
                Max Uses
              </label>
              <input
                id="coupon-max-input"
                type="number"
                min={1}
                step="1"
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E2433]">
            <div className="w-full sm:w-56">
              <label htmlFor="coupon-expiry-input" className="block text-xs text-slate-500 mb-1">
                Expiration Date (optional)
              </label>
              <input
                id="coupon-expiry-input"
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {submitting ? 'Saving...' : t.actions.addCoupon}
            </button>
          </div>
        </form>
      )}

      {/* Inline Edit Panel when modifying an existing coupon */}
      {editingCoupon && canWrite && (
        <form
          onSubmit={handleSaveEdit}
          className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#4F6EF7] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Edit Promo Code: <span className="font-mono text-[#4F6EF7]">{editingCoupon.code}</span>
              </h3>
              <p className="text-xs text-slate-500">
                Adjust discount percentage, redemption cap, minimum spend, or expiration date.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingCoupon(null)}
              aria-label="Close coupon editor"
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label htmlFor="edit-coupon-type" className="block text-xs text-slate-500 mb-1">
                Discount Type
              </label>
              <select
                id="edit-coupon-type"
                value={editType}
                onChange={(e) => setEditType(e.target.value === 'fixed' ? 'fixed' : 'percent')}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              >
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed ({currency})</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-coupon-value" className="block text-xs text-slate-500 mb-1">
                {editType === 'percent' ? 'Discount (%)' : `Amount (${currency})`}
              </label>
              <input
                id="edit-coupon-value"
                type="number"
                required
                min={1}
                max={editType === 'percent' ? 100 : 10000}
                step="0.01"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label htmlFor="edit-coupon-min" className="block text-xs text-slate-500 mb-1">
                Min. Order ({currency})
              </label>
              <input
                id="edit-coupon-min"
                type="number"
                min={0}
                value={editMinOrder}
                onChange={(e) => setEditMinOrder(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label htmlFor="edit-coupon-max" className="block text-xs text-slate-500 mb-1">
                Max Uses
              </label>
              <input
                id="edit-coupon-max"
                type="number"
                min={1}
                value={editMaxUses}
                onChange={(e) => setEditMaxUses(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label htmlFor="edit-coupon-expiry" className="block text-xs text-slate-500 mb-1">
                Expiration Date
              </label>
              <input
                id="edit-coupon-expiry"
                type="date"
                value={editExpiresAt}
                onChange={(e) => setEditExpiresAt(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingCoupon(null)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white disabled:opacity-50"
            >
              {savingEdit ? 'Saving...' : 'Save Coupon Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Lifecycle Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Filter promo codes"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search promo codes..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
          />
        </div>

        <div
          role="group"
          aria-label="Filter coupons by status"
          className="inline-flex items-center p-1 rounded-lg bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'paused', label: 'Paused' },
              { id: 'expired', label: 'Expired' },
              { id: 'depleted', label: 'Maxed' },
            ] as const
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setStatusFilter(tabItem.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tabItem.id
                  ? 'bg-[#4F6EF7] text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {tabItem.label}{' '}
              <span className="font-mono opacity-80">{statusCounts[tabItem.id]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tracked Coupons Table */}
      <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto">
        {filteredCoupons.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-medium">No matching promo codes</p>
            <p className="text-xs text-slate-500">
              Clear your search filter or generate a new promotional discount code above.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
                <th className="py-3 px-4 font-medium">Promo Code</th>
                <th className="py-3 px-4 font-medium">Discount</th>
                <th className="py-3 px-4 font-medium">Usage &amp; Cap</th>
                <th className="py-3 px-4 font-medium">Tracked Orders</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
              {filteredCoupons.map((c) => {
                const metric = performance.byCode[c.code.trim().toUpperCase()];
                const status = metric?.status ?? (c.active ? 'active' : 'paused');
                const usagePct = metric?.usagePercent ?? 0;
                const isCopied = copiedCode === c.code;
                const isConfirmingDelete = deletingId === c.id;

                return (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-[#161B26]">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-xs tracking-wide text-[#0F172A] dark:text-white">
                          {c.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(c.code)}
                          aria-label={`Copy promo code ${c.code}`}
                          className="p-1 rounded text-slate-400 hover:text-[#4F6EF7] transition-colors"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {formatShortDate(c.expiresAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono font-semibold text-xs text-[#4F6EF7]">
                        {c.discountType === 'percent'
                          ? `${c.discountValue}% OFF`
                          : `${formatCurrency(c.discountValue, currency)} OFF`}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {c.minOrderAmount > 0
                          ? `Min. ${formatCurrency(c.minOrderAmount, currency)}`
                          : 'No minimum'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 min-w-[140px]">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                        <span>
                          {c.usedCount} / {c.maxUses}
                        </span>
                        <span className="text-[11px] text-slate-500">{usagePct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#1E2433] mt-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            usagePct >= 100
                              ? 'bg-rose-500'
                              : usagePct >= 80
                                ? 'bg-amber-500'
                                : 'bg-[#4F6EF7]'
                          }`}
                          style={{ width: `${usagePct}%` }}
                        />
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono text-xs font-medium tabular-nums">
                        {formatCurrency(metric?.attributedRevenue ?? 0, currency)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {metric?.trackedOrders ?? 0} {(metric?.trackedOrders ?? 0) === 1 ? 'order' : 'orders'} · -
                        {formatCurrency(metric?.discountGranted ?? 0, currency)}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        disabled={!canWrite || status === 'expired' || status === 'depleted'}
                        onClick={() => handleToggleActive(c)}
                        aria-label={`Toggle status for ${c.code}`}
                        className={`text-xs font-semibold capitalize disabled:cursor-default ${
                          status === 'active'
                            ? 'text-emerald-600 dark:text-emerald-400 hover:underline'
                            : status === 'paused'
                              ? 'text-slate-500 hover:text-[#4F6EF7]'
                              : status === 'expired'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {status === 'depleted' ? 'Maxed Out' : status}
                      </button>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {canWrite ? (
                        isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => handleDeleteCoupon(c)}
                              aria-label={`Confirm delete ${c.code}`}
                              className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-medium"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(c)}
                              aria-label={`Edit promo code ${c.code}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-[#4F6EF7] hover:bg-slate-100 dark:hover:bg-[#1E2536]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(c.id)}
                              aria-label={`Delete promo code ${c.code}`}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-[#1E2536]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-xs text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
