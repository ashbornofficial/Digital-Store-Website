import React, { useState } from 'react';
import {
  Check,
  Download,
  KeyRound,
  Mail,
  Plus,
  Send,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  ChatMessage,
  ChatThread,
  CustomerProfile,
  EmailLog,
  LicenseKeyItem,
  Order,
  PaymentGateway,
  Product,
  PushNotification,
  StaffMember,
  StaffRole,
  StoreSettings,
  Supplier,
} from '../types';
import type { AdminTranslations } from '../utils/adminI18n';
import { formatCurrency, hasPermission } from '../utils/commerce';
import { exportInventoryToExcel, exportOrdersToExcel, exportOrdersToPdf } from '../utils/exporters';

interface AdminHeadersFn {
  (): Record<string, string>;
}

// ==================== PRODUCTS & KEY POOLS TAB ====================
export const AdminProductsTab: React.FC<{
  products: Product[];
  suppliers: Supplier[];
  currency: string;
  storeName: string;
  role: StaffRole;
  t: AdminTranslations;
  getHeaders: AdminHeadersFn;
  onRefresh: () => void;
}> = ({ products, suppliers, currency, storeName, role, t, getHeaders, onRefresh }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Software Licenses');
  const [price, setPrice] = useState('49');
  const [deliveryMode, setDeliveryMode] = useState<'auto' | 'manual'>('auto');
  const [manualStock, setManualStock] = useState('10');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [supplierId, setSupplierId] = useState<string>('');
  const [shortDesc, setShortDesc] = useState('');
  const [initialKeys, setInitialKeys] = useState('');
  const [selectedPoolProduct, setSelectedPoolProduct] = useState<Product | null>(null);
  const [poolKeys, setPoolKeys] = useState<LicenseKeyItem[]>([]);
  const [newKeysText, setNewKeysText] = useState('');
  const [feedback, setFeedback] = useState('');

  const canWrite = hasPermission(role, 'products:write');

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({
        name,
        category,
        price: Number(price),
        deliveryMode,
        manualStock: Number(manualStock),
        lowStockThreshold: Number(lowStockThreshold),
        supplierId: supplierId ? Number(supplierId) : null,
        shortDescription: shortDesc,
        description: shortDesc,
        initialKeys,
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setName('');
      setShortDesc('');
      setInitialKeys('');
      setFeedback('Product saved to inventory.');
      onRefresh();
    }
  };

  const openKeyPool = async (product: Product) => {
    setSelectedPoolProduct(product);
    const res = await fetch(`/api/admin/products/${product.id}/keys`, { headers: getHeaders() });
    if (res.ok) {
      const data = await res.json();
      setPoolKeys(data.keys || []);
    }
  };

  const handleAddKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoolProduct || !newKeysText.trim()) return;
    const res = await fetch(`/api/admin/products/${selectedPoolProduct.id}/keys`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ keys: newKeysText }),
    });
    if (res.ok) {
      const data = await res.json();
      setPoolKeys(data.keys || []);
      setNewKeysText('');
      onRefresh();
    }
  };

  const handleToggleMode = async (product: Product) => {
    const nextMode = product.deliveryMode === 'auto' ? 'manual' : 'auto';
    await fetch(`/api/admin/products/${product.id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ deliveryMode: nextMode }),
    });
    onRefresh();
  };

  const handleDeleteProduct = async (productId: number) => {
    await fetch(`/api/admin/products/${productId}`, { method: 'DELETE', headers: getHeaders() });
    onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{t.nav.products}</h2>
          <p className="text-xs text-slate-500">Manage one-time digital goods, auto serial key pools, and manual stock.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportInventoryToExcel(storeName, products)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
          >
            <Download className="w-3.5 h-3.5" />
            {t.actions.exportExcel}
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.actions.addProduct}
            </button>
          )}
        </div>
      </div>

      {feedback && <p className="text-xs text-emerald-600 dark:text-emerald-400">{feedback}</p>}

      {showAdd && canWrite && (
        <form
          onSubmit={handleCreateProduct}
          className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-xs text-slate-500 mb-1">Product Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Category</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Price ({currency})</label>
            <input
              type="number"
              step="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Delivery Mode</label>
            <select
              value={deliveryMode}
              onChange={(e) => setDeliveryMode(e.target.value === 'manual' ? 'manual' : 'auto')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              <option value="auto">{t.labels.autoDelivery}</option>
              <option value="manual">{t.labels.manualDelivery}</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Low-Stock Alert Threshold</label>
            <input
              type="number"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Supplier</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              <option value="">Direct / Internal</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-slate-500 mb-1">Description</label>
            <input
              required
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              placeholder="Concise description of the digital product..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
          </div>
          {deliveryMode === 'auto' ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs text-slate-500 mb-1">
                Initial License Keys / Download Codes (one per line)
              </label>
              <textarea
                rows={3}
                value={initialKeys}
                onChange={(e) => setInitialKeys(e.target.value)}
                placeholder={'KEY-AAAA-1111\nKEY-BBBB-2222'}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-slate-500 mb-1">Manual Stock Capacity</label>
              <input
                type="number"
                value={manualStock}
                onChange={(e) => setManualStock(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
          )}
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-xs rounded-lg border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white"
            >
              Save Product
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">Delivery Mode</th>
              <th className="py-3 px-4 font-medium text-right">Price</th>
              <th className="py-3 px-4 font-medium text-right">Stock</th>
              <th className="py-3 px-4 font-medium text-right">Sales</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
            {products.map((p) => {
              const low = p.stockCount <= p.lowStockThreshold;
              return (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-[#161B26]">
                  <td className="py-3 px-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      {p.category} · {p.supplierName || 'Direct'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <button
                      type="button"
                      disabled={!canWrite}
                      onClick={() => handleToggleMode(p)}
                      className="text-[#4F6EF7] hover:underline disabled:no-underline disabled:text-slate-500"
                    >
                      {p.deliveryMode === 'auto' ? t.labels.autoDelivery : t.labels.manualDelivery}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{formatCurrency(p.price, currency)}</td>
                  <td className="py-3 px-4 text-right font-mono">
                    <span className={low ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''}>
                      {p.stockCount} {low ? '(Low)' : ''}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{p.salesCount}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      {p.deliveryMode === 'auto' && (
                        <button
                          type="button"
                          onClick={() => openKeyPool(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1E2536]"
                        >
                          <KeyRound className="w-3 h-3" />
                          {t.labels.stockPool}
                        </button>
                      )}
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* License Key Pool Drawer */}
      {selectedPoolProduct && (
        <div className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#4F6EF7]/40 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">
                {t.labels.stockPool}: {selectedPoolProduct.name}
              </h3>
              <p className="text-xs text-slate-500">
                Available: {poolKeys.filter((k) => k.status === 'available').length} · Dispensed:{' '}
                {poolKeys.filter((k) => k.status === 'dispensed').length}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPoolProduct(null)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Close
            </button>
          </div>
          {hasPermission(role, 'inventory:write') && (
            <form onSubmit={handleAddKeys} className="space-y-2">
              <textarea
                rows={3}
                value={newKeysText}
                onChange={(e) => setNewKeysText(e.target.value)}
                placeholder="Paste additional serial keys or download links (one per line)..."
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white"
              >
                Import Keys into Pool
              </button>
            </form>
          )}
          <div className="max-h-48 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1E2433] text-xs font-mono">
            {poolKeys.map((k) => (
              <div key={k.id} className="py-2 flex items-center justify-between gap-2">
                <span className={k.status === 'dispensed' ? 'text-slate-400 line-through' : ''}>{k.keyValue}</span>
                <span className={k.status === 'available' ? 'text-emerald-500' : 'text-slate-500'}>
                  {k.status === 'available' ? 'Available' : `Sent (${k.orderCode})`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ==================== ORDERS & MANUAL FULFILLMENT TAB ====================
export const AdminOrdersTab: React.FC<{
  orders: Order[];
  currency: string;
  storeName: string;
  role: StaffRole;
  t: AdminTranslations;
  getHeaders: AdminHeadersFn;
  onRefresh: () => void;
}> = ({ orders, currency, storeName, role, t, getHeaders, onRefresh }) => {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [fulfillingOrder, setFulfillingOrder] = useState<Order | null>(null);
  const [payloadText, setPayloadText] = useState('');
  const [noteText, setNoteText] = useState('Provisioned & verified by staff desk.');

  const filtered = orders.filter((o) => statusFilter === 'all' || o.status === statusFilter);
  const canFulfill = hasPermission(role, 'orders:fulfill');

  const handleFulfillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfillingOrder || !payloadText.trim()) return;
    const res = await fetch(`/api/admin/orders/${fulfillingOrder.id}/fulfill`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ payload: payloadText.trim(), note: noteText.trim() }),
    });
    if (res.ok) {
      setFulfillingOrder(null);
      setPayloadText('');
      onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{t.nav.orders}</h2>
          <p className="text-xs text-slate-500">Encrypted transaction ledger with manual fulfillment dispatch.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433]"
          >
            <option value="all">All Statuses</option>
            <option value="pending_manual">Pending Manual</option>
            <option value="delivered">Delivered</option>
            <option value="refunded">Refunded</option>
          </select>
          <button
            type="button"
            onClick={() => exportOrdersToPdf(storeName, filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
          >
            <Download className="w-3.5 h-3.5" />
            {t.actions.exportPdf}
          </button>
          <button
            type="button"
            onClick={() => exportOrdersToExcel(storeName, filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-[#1E2433] hover:bg-slate-100 dark:hover:bg-[#1A202E]"
          >
            <Download className="w-3.5 h-3.5" />
            {t.actions.exportExcel}
          </button>
        </div>
      </div>

      {fulfillingOrder && (
        <form
          onSubmit={handleFulfillSubmit}
          className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#4F6EF7] space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              Manual Fulfillment — {fulfillingOrder.orderCode} ({fulfillingOrder.customerEmail})
            </h3>
            <button type="button" onClick={() => setFulfillingOrder(null)} className="text-xs text-slate-500">
              Cancel
            </button>
          </div>
          <textarea
            required
            rows={3}
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            placeholder="Paste private credentials, WireGuard config link, or license certificate payload..."
            className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
          <input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Delivery note for customer email"
            className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white"
          >
            <Check className="w-3.5 h-3.5" />
            Dispatch & Email Customer
          </button>
        </form>
      )}

      <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
              <th className="py-3 px-4 font-medium">Order / Encrypted Ref</th>
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Gateway</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Total</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-[#161B26]">
                <td className="py-3 px-4">
                  <div className="font-mono font-semibold text-xs">{o.orderCode}</div>
                  <div className="font-mono text-[11px] text-slate-500">{o.encryptedTxHash}</div>
                </td>
                <td className="py-3 px-4">
                  <div className="text-xs font-medium">{o.customerName}</div>
                  <div className="text-xs text-slate-500">{o.customerEmail}</div>
                </td>
                <td className="py-3 px-4 text-xs">
                  <div>{o.gatewayName.split('(')[0].trim()}</div>
                  <div className="text-slate-500">{o.deliveryMode.toUpperCase()}</div>
                </td>
                <td className="py-3 px-4 text-xs font-medium">
                  <span
                    className={
                      o.status === 'delivered'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : o.status === 'pending_manual'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-slate-500'
                    }
                  >
                    {o.status === 'pending_manual' ? 'Pending Manual' : o.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono font-semibold">
                  {formatCurrency(o.totalAmount, currency)}
                </td>
                <td className="py-3 px-4 text-right">
                  {o.status === 'pending_manual' && canFulfill ? (
                    <button
                      type="button"
                      onClick={() => setFulfillingOrder(o)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#4F6EF7] hover:bg-[#3E5CE6] text-white whitespace-nowrap"
                    >
                      {t.actions.fulfillOrder}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Completed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ==================== PAYMENT GATEWAYS TAB ====================
export const AdminGatewaysTab: React.FC<{
  gateways: PaymentGateway[];
  role: StaffRole;
  t: AdminTranslations;
  getHeaders: AdminHeadersFn;
  onRefresh: () => void;
}> = ({ gateways, role, t, getHeaders, onRefresh }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feeInput, setFeeInput] = useState('0');
  const [secretInput, setSecretInput] = useState('');
  const [publicVal, setPublicVal] = useState('');

  const canManage = hasPermission(role, 'gateways:write');

  const handleToggle = async (gw: PaymentGateway) => {
    if (!canManage) return;
    await fetch(`/api/admin/gateways/${gw.id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ enabled: !gw.enabled }),
    });
    onRefresh();
  };

  const openEditor = (gw: PaymentGateway) => {
    setEditingId(gw.id);
    setFeeInput(String(gw.feePercent));
    setSecretInput('');
    setPublicVal(JSON.stringify(gw.publicConfig, null, 2));
  };

  const saveConfig = async (gwId: string) => {
    let parsedConfig: Record<string, string> | undefined;
    try {
      parsedConfig = JSON.parse(publicVal);
    } catch {
      parsedConfig = undefined;
    }
    await fetch(`/api/admin/gateways/${gwId}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({
        feePercent: Number(feeInput),
        publicConfig: parsedConfig,
        secretKey: secretInput.trim() || undefined,
      }),
    });
    setEditingId(null);
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold">{t.labels.encryptedGateways}</h2>
        <p className="text-xs text-slate-500">
          Choose which payment processors appear at checkout. API secrets are encrypted at rest with AES-256-GCM.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {gateways.map((gw) => (
          <div
            key={gw.id}
            className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">{gw.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{gw.description}</p>
              </div>
              <button
                type="button"
                disabled={!canManage}
                onClick={() => handleToggle(gw)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  gw.enabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-200 dark:bg-[#1A202E] text-slate-600 dark:text-slate-400'
                }`}
              >
                {gw.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-[#E2E8F0] dark:border-[#1E2433]">
              <span className="font-mono">
                Fee: {gw.feePercent}% · {gw.hasSecretConfigured ? 'AES-256 Secret Saved' : 'No Secret Set'}
              </span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => (editingId === gw.id ? setEditingId(null) : openEditor(gw))}
                  className="text-[#4F6EF7] font-medium hover:underline"
                >
                  {editingId === gw.id ? 'Close' : 'Configure'}
                </button>
              )}
            </div>

            {editingId === gw.id && canManage && (
              <div className="space-y-2.5 pt-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Processing Fee (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={feeInput}
                    onChange={(e) => setFeeInput(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Public Config JSON (Wallets / Key ID)
                  </label>
                  <textarea
                    rows={3}
                    value={publicVal}
                    onChange={(e) => setPublicVal(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Update Private API / Webhook Secret (encrypted server-side)
                  </label>
                  <input
                    type="password"
                    value={secretInput}
                    onChange={(e) => setSecretInput(e.target.value)}
                    placeholder="Leave blank to keep existing encrypted secret"
                    className="w-full px-3 py-1.5 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => saveConfig(gw.id)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white"
                >
                  Encrypt & Save Gateway
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ==================== SUPPLIERS, CUSTOMERS, CHAT, NOTIFICATIONS, STAFF, SETTINGS ====================
export const AdminOperationsSection: React.FC<{
  tab: 'suppliers' | 'customers' | 'chat' | 'notifications' | 'staff' | 'settings';
  suppliers: Supplier[];
  products: Product[];
  customers: CustomerProfile[];
  chatThreads: ChatThread[];
  emailLogs: EmailLog[];
  pushNotifications: PushNotification[];
  staffMembers: StaffMember[];
  settings: StoreSettings;
  role: StaffRole;
  t: AdminTranslations;
  getHeaders: AdminHeadersFn;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
}> = ({
  tab,
  suppliers,
  products,
  customers,
  chatThreads,
  emailLogs,
  pushNotifications,
  staffMembers,
  settings,
  role,
  t,
  getHeaders,
  onRefresh,
  onNavigate,
}) => {
  // Supplier form
  const [supName, setSupName] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supLead, setSupLead] = useState('12');

  // Chat state
  const [activeThreadId, setActiveThreadId] = useState<number | null>(chatThreads[0]?.id ?? null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatReply, setChatReply] = useState('');

  // Push broadcast state
  const [pushTitle, setPushTitle] = useState('');
  const [pushMsg, setPushMsg] = useState('');

  // Staff invite state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRole>('support');

  // Settings state
  const [storeNameIn, setStoreNameIn] = useState(settings.storeName);
  const [adminPathIn, setAdminPathIn] = useState(settings.adminPath);
  const [seoTitleIn, setSeoTitleIn] = useState(settings.seoTitle);
  const [announcementIn, setAnnouncementIn] = useState(settings.announcementText);
  const [statusNote, setStatusNote] = useState('');

  const loadThread = async (threadId: number) => {
    setActiveThreadId(threadId);
    const res = await fetch(`/api/admin/chat/${threadId}/messages`, { headers: getHeaders() });
    if (res.ok) {
      const data = await res.json();
      setChatMessages(data.messages || []);
    }
  };

  if (tab === 'suppliers') {
    const lowStock = products.filter((p) => p.stockCount <= p.lowStockThreshold);
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-bold">{t.nav.suppliers}</h2>
        {lowStock.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <ShieldAlert className="w-4 h-4" />
              Low-Stock Inventory Requiring Replenishment ({lowStock.length})
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {lowStock.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-white/80 dark:bg-[#11141C]">
                  <span>
                    {p.name} (<span className="font-mono font-semibold">{p.stockCount}</span> left)
                  </span>
                  {p.supplierId && (
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/admin/suppliers/${p.supplierId}/restock-alert`, {
                          method: 'POST',
                          headers: getHeaders(),
                          body: JSON.stringify({ productName: p.name }),
                        });
                        setStatusNote(`Restock email sent to supplier for ${p.name}.`);
                        onRefresh();
                      }}
                      className="text-[#4F6EF7] font-medium hover:underline shrink-0"
                    >
                      Email Supplier
                    </button>
                  )}
                </div>
              ))}
            </div>
            {statusNote && <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusNote}</p>}
          </div>
        )}

        {hasPermission(role, 'suppliers:write') && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch('/api/admin/suppliers', {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({
                  name: supName,
                  contactEmail: supEmail,
                  leadTimeHours: Number(supLead),
                }),
              });
              setSupName('');
              setSupEmail('');
              onRefresh();
            }}
            className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] grid sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-slate-500 mb-1">Supplier Name</label>
              <input
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Restock Alert Email</label>
              <input
                type="email"
                required
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Lead Time (hrs)</label>
              <input
                type="number"
                value={supLead}
                onChange={(e) => setSupLead(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <button type="submit" className="py-2 px-4 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white">
              {t.actions.addSupplier}
            </button>
          </form>
        )}

        <div className="grid md:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <div key={s.id} className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-2">
              <div className="font-semibold text-sm">{s.name}</div>
              <div className="text-xs text-slate-500">{s.contactEmail}</div>
              <div className="text-xs font-mono text-slate-500">Lead Time: {s.leadTimeHours}h · {s.category}</div>
              <button
                type="button"
                onClick={async () => {
                  await fetch(`/api/admin/suppliers/${s.id}/restock-alert`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ productName: `${s.category} Stock Pool` }),
                  });
                  setStatusNote(`Restock request emailed to ${s.contactEmail}.`);
                  onRefresh();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4F6EF7] hover:underline pt-1"
              >
                <Mail className="w-3.5 h-3.5" />
                Send Restock Request
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'customers') {
    const canWrite = hasPermission(role, 'customers:write');
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold">{t.nav.customers}</h2>
        <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Lifetime Spend</th>
                <th className="py-3 px-4 text-right">Risk Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
              {customers.map((c) => (
                <tr key={c.email}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-xs">{c.name}</div>
                    <div className="text-xs text-slate-500">{c.email}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{c.orderCount}</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">
                    {formatCurrency(c.totalSpent, settings.currency)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={!canWrite}
                      onClick={async () => {
                        await fetch('/api/admin/customers/blacklist', {
                          method: 'POST',
                          headers: getHeaders(),
                          body: JSON.stringify({ email: c.email, name: c.name, blacklisted: !c.isBlacklisted }),
                        });
                        onRefresh();
                      }}
                      className={`text-xs font-medium ${c.isBlacklisted ? 'text-red-500' : 'text-emerald-500'}`}
                    >
                      {c.isBlacklisted ? 'Blacklisted (Unblock)' : 'Verified (Blacklist)'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'chat') {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-bold">{t.nav.chat}</h2>
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
            {chatThreads.map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => loadThread(th.id)}
                className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-[#161B26] ${
                  activeThreadId === th.id ? 'bg-[#4F6EF7]/10' : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">{th.customerName}</span>
                  <span className={th.status === 'open' ? 'text-amber-500' : 'text-emerald-500'}>{th.status}</span>
                </div>
                <p className="text-xs text-slate-500 truncate mt-1">{th.lastMessage}</p>
              </button>
            ))}
          </div>
          <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] p-5 flex flex-col justify-between min-h-[340px]">
            <div className="space-y-3 overflow-y-auto max-h-64">
              {chatMessages.length === 0 ? (
                <p className="text-xs text-slate-500">Select a conversation on the left to inspect and reply.</p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className={m.senderType === 'staff' ? 'text-right' : 'text-left'}>
                    <span className="text-[11px] text-slate-500 block mb-1">{m.senderName}</span>
                    <span
                      className={`inline-block px-3 py-2 rounded-lg text-xs ${
                        m.senderType === 'staff'
                          ? 'bg-[#4F6EF7] text-white'
                          : 'bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]'
                      }`}
                    >
                      {m.body}
                    </span>
                  </div>
                ))
              )}
            </div>
            {activeThreadId && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!chatReply.trim()) return;
                  const res = await fetch(`/api/admin/chat/${activeThreadId}/reply`, {
                    method: 'POST',
                    headers: getHeaders(),
                    body: JSON.stringify({ body: chatReply.trim() }),
                  });
                  if (res.ok) {
                    const data = await res.json();
                    setChatMessages(data.messages || []);
                    setChatReply('');
                    onRefresh();
                  }
                }}
                className="flex gap-2 pt-4 mt-4 border-t border-[#E2E8F0] dark:border-[#1E2433]"
              >
                <input
                  value={chatReply}
                  onChange={(e) => setChatReply(e.target.value)}
                  placeholder="Write staff reply..."
                  className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'notifications') {
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-bold">{t.nav.notifications}</h2>
        {hasPermission(role, 'notifications:send') && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch('/api/admin/notifications/broadcast', {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ title: pushTitle, message: pushMsg, audience: 'all' }),
              });
              setPushTitle('');
              setPushMsg('');
              onRefresh();
            }}
            className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3"
          >
            <h3 className="text-sm font-semibold">{t.actions.sendBroadcast}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={pushTitle}
                onChange={(e) => setPushTitle(e.target.value)}
                placeholder="Alert Title (e.g. Flash Restock Live)"
                className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
              <input
                required
                value={pushMsg}
                onChange={(e) => setPushMsg(e.target.value)}
                placeholder="Message delivered to all storefront visitors & customers"
                className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
              />
            </div>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white">
              {t.actions.sendBroadcast}
            </button>
          </form>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3">
            <h3 className="text-sm font-semibold">Automated Email Dispatch Log</h3>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433] max-h-80 overflow-y-auto">
              {emailLogs.map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">{log.subject}</span>
                    <span className="text-emerald-500 shrink-0">{log.status}</span>
                  </div>
                  <div className="text-slate-500">To: {log.recipient}</div>
                  <p className="text-slate-500">{log.bodyPreview}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-3">
            <h3 className="text-sm font-semibold">Sent Push Broadcasts</h3>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
              {pushNotifications.map((p) => (
                <div key={p.id} className="py-2.5 text-xs">
                  <div className="font-semibold">{p.title}</div>
                  <p className="text-slate-500 mt-0.5">{p.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'staff') {
    const canManage = hasPermission(role, 'staff:manage');
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-bold">{t.nav.staff}</h2>
        {canManage && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch('/api/admin/staff', {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({
                  name: staffName,
                  email: staffEmail,
                  password: staffPassword,
                  role: staffRole,
                }),
              });
              setStaffName('');
              setStaffEmail('');
              setStaffPassword('');
              onRefresh();
            }}
            className="p-4 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] grid sm:grid-cols-5 gap-3 items-end"
          >
            <input
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff Name"
              className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="staff@store.com"
              className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
            <input
              type="password"
              required
              minLength={8}
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              placeholder="Password (8+ chars)"
              className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            />
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value as StaffRole)}
              className="px-3 py-2 text-xs rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
            >
              <option value="super_admin">Super Admin</option>
              <option value="manager">Manager</option>
              <option value="support">Support Agent</option>
              <option value="inventory">Inventory Clerk</option>
            </select>
            <button type="submit" className="py-2 px-4 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white">
              {t.actions.addStaff}
            </button>
          </form>
        )}

        <div className="rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#1E2433] text-xs text-slate-500">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Last Sign-In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2433]">
              {staffMembers.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-xs">{m.name}</div>
                    <div className="text-xs text-slate-500">{m.email}</div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">{m.role}</td>
                  <td className="py-3 px-4 text-xs text-emerald-500">{m.active ? 'Active' : 'Suspended'}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-500">
                    {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleDateString() : 'Never'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Store Settings & Security Lock Status
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold">{t.nav.settings}</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await fetch('/api/admin/settings', {
            method: 'PATCH',
            headers: getHeaders(),
            body: JSON.stringify({
              storeName: storeNameIn,
              adminPath: adminPathIn,
              seoTitle: seoTitleIn,
              announcementText: announcementIn,
            }),
          });
          if (res.ok) {
            setStatusNote('Store settings and SEO metadata updated.');
            onRefresh();
          }
        }}
        className="p-6 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] space-y-4 max-w-2xl"
      >
        <div>
          <label className="block text-xs text-slate-500 mb-1">Store Name</label>
          <input
            value={storeNameIn}
            onChange={(e) => setStoreNameIn(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Hidden Admin Path</label>
          <input
            value={adminPathIn}
            onChange={(e) => setAdminPathIn(e.target.value)}
            className="w-full px-3.5 py-2 text-sm font-mono rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">SEO Page Title</label>
          <input
            value={seoTitleIn}
            onChange={(e) => setSeoTitleIn(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Top Announcement Banner</label>
          <input
            value={announcementIn}
            onChange={(e) => setAnnouncementIn(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg bg-[#F8FAFC] dark:bg-[#090B10] border border-[#E2E8F0] dark:border-[#1E2433]"
          />
        </div>
        {statusNote && <p className="text-xs text-emerald-500">{statusNote}</p>}
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={!hasPermission(role, 'settings:write')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#4F6EF7] text-white disabled:opacity-40"
          >
            Save Store Settings
          </button>
        </div>
      </form>

      <div className="p-5 rounded-xl bg-white dark:bg-[#11141C] border border-[#E2E8F0] dark:border-[#1E2433] max-w-2xl space-y-1.5">
        <h3 className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
          One-Time Setup Installer Auto-Deleted &amp; Permanently Locked
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Upon completing initial setup, the standalone installer file (setup-installer.mjs) is automatically deleted from disk and .data/install.lock permanently disables /setup and /api/admin/claim so no visitor can re-run installation or hijack Super Admin access.
        </p>
      </div>
    </div>
  );
};
