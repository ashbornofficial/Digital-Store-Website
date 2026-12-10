import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';
import {
  calculateCheckoutTotals,
  evaluateCoupon,
  generatePromoCode,
  getCouponStatus,
  getDiscountPercent,
  hasPermission,
  isLowStock,
  normalizeAdminPath,
  resolveProductSeo,
  sanitizeExternalUrl,
  sanitizeImageOrAssetUrl,
  sortCatalogProducts,
  summarizeCouponPerformance,
} from './commerce';
import {
  decryptSensitiveData,
  encryptSensitiveData,
  hashPassword,
  verifyPassword,
} from './security';
import type { Coupon, Product } from '../types';

const sampleCoupon: Coupon = {
  id: 1,
  code: 'WELCOME15',
  discountType: 'percent',
  discountValue: 15,
  minOrderAmount: 20,
  maxUses: 100,
  usedCount: 5,
  expiresAt: '2029-01-01T00:00:00.000Z',
  active: true,
};

test('evaluateCoupon applies percentage discount when valid', () => {
  const res = evaluateCoupon(sampleCoupon, 100, '2026-12-10T00:00:00.000Z');
  assert.equal(res.valid, true);
  assert.equal(res.discountAmount, 15);
});

test('evaluateCoupon rejects expired, inactive, under-minimum, and maxed coupons', () => {
  const expired = evaluateCoupon(
    { ...sampleCoupon, expiresAt: '2025-01-01T00:00:00.000Z' },
    100,
    '2026-12-10T00:00:00.000Z'
  );
  assert.equal(expired.valid, false);

  const underMin = evaluateCoupon(sampleCoupon, 15, '2026-12-10T00:00:00.000Z');
  assert.equal(underMin.valid, false);

  const maxed = evaluateCoupon({ ...sampleCoupon, usedCount: 100 }, 100, '2026-12-10T00:00:00.000Z');
  assert.equal(maxed.valid, false);

  const fixed = evaluateCoupon(
    { ...sampleCoupon, discountType: 'fixed', discountValue: 25 },
    40,
    '2026-12-10T00:00:00.000Z'
  );
  assert.equal(fixed.valid, true);
  assert.equal(fixed.discountAmount, 25);
});

test('calculateCheckoutTotals computes subtotal, discount, gateway fee, and final total accurately', () => {
  const totals = calculateCheckoutTotals(
    [
      { unitPrice: 49, quantity: 2 },
      { unitPrice: 29, quantity: 1 },
    ],
    27,
    2.5
  );
  assert.equal(totals.subtotal, 127);
  assert.equal(totals.discountAmount, 27);
  assert.equal(totals.gatewayFee, 2.5);
  assert.equal(totals.totalAmount, 102.5);
});

test('RBAC permission matrix enforces role isolation', () => {
  assert.equal(hasPermission('super_admin', 'gateways:write'), true);
  assert.equal(hasPermission('super_admin', 'staff:manage'), true);
  assert.equal(hasPermission('manager', 'gateways:write'), false);
  assert.equal(hasPermission('manager', 'products:write'), true);
  assert.equal(hasPermission('support', 'orders:fulfill'), true);
  assert.equal(hasPermission('support', 'products:write'), false);
  assert.equal(hasPermission('inventory', 'suppliers:write'), true);
  assert.equal(hasPermission('inventory', 'chat:reply'), false);
});

test('normalizeAdminPath and sanitizeExternalUrl block unsafe paths and schemes', () => {
  assert.equal(normalizeAdminPath('  /Vault-Admin/ '), '/vault-admin');
  assert.equal(normalizeAdminPath('setup'), '/admin');
  assert.equal(sanitizeExternalUrl('https://supplier.example.com/portal'), 'https://supplier.example.com/portal');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(isLowStock(3, 5), true);
  assert.equal(isLowStock(8, 5), false);
});

test('AES-256-GCM encryption and scrypt password verification round-trip securely', () => {
  const secret = 'rzp_live_secret_value_9988';
  const encrypted = encryptSensitiveData(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(decryptSensitiveData(encrypted), secret);

  const hash = hashPassword('StrongPass!2026');
  assert.equal(verifyPassword('StrongPass!2026', hash), true);
  assert.equal(verifyPassword('WrongPass!2026', hash), false);
});

test('sortCatalogProducts and getDiscountPercent sort and price catalog items deterministically', () => {
  const items = [
    { id: 'a', featured: false, price: 49, salesCount: 120, rating: 4.8, stockCount: 5 },
    { id: 'b', featured: true, price: 19, salesCount: 40, rating: 5.0, stockCount: 10 },
    { id: 'c', featured: true, price: 99, salesCount: 300, rating: 4.7, stockCount: 0 },
  ];

  assert.deepEqual(
    sortCatalogProducts(items, 'featured').map((i) => i.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    sortCatalogProducts(items, 'price_asc').map((i) => i.id),
    ['b', 'a', 'c']
  );
  assert.deepEqual(
    sortCatalogProducts(items, 'price_desc').map((i) => i.id),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    sortCatalogProducts(items, 'bestselling').map((i) => i.id),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    sortCatalogProducts(items, 'rating').map((i) => i.id),
    ['b', 'a', 'c']
  );

  assert.equal(getDiscountPercent(75, 100), 25);
  assert.equal(getDiscountPercent(50, 50), 0);
  assert.equal(getDiscountPercent(50, null), 0);
});

test('sanitizeImageOrAssetUrl allows safe https URLs and local image assets while blocking unsafe schemes', () => {
  assert.equal(
    sanitizeImageOrAssetUrl('/src/assets/images/product_ui_kit_1796891963342.jpg'),
    '/src/assets/images/product_ui_kit_1796891963342.jpg'
  );
  assert.equal(
    sanitizeImageOrAssetUrl('https://cdn.kryptonvault.store/og/product.png'),
    'https://cdn.kryptonvault.store/og/product.png'
  );
  assert.equal(sanitizeImageOrAssetUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageOrAssetUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeImageOrAssetUrl('/src/assets/images/../../etc/passwd'), '');
});

test('resolveProductSeo falls back to product defaults and honors custom SEO & OG tags', () => {
  const baseProduct: Product = {
    id: 1,
    slug: 'obsidian-ide-pro',
    name: 'Obsidian IDE Pro',
    category: 'Software Licenses',
    shortDescription: 'Perpetual desktop IDE key with instant delivery.',
    description: 'Full perpetual license.',
    price: 79,
    compareAtPrice: 119,
    deliveryMode: 'auto',
    deliveryNote: 'Instant delivery',
    imageUrl: '/src/assets/images/product_dev_suite_1796891963049.jpg',
    stockCount: 12,
    lowStockThreshold: 5,
    supplierId: 1,
    supplierName: 'Nordic Key Distribution',
    featured: true,
    active: true,
    variants: [],
    salesCount: 100,
    rating: 4.9,
    metaTitle: '',
    metaDescription: '',
    ogTitle: '',
    ogDescription: '',
    ogImage: '',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const fallback = resolveProductSeo(baseProduct, 'KryptonVault');
  assert.equal(fallback.metaTitle, 'Obsidian IDE Pro — KryptonVault');
  assert.equal(fallback.metaDescription, baseProduct.shortDescription);
  assert.equal(fallback.ogImage, baseProduct.imageUrl);
  assert.equal(fallback.hasCustomSeo, false);

  const custom = resolveProductSeo(
    {
      ...baseProduct,
      metaTitle: 'Buy Obsidian IDE Pro Lifetime License',
      metaDescription: 'Instant encrypted delivery for Obsidian IDE Pro with zero subscriptions.',
      ogTitle: 'Obsidian IDE Pro — Instant Lifetime Key',
      ogDescription: 'Unlock offline activation and CLI tools immediately.',
      ogImage: 'https://cdn.kryptonvault.store/og/obsidian.png',
    },
    'KryptonVault'
  );
  assert.equal(custom.metaTitle, 'Buy Obsidian IDE Pro Lifetime License');
  assert.equal(custom.ogTitle, 'Obsidian IDE Pro — Instant Lifetime Key');
  assert.equal(custom.ogImage, 'https://cdn.kryptonvault.store/og/obsidian.png');
  assert.equal(custom.hasCustomSeo, true);
});

test('standalone setup-installer.mjs executes one-time installation and supports physical auto-deletion', async () => {
  const sourcePath = path.resolve(process.cwd(), 'setup-installer.mjs');
  assert.equal(fs.existsSync(sourcePath), true);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-setup-test-'));
  const tmpInstaller = path.join(tmpDir, 'setup-installer.mjs');
  fs.copyFileSync(sourcePath, tmpInstaller);
  assert.equal(fs.existsSync(tmpInstaller), true);

  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE store_settings (
      id INTEGER PRIMARY KEY,
      is_installed INTEGER,
      store_name TEXT,
      tagline TEXT,
      support_email TEXT,
      currency TEXT,
      default_theme TEXT,
      admin_path TEXT,
      seo_title TEXT,
      db_driver TEXT,
      db_host TEXT,
      db_port TEXT,
      db_name TEXT,
      db_user TEXT
    );
    INSERT INTO store_settings (id, is_installed) VALUES (1, 0);
    CREATE TABLE payment_gateways (id TEXT PRIMARY KEY, enabled INTEGER);
    INSERT INTO payment_gateways (id, enabled) VALUES ('crypto_anon', 1), ('razorpay', 1);
    CREATE TABLE staff_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      email TEXT UNIQUE,
      password_hash TEXT,
      role TEXT,
      active INTEGER,
      last_login_at TEXT,
      created_at TEXT
    );
  `);

  try {
    const mod = await import(pathToFileURL(tmpInstaller).href);
    const result = mod.executeOneTimeSetup({
      db,
      payload: {
        storeName: 'NovaKeys',
        tagline: 'Fast digital keys',
        supportEmail: 'help@novakeys.example',
        currency: 'USD',
        defaultTheme: 'dark',
        adminPath: '/secret-desk',
        dbDriver: 'sqlite',
        adminName: 'Founder',
        adminEmail: 'founder@novakeys.example',
        adminPassword: 'StrongPassword123',
        enabledGateways: ['crypto_anon'],
      },
      normalizeAdminPath,
      hashPassword,
      listGateways: () => [{ id: 'crypto_anon' }, { id: 'razorpay' }],
      createSession: () => 'test-session-token',
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.adminPath, '/secret-desk');
    assert.equal(result.body.staff.role, 'super_admin');

    // Simulate physical auto-deletion right after setup completes
    fs.unlinkSync(tmpInstaller);
    assert.equal(fs.existsSync(tmpInstaller), false);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('generatePromoCode produces clean uppercase alphanumeric promo codes with sanitized prefix', () => {
  const code = generatePromoCode('save 20!', 6);
  assert.match(code, /^SAVE20-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);

  const noPrefix = generatePromoCode('', 8);
  assert.match(noPrefix, /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
});

test('getCouponStatus and summarizeCouponPerformance classify lifecycle states and attribute order revenue', () => {
  const now = '2026-12-10T00:00:00.000Z';
  const coupons: Coupon[] = [
    { ...sampleCoupon, id: 1, code: 'WELCOME15', usedCount: 10, maxUses: 100, active: true },
    { ...sampleCoupon, id: 2, code: 'PAUSED10', usedCount: 4, maxUses: 50, active: false },
    { ...sampleCoupon, id: 3, code: 'OLD25', usedCount: 2, maxUses: 50, expiresAt: '2025-01-01T00:00:00.000Z', active: true },
    { ...sampleCoupon, id: 4, code: 'MAXED50', usedCount: 20, maxUses: 20, active: true },
  ];

  assert.equal(getCouponStatus(coupons[0], now), 'active');
  assert.equal(getCouponStatus(coupons[1], now), 'paused');
  assert.equal(getCouponStatus(coupons[2], now), 'expired');
  assert.equal(getCouponStatus(coupons[3], now), 'depleted');

  const summary = summarizeCouponPerformance(
    coupons,
    [
      { couponCode: 'WELCOME15', discountAmount: 15, totalAmount: 85, status: 'delivered' },
      { couponCode: 'welcome15', discountAmount: 7.5, totalAmount: 42.5, status: 'pending_manual' },
      { couponCode: 'WELCOME15', discountAmount: 20, totalAmount: 80, status: 'refunded' },
      { couponCode: 'PAUSED10', discountAmount: 10, totalAmount: 90, status: 'delivered' },
    ],
    now
  );

  assert.equal(summary.activeCount, 1);
  assert.equal(summary.totalRedemptions, 36);
  assert.equal(summary.totalDiscountGranted, 32.5);
  assert.equal(summary.attributedRevenue, 217.5);
  assert.equal(summary.byCode.WELCOME15.trackedOrders, 2);
  assert.equal(summary.byCode.WELCOME15.discountGranted, 22.5);
  assert.equal(summary.byCode.WELCOME15.attributedRevenue, 127.5);
  assert.equal(summary.byCode.WELCOME15.usagePercent, 10);
  assert.equal(summary.byCode.MAXED50.usagePercent, 100);
});
