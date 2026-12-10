import type { Coupon, StaffRole } from '../types';

export interface PricedLineItem {
  unitPrice: number;
  quantity: number;
}

export interface CheckoutTotals {
  subtotal: number;
  discountAmount: number;
  gatewayFee: number;
  totalAmount: number;
}

export interface CouponValidationResult {
  valid: boolean;
  reason?: string;
  discountAmount: number;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function evaluateCoupon(
  coupon: Coupon | null | undefined,
  subtotal: number,
  nowIso: string = new Date().toISOString()
): CouponValidationResult {
  if (!coupon) {
    return { valid: false, reason: 'Coupon code not found.', discountAmount: 0 };
  }
  if (!coupon.active) {
    return { valid: false, reason: 'This coupon is currently inactive.', discountAmount: 0 };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return { valid: false, reason: 'This coupon has expired.', discountAmount: 0 };
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, reason: 'Coupon usage limit has been reached.', discountAmount: 0 };
  }
  if (subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      reason: `Minimum order of $${coupon.minOrderAmount.toFixed(2)} required.`,
      discountAmount: 0,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percent') {
    discount = subtotal * (Math.min(100, Math.max(0, coupon.discountValue)) / 100);
  } else {
    discount = Math.min(subtotal, Math.max(0, coupon.discountValue));
  }

  return {
    valid: true,
    discountAmount: roundMoney(discount),
  };
}

export function calculateCheckoutTotals(
  items: PricedLineItem[],
  discountAmount: number,
  gatewayFeePercent: number
): CheckoutTotals {
  const subtotal = roundMoney(
    items.reduce((sum, item) => sum + Math.max(0, item.unitPrice) * Math.max(0, item.quantity), 0)
  );
  const clampedDiscount = roundMoney(Math.min(subtotal, Math.max(0, discountAmount)));
  const discountedSubtotal = roundMoney(subtotal - clampedDiscount);
  const gatewayFee = roundMoney(discountedSubtotal * (Math.max(0, gatewayFeePercent) / 100));
  const totalAmount = roundMoney(discountedSubtotal + gatewayFee);
  return {
    subtotal,
    discountAmount: clampedDiscount,
    gatewayFee,
    totalAmount,
  };
}

export type AdminPermission =
  | 'analytics:read'
  | 'products:read'
  | 'products:write'
  | 'inventory:write'
  | 'orders:read'
  | 'orders:fulfill'
  | 'coupons:write'
  | 'gateways:write'
  | 'suppliers:write'
  | 'chat:reply'
  | 'customers:write'
  | 'notifications:send'
  | 'staff:manage'
  | 'settings:write';

const ROLE_PERMISSIONS: Record<StaffRole, AdminPermission[]> = {
  super_admin: [
    'analytics:read',
    'products:read',
    'products:write',
    'inventory:write',
    'orders:read',
    'orders:fulfill',
    'coupons:write',
    'gateways:write',
    'suppliers:write',
    'chat:reply',
    'customers:write',
    'notifications:send',
    'staff:manage',
    'settings:write',
  ],
  manager: [
    'analytics:read',
    'products:read',
    'products:write',
    'inventory:write',
    'orders:read',
    'orders:fulfill',
    'coupons:write',
    'suppliers:write',
    'chat:reply',
    'customers:write',
    'notifications:send',
  ],
  support: [
    'analytics:read',
    'products:read',
    'orders:read',
    'orders:fulfill',
    'chat:reply',
  ],
  inventory: [
    'analytics:read',
    'products:read',
    'products:write',
    'inventory:write',
    'suppliers:write',
  ],
};

export function hasPermission(role: StaffRole, permission: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function isLowStock(stockCount: number, lowStockThreshold: number): boolean {
  return stockCount <= Math.max(0, lowStockThreshold);
}

export function normalizeAdminPath(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-/]/g, '')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned === 'setup' || cleaned === 'account' || cleaned === 'api') {
    return '/admin';
  }
  return `/${cleaned}`;
}

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  const symbolMap: Record<string, string> = {
    USD: '$',
    INR: '₹',
    EUR: '€',
    GBP: '£',
  };
  const sym = symbolMap[currency] ?? '$';
  return `${sym}${amount.toFixed(2)}`;
}

export function sanitizeExternalUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export type CatalogSortOption = 'featured' | 'bestselling' | 'price_asc' | 'price_desc' | 'rating';

export interface SortableCatalogItem {
  featured: boolean;
  price: number;
  salesCount: number;
  rating: number;
  stockCount: number;
}

export function sortCatalogProducts<T extends SortableCatalogItem>(
  products: T[],
  sortBy: CatalogSortOption
): T[] {
  const list = [...products];
  switch (sortBy) {
    case 'price_asc':
      return list.sort((a, b) => a.price - b.price);
    case 'price_desc':
      return list.sort((a, b) => b.price - a.price);
    case 'bestselling':
      return list.sort((a, b) => b.salesCount - a.salesCount);
    case 'rating':
      return list.sort((a, b) => b.rating - a.rating || b.salesCount - a.salesCount);
    case 'featured':
    default:
      return list.sort((a, b) => {
        if (a.stockCount > 0 !== b.stockCount > 0) return a.stockCount > 0 ? -1 : 1;
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return b.salesCount - a.salesCount;
      });
  }
}

export function getDiscountPercent(
  price: number,
  compareAtPrice: number | null | undefined
): number {
  if (!compareAtPrice || compareAtPrice <= price || compareAtPrice <= 0) {
    return 0;
  }
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function sanitizeImageOrAssetUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) &&
    !trimmed.includes('..') &&
    !trimmed.includes('\\')
  ) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed) ?? '';
}

export interface ResolvedProductSeo {
  metaTitle: string;
  metaDescription: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  hasCustomSeo: boolean;
}

export function resolveProductSeo(
  product: {
    name: string;
    shortDescription: string;
    imageUrl: string;
    metaTitle?: string;
    metaDescription?: string;
    ogTitle?: string;
    ogDescription?: string;
    ogImage?: string;
  },
  storeName: string
): ResolvedProductSeo {
  const defaultTitle = `${product.name} — ${storeName}`;
  const defaultDesc = product.shortDescription;
  const metaTitle = (product.metaTitle || '').trim() || defaultTitle;
  const metaDescription = (product.metaDescription || '').trim() || defaultDesc;
  const ogTitle = (product.ogTitle || '').trim() || metaTitle;
  const ogDescription = (product.ogDescription || '').trim() || metaDescription;
  const ogImage = sanitizeImageOrAssetUrl(product.ogImage || '') || product.imageUrl;
  const hasCustomSeo = Boolean(
    (product.metaTitle || '').trim() ||
      (product.metaDescription || '').trim() ||
      (product.ogTitle || '').trim() ||
      (product.ogDescription || '').trim() ||
      (product.ogImage || '').trim()
  );

  return {
    metaTitle,
    metaDescription,
    ogTitle,
    ogDescription,
    ogImage,
    hasCustomSeo,
  };
}

export type CouponLifecycleStatus = 'active' | 'paused' | 'expired' | 'depleted';

export function generatePromoCode(prefix: string = 'PROMO', length: number = 6): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const cleanPrefix = prefix
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10);
  const safeLen = Math.max(4, Math.min(12, Math.floor(length)));
  let suffix = '';
  const bytes = new Uint8Array(safeLen);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < safeLen; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < safeLen; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return cleanPrefix ? `${cleanPrefix}-${suffix}` : suffix;
}

export function getCouponStatus(
  coupon: Coupon,
  nowIso: string = new Date().toISOString()
): CouponLifecycleStatus {
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < new Date(nowIso).getTime()) {
    return 'expired';
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) {
    return 'depleted';
  }
  return coupon.active ? 'active' : 'paused';
}

export interface CouponPerformanceMetric {
  couponId: number;
  code: string;
  status: CouponLifecycleStatus;
  usagePercent: number;
  trackedOrders: number;
  discountGranted: number;
  attributedRevenue: number;
}

export interface CouponPerformanceSummary {
  activeCount: number;
  totalRedemptions: number;
  totalDiscountGranted: number;
  attributedRevenue: number;
  byCode: Record<string, CouponPerformanceMetric>;
}

export function summarizeCouponPerformance(
  coupons: Coupon[],
  orders: Array<{
    couponCode: string | null;
    discountAmount: number;
    totalAmount: number;
    status: string;
  }>,
  nowIso: string = new Date().toISOString()
): CouponPerformanceSummary {
  const orderStats = new Map<string, { orders: number; discount: number; revenue: number }>();
  for (const order of orders) {
    if (!order.couponCode || order.status === 'refunded') continue;
    const key = order.couponCode.trim().toUpperCase();
    const cur = orderStats.get(key) ?? { orders: 0, discount: 0, revenue: 0 };
    cur.orders += 1;
    cur.discount = roundMoney(cur.discount + Math.max(0, order.discountAmount));
    cur.revenue = roundMoney(cur.revenue + Math.max(0, order.totalAmount));
    orderStats.set(key, cur);
  }

  let activeCount = 0;
  let totalRedemptions = 0;
  let totalDiscountGranted = 0;
  let attributedRevenue = 0;
  const byCode: Record<string, CouponPerformanceMetric> = {};

  for (const c of coupons) {
    const codeKey = c.code.trim().toUpperCase();
    const status = getCouponStatus(c, nowIso);
    if (status === 'active') activeCount += 1;
    totalRedemptions += Math.max(0, c.usedCount);

    const stats = orderStats.get(codeKey) ?? { orders: 0, discount: 0, revenue: 0 };
    totalDiscountGranted = roundMoney(totalDiscountGranted + stats.discount);
    attributedRevenue = roundMoney(attributedRevenue + stats.revenue);

    const usagePercent =
      c.maxUses > 0 ? Math.min(100, Math.round((c.usedCount / c.maxUses) * 100)) : 0;

    byCode[codeKey] = {
      couponId: c.id,
      code: c.code,
      status,
      usagePercent,
      trackedOrders: stats.orders,
      discountGranted: stats.discount,
      attributedRevenue: stats.revenue,
    };
  }

  return {
    activeCount,
    totalRedemptions,
    totalDiscountGranted,
    attributedRevenue,
    byCode,
  };
}



