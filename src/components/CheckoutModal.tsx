import React, { useMemo, useState } from 'react';
import { Check, Copy, Lock, Minus, Plus, ShieldCheck, Tag, Trash2, X } from 'lucide-react';
import type { CartItem, Order, PaymentGateway } from '../types';
import { calculateCheckoutTotals, formatCurrency } from '../utils/commerce';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  gateways: PaymentGateway[];
  currency: string;
  defaultName?: string;
  defaultEmail?: string;
  onUpdateQty: (productId: number, variantId: string, delta: number) => void;
  onRemoveItem: (productId: number, variantId: string) => void;
  onOrderCompleted: (order: Order) => void;
  onOpenDashboard: () => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  open,
  onClose,
  cart,
  gateways,
  currency,
  defaultName = '',
  defaultEmail = '',
  onUpdateQty,
  onRemoveItem,
  onOrderCompleted,
  onOpenDashboard,
}) => {
  const [customerName, setCustomerName] = useState(defaultName);
  const [customerEmail, setCustomerEmail] = useState(defaultEmail);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string>(gateways[0]?.id ?? 'crypto_anon');
  const [cryptoCoin, setCryptoCoin] = useState<'BTC' | 'XMR' | 'USDT' | 'LTC'>('USDT');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [copiedText, setCopiedText] = useState('');

  const activeGateway = useMemo(
    () => gateways.find((g) => g.id === selectedGatewayId) ?? gateways[0],
    [gateways, selectedGatewayId]
  );

  const pricedItems = useMemo(
    () =>
      cart.map((item) => ({
        unitPrice: item.product.price + item.variant.priceDelta,
        quantity: item.quantity,
      })),
    [cart]
  );

  const totals = useMemo(
    () =>
      calculateCheckoutTotals(
        pricedItems,
        appliedCoupon?.discountAmount ?? 0,
        activeGateway?.feePercent ?? 0
      ),
    [pricedItems, appliedCoupon, activeGateway]
  );

  if (!open) return null;

  const handleApplyCoupon = async () => {
    setCouponFeedback('');
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal: totals.subtotal }),
      });
      const data = await res.json();
      if (data.valid && data.coupon) {
        setAppliedCoupon({ code: data.coupon.code, discountAmount: data.discountAmount });
        setCouponFeedback(`Applied ${data.coupon.code} (-${formatCurrency(data.discountAmount, currency)})`);
      } else {
        setAppliedCoupon(null);
        setCouponFeedback(data.reason || 'Invalid coupon.');
      }
    } catch {
      setCouponFeedback('Could not validate coupon.');
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!activeGateway) {
      setError('No active payment gateway is available.');
      return;
    }
    if (!customerName.trim() || !customerEmail.includes('@')) {
      setError('Enter your name and a valid delivery email.');
      return;
    }

    setSubmitting(true);
    try {
      const paymentMeta =
        activeGateway.providerType === 'crypto'
          ? `${cryptoCoin} Anonymous Settlement · Verified`
          : activeGateway.providerType === 'upi'
            ? 'Razorpay Encrypted UPI / Card'
            : `${activeGateway.name.split('(')[0].trim()} 3DS Verified`;

      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          gatewayId: activeGateway.id,
          couponCode: appliedCoupon?.code ?? null,
          paymentMeta,
          items: cart.map((item) => ({
            productId: item.product.id,
            variantId: item.variant.id,
            quantity: item.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Checkout failed.');
        return;
      }
      setCompletedOrder(data.order);
      onOrderCompleted(data.order);
    } catch {
      setError('Payment processing error. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyValue = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedText(text);
    window.setTimeout(() => setCopiedText(''), 2000);
  };

  const handleCloseAll = () => {
    setCompletedOrder(null);
    setError('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Encrypted Checkout"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] rounded-xl overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-[#E2E8F0] dark:border-[#1E2433] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#4F6EF7]" />
            <h2 className="text-base font-semibold">
              {completedOrder ? `Order ${completedOrder.orderCode} Confirmed` : 'Encrypted Digital Checkout'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseAll}
            aria-label="Close checkout"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1B2130]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {completedOrder ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F0] dark:border-[#1E2433]">
              <div>
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {completedOrder.status === 'delivered'
                    ? 'Instant Auto-Delivery Complete'
                    : 'Payment Confirmed · Queued for Manual Fulfillment'}
                </p>
                <h3 className="text-2xl font-bold mt-1 font-mono">{completedOrder.orderCode}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Receipt dispatched to {completedOrder.customerEmail} · Ref {completedOrder.encryptedTxHash}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-slate-500 block">Total Paid</span>
                <span className="text-xl font-bold font-mono">
                  {formatCurrency(completedOrder.totalAmount, currency)}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              {completedOrder.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="font-semibold text-sm">
                      {item.productName} <span className="text-slate-500 font-normal">({item.variantName})</span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {item.deliveryMode === 'auto' ? 'Auto Delivered' : 'Manual Fulfillment'}
                    </span>
                  </div>

                  {item.deliveredPayloads.length > 0 ? (
                    <div className="space-y-2 mt-3">
                      {item.deliveredPayloads.map((payload, kIdx) => (
                        <div
                          key={kIdx}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#11141C] border border-emerald-500/30"
                        >
                          <code className="text-xs font-mono text-emerald-600 dark:text-emerald-400 break-all">
                            {payload}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyValue(payload)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1B2130] shrink-0"
                          >
                            {copiedText === payload ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedText === payload ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-2">
                      This manual product is queued with our provisioning team. Your credentials will appear in your Customer Dashboard and email once fulfilled.
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleCloseAll();
                  onOpenDashboard();
                }}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white transition-colors"
              >
                Open Customer Vault
              </button>
              <button
                type="button"
                onClick={handleCloseAll}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1B2130]"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-base font-medium">Your digital cart is empty</p>
            <p className="text-sm text-slate-500">Add a software license, UI kit, or node pack to proceed to checkout.</p>
            <button
              type="button"
              onClick={handleCloseAll}
              className="mt-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#4F6EF7] text-white"
            >
              Browse Catalog
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] dark:divide-[#1E2433]">
            {/* Left Column: Order Summary & Coupon */}
            <div className="lg:col-span-5 p-6 space-y-5 bg-[#F8FAFC] dark:bg-[#0C0F16]">
              <h3 className="text-sm font-semibold">Order Summary</h3>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {cart.map((item) => {
                  const unitPrice = item.product.price + item.variant.priceDelta;
                  return (
                    <div
                      key={`${item.product.id}-${item.variant.id}`}
                      className="flex items-start justify-between gap-3 pb-3 border-b border-[#E2E8F0] dark:border-[#1E2433]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{item.product.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.variant.name} · {item.product.deliveryMode === 'auto' ? 'Auto' : 'Manual'}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.product.name}`}
                            onClick={() => onUpdateQty(item.product.id, item.variant.id, -1)}
                            className="p-1 rounded border border-[#E2E8F0] dark:border-[#1E2433]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-mono w-5 text-center">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.product.name}`}
                            onClick={() => onUpdateQty(item.product.id, item.variant.id, 1)}
                            className="p-1 rounded border border-[#E2E8F0] dark:border-[#1E2433]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.product.name}`}
                            onClick={() => onRemoveItem(item.product.id, item.variant.id)}
                            className="p-1 text-slate-400 hover:text-red-500 ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <span className="text-sm font-mono font-semibold shrink-0">
                        {formatCurrency(unitPrice * item.quantity, currency)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Coupon Input */}
              <div className="space-y-2">
                <label htmlFor="checkout-coupon" className="block text-xs font-medium text-slate-500">
                  Promo / Discount Coupon (try WELCOME15)
                </label>
                <div className="flex gap-2">
                  <input
                    id="checkout-coupon"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 px-3 py-2 text-xs font-mono uppercase rounded-lg bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] bg-white dark:bg-[#11141C] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
                  >
                    <Tag className="w-3.5 h-3.5" />
                    Apply
                  </button>
                </div>
                {couponFeedback && (
                  <p className={`text-xs ${appliedCoupon ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                    {couponFeedback}
                  </p>
                )}
              </div>

              {/* Breakdown */}
              <div className="space-y-2 pt-3 border-t border-[#E2E8F0] dark:border-[#1E2433] text-sm">
                <div className="flex justify-between text-slate-500">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrency(totals.subtotal, currency)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Discount ({appliedCoupon?.code})</span>
                    <span className="font-mono">-{formatCurrency(totals.discountAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-500">
                  <span>Gateway Processing ({activeGateway?.feePercent ?? 0}%)</span>
                  <span className="font-mono">{formatCurrency(totals.gatewayFee, currency)}</span>
                </div>
                <div className="flex justify-between text-base font-bold pt-2 border-t border-[#E2E8F0] dark:border-[#1E2433]">
                  <span>Total Due</span>
                  <span className="font-mono">{formatCurrency(totals.totalAmount, currency)}</span>
                </div>
              </div>
            </div>

            {/* Right Column: Customer & Encrypted Payment Gateways */}
            <div className="lg:col-span-7 p-6 space-y-5">
              {error && (
                <div role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400">
                  {error}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-medium text-slate-500 mb-1.5">
                    Full Name or Alias
                  </label>
                  <input
                    id="checkout-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Alex Mercer"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>
                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-medium text-slate-500 mb-1.5">
                    Delivery Email
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] focus:outline-none focus:border-[#4F6EF7]"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-slate-500">
                  Select Encrypted Payment Method
                </span>
                <div className="space-y-2">
                  {gateways.map((gw) => {
                    const selected = activeGateway?.id === gw.id;
                    return (
                      <label
                        key={gw.id}
                        className={`flex items-start justify-between gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#4F6EF7] bg-[#4F6EF7]/8'
                            : 'border-[#E2E8F0] dark:border-[#1E2433] hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="payment_gateway"
                            checked={selected}
                            onChange={() => setSelectedGatewayId(gw.id)}
                            className="mt-1 accent-[#4F6EF7]"
                          />
                          <div>
                            <div className="text-sm font-medium">{gw.name}</div>
                            <div className="text-xs text-slate-500 mt-0.5">{gw.description}</div>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-slate-500 shrink-0">
                          {gw.feePercent === 0 ? '0% fee' : `+${gw.feePercent}%`}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {activeGateway?.providerType === 'crypto' && (
                <div className="p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium">Choose Anonymous Asset</span>
                    <div className="flex gap-1.5">
                      {(['USDT', 'BTC', 'XMR', 'LTC'] as const).map((coin) => (
                        <button
                          key={coin}
                          type="button"
                          onClick={() => setCryptoCoin(coin)}
                          className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors ${
                            cryptoCoin === coin
                              ? 'bg-[#4F6EF7] text-white'
                              : 'bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]'
                          }`}
                        >
                          {coin}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 font-mono break-all">
                    Deposit Vault ({cryptoCoin}):{' '}
                    <span className="text-slate-900 dark:text-slate-200">
                      {cryptoCoin === 'BTC'
                        ? activeGateway.publicConfig.btcAddress || 'bc1qkv89x4m2z7a3p0l5n9d8c4r2t6y8'
                        : cryptoCoin === 'XMR'
                          ? activeGateway.publicConfig.xmrAddress || '48KryptonPrivateNodeMoneroAddress'
                          : activeGateway.publicConfig.usdtTrc20 || 'TVault9X2pLqR8mK4nV7wY3zB6cF1jH5sA'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>End-to-end TLS 1.3 & AES-256-GCM encrypted settlement ledger. One-time purchase only.</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-5 rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Encrypting & Verifying Payment...'
                  : `Pay ${formatCurrency(totals.totalAmount, currency)} Securely`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
