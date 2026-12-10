import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import type {
  AnalyticsSummary,
  ChatMessage,
  ChatThread,
  Coupon,
  CustomerProfile,
  EmailLog,
  LicenseKeyItem,
  Order,
  OrderItem,
  PaymentGateway,
  Product,
  ProductVariant,
  PushNotification,
  ReviewItem,
  StaffMember,
  StoreSettings,
  Supplier,
} from '../types';
import { encryptSensitiveData, generateTransactionFingerprint } from '../utils/security';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'store.sqlite');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedInitialData(db);
  dbInstance = db;
  return db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      is_installed INTEGER NOT NULL DEFAULT 0,
      store_name TEXT NOT NULL DEFAULT 'KryptonVault',
      tagline TEXT NOT NULL DEFAULT 'Instant digital goods with encrypted checkout and verified key delivery.',
      support_email TEXT NOT NULL DEFAULT 'support@kryptonvault.store',
      currency TEXT NOT NULL DEFAULT 'USD',
      default_theme TEXT NOT NULL DEFAULT 'dark',
      admin_path TEXT NOT NULL DEFAULT '/admin',
      seo_title TEXT NOT NULL DEFAULT 'KryptonVault — Digital Product Store & Instant Delivery',
      seo_description TEXT NOT NULL DEFAULT 'Purchase verified software licenses, design kits, and security nodes with encrypted crypto and card checkout.',
      db_driver TEXT NOT NULL DEFAULT 'sqlite',
      db_host TEXT NOT NULL DEFAULT '127.0.0.1',
      db_port TEXT NOT NULL DEFAULT '3306',
      db_name TEXT NOT NULL DEFAULT 'kryptonvault_db',
      db_user TEXT NOT NULL DEFAULT '',
      announcement_text TEXT NOT NULL DEFAULT 'Instant automated key delivery active · Use code WELCOME15 for 15% off orders over $20',
      low_stock_email_enabled INTEGER NOT NULL DEFAULT 1,
      push_enabled INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_blacklisted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      subject_type TEXT NOT NULL,
      subject_id INTEGER NOT NULL,
      role TEXT NOT NULL,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      portal_url TEXT NOT NULL DEFAULT '',
      lead_time_hours INTEGER NOT NULL DEFAULT 24,
      category TEXT NOT NULL DEFAULT 'Licenses',
      notes TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      compare_at_price REAL,
      delivery_mode TEXT NOT NULL DEFAULT 'auto',
      delivery_note TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      manual_stock INTEGER NOT NULL DEFAULT 0,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
      featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      variants_json TEXT NOT NULL DEFAULT '[]',
      sales_count INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 4.9,
      meta_title TEXT NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      og_title TEXT NOT NULL DEFAULT '',
      og_description TEXT NOT NULL DEFAULT '',
      og_image TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS license_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      key_value TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      order_code TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_gateways (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      provider_type TEXT NOT NULL,
      description TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0,
      fee_percent REAL NOT NULL DEFAULT 0,
      currencies_json TEXT NOT NULL DEFAULT '["USD"]',
      public_config_json TEXT NOT NULL DEFAULT '{}',
      encrypted_secret TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 10
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL DEFAULT 'percent',
      discount_value REAL NOT NULL,
      min_order_amount REAL NOT NULL DEFAULT 0,
      max_uses INTEGER NOT NULL DEFAULT 100,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      customer_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      gateway_fee REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      coupon_code TEXT,
      gateway_id TEXT NOT NULL,
      gateway_name TEXT NOT NULL,
      payment_meta TEXT NOT NULL DEFAULT '',
      encrypted_tx_hash TEXT NOT NULL,
      delivery_mode TEXT NOT NULL DEFAULT 'auto',
      status TEXT NOT NULL DEFAULT 'delivered',
      fulfillment_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      delivered_at TEXT
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL,
      template_type TEXT NOT NULL,
      body_preview TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'sent',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      audience TEXT NOT NULL DEFAULT 'all',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_email TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      unread_admin INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
      sender_type TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      product_name TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);

  // Idempotent migration for existing databases created prior to per-product SEO metadata
  const productCols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  const existingCols = new Set(productCols.map((c) => c.name));
  const seoMigrations: Array<[string, string]> = [
    ['meta_title', "ALTER TABLE products ADD COLUMN meta_title TEXT NOT NULL DEFAULT ''"],
    ['meta_description', "ALTER TABLE products ADD COLUMN meta_description TEXT NOT NULL DEFAULT ''"],
    ['og_title', "ALTER TABLE products ADD COLUMN og_title TEXT NOT NULL DEFAULT ''"],
    ['og_description', "ALTER TABLE products ADD COLUMN og_description TEXT NOT NULL DEFAULT ''"],
    ['og_image', "ALTER TABLE products ADD COLUMN og_image TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [colName, alterSql] of seoMigrations) {
    if (!existingCols.has(colName)) {
      db.exec(alterSql);
    }
  }
}

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86400 * 1000);
  return d.toISOString();
}

function seedInitialData(db: DatabaseSync): void {
  const settingsRow = db.prepare('SELECT id FROM store_settings WHERE id = 1').get();
  if (!settingsRow) {
    db.prepare('INSERT INTO store_settings (id) VALUES (1)').run();
  }

  const productCount = db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number };
  if (productCount.c > 0) {
    return;
  }

  // Seed Suppliers
  const insertSupplier = db.prepare(
    'INSERT INTO suppliers (name, contact_email, portal_url, lead_time_hours, category, notes) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const s1 = Number(
    insertSupplier.run(
      'Nordic Key Distribution',
      'restock@nordickeys.example',
      'https://partner.nordickeys.example',
      4,
      'Software Licenses',
      'Primary bulk serial supplier with automated webhook replenishment.'
    ).lastInsertRowid
  );
  const s2 = Number(
    insertSupplier.run(
      'Helios Network Nodes',
      'ops@heliosnodes.example',
      'https://portal.heliosnodes.example',
      12,
      'Network Infrastructure',
      'Dedicated residential & datacenter IP pools provisioned manually.'
    ).lastInsertRowid
  );
  const s3 = Number(
    insertSupplier.run(
      'Atelier Digital Foundry',
      'licensing@atelierfoundry.example',
      'https://atelierfoundry.example',
      24,
      'Design Systems',
      'Verified Figma, React, and Motion commercial asset rights.'
    ).lastInsertRowid
  );

  // Seed Products (One-time digital goods only — zero subscriptions)
  const insertProduct = db.prepare(`
    INSERT INTO products (
      slug, name, category, short_description, description, price, compare_at_price,
      delivery_mode, delivery_note, image_url, manual_stock, low_stock_threshold,
      supplier_id, featured, active, variants_json, sales_count, rating, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const p1 = Number(
    insertProduct.run(
      'obsidian-ide-pro',
      'Obsidian IDE Pro — Lifetime Key',
      'Software Licenses',
      'Perpetual single-seat desktop license with offline activation & CLI toolkit.',
      'Full commercial desktop license for Obsidian IDE Pro. Delivered instantly as a cryptographically signed license key with perpetual offline activation and all v4 minor updates included. No recurring billing.',
      79,
      119,
      'auto',
      'Instant license key dispatched immediately after encrypted payment confirmation.',
      '/src/assets/images/product_dev_suite_1796891963049.jpg',
      0,
      5,
      s1,
      1,
      1,
      JSON.stringify([
        { id: 'single', name: 'Single Seat', priceDelta: 0 },
        { id: 'team-5', name: '5-Seat Studio Pack', priceDelta: 140 },
      ]),
      142,
      4.9,
      daysAgoIso(21)
    ).lastInsertRowid
  );

  const p2 = Number(
    insertProduct.run(
      'axis-architectural-ui',
      'Axis Architectural UI & Component Kit',
      'Design Systems',
      '420+ production Figma components and React + Tailwind v4 templates.',
      'Complete architectural design system crafted for dark and light enterprise interfaces. Includes Figma variables, accessible React 19 primitives, and clean commercial redistribution rights for client projects.',
      59,
      89,
      'auto',
      'Instant encrypted archive download token & commercial license certificate.',
      '/src/assets/images/product_ui_kit_1796891963342.jpg',
      0,
      5,
      s3,
      1,
      1,
      JSON.stringify([
        { id: 'solo', name: 'Solo Creator', priceDelta: 0 },
        { id: 'agency', name: 'Agency Unlimited', priceDelta: 90 },
      ]),
      98,
      5.0,
      daysAgoIso(18)
    ).lastInsertRowid
  );

  const p3 = Number(
    insertProduct.run(
      'vortex-dedicated-nodes',
      'Vortex Private Security Node Pack',
      'Network Nodes',
      'Pre-hardened WireGuard & SOCKS5 endpoint bundle configured by engineers.',
      'Dedicated private exit endpoints provisioned manually to your target region with isolated keys, zero-log configuration files, and step-by-step client deployment docs. One-time provisioning package.',
      119,
      149,
      'manual',
      'Manually provisioned by our network desk within 30 minutes; emailed & added to your dashboard.',
      '/src/assets/images/product_cloud_proxy_1796891964366.jpg',
      4,
      5,
      s2,
      1,
      1,
      JSON.stringify([
        { id: 'eu-3', name: '3x EU Private Nodes', priceDelta: 0 },
        { id: 'global-8', name: '8x Global Nodes', priceDelta: 120 },
      ]),
      64,
      4.8,
      daysAgoIso(14)
    ).lastInsertRowid
  );

  const p4 = Number(
    insertProduct.run(
      'cipherpass-vault-key',
      'CipherPass Enterprise Vault Key',
      'Security Tools',
      'Hardware-backed local password vault license with YubiKey & Argon2id sync.',
      'Self-hosted zero-knowledge vault binary and desktop suite. Features encrypted offline backups, SSH agent integration, and hardware token unlock. One-time perpetual key.',
      34,
      49,
      'auto',
      'Instant serial key released from encrypted vault pool upon checkout.',
      '/src/assets/images/product_game_pass_1796891962727.jpg',
      0,
      6,
      s1,
      1,
      1,
      JSON.stringify([
        { id: 'personal', name: 'Personal Lifetime', priceDelta: 0 },
        { id: 'family', name: 'Family 5-Device', priceDelta: 25 },
      ]),
      215,
      4.9,
      daysAgoIso(12)
    ).lastInsertRowid
  );

  const p5 = Number(
    insertProduct.run(
      'zerotrust-waf-suite',
      'Zero-Trust Nginx & WAF Rulebook',
      'Security Tools',
      'Production-tested ModSecurity rulesets, rate limiters & DDoS hardening scripts.',
      'Battle-tested server hardening toolkit built for high-traffic commerce and API gateways. Includes automated Ansible playbooks, TLS 1.3 profiles, and real-time bot mitigation rules.',
      49,
      null,
      'auto',
      'Instant download license key delivered on order completion.',
      '/src/assets/images/hero_digital_vault_1796891961708.jpg',
      0,
      5,
      s1,
      0,
      1,
      JSON.stringify([{ id: 'standard', name: 'Full Server Pack', priceDelta: 0 }]),
      87,
      4.9,
      daysAgoIso(9)
    ).lastInsertRowid
  );

  const p6 = Number(
    insertProduct.run(
      'brand-motion-archive',
      'Studio Brand & Motion Source Bundle',
      'Design Systems',
      'Bespoke interactive WebGL shaders, After Effects rigs, and typography kits.',
      'Curated commercial production bundle compiled individually with custom team license paperwork by our licensing concierge. One-time buyout with perpetual commercial rights.',
      149,
      199,
      'manual',
      'Custom commercial license certificate & private archive link delivered within 2 hours.',
      '/src/assets/images/product_ui_kit_1796891963342.jpg',
      9,
      4,
      s3,
      0,
      1,
      JSON.stringify([
        { id: 'studio', name: 'Studio Buyout', priceDelta: 0 },
        { id: 'enterprise', name: 'Enterprise + Source', priceDelta: 150 },
      ]),
      39,
      5.0,
      daysAgoIso(6)
    ).lastInsertRowid
  );

  // Seed Auto-Delivery License Key Pools
  const insertKey = db.prepare(
    'INSERT INTO license_keys (product_id, key_value, status, order_code, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const keyPools: Array<{ productId: number; prefix: string; count: number }> = [
    { productId: p1, prefix: 'OBSID-PRO4', count: 16 },
    { productId: p2, prefix: 'AXIS-UI26', count: 18 },
    { productId: p4, prefix: 'CPHR-VLT9', count: 14 },
    { productId: p5, prefix: 'ZTWF-NGX8', count: 3 }, // Low stock intentionally for alert demo
  ];
  for (const pool of keyPools) {
    for (let i = 1; i <= pool.count; i++) {
      const hex = (1000 + i * 73).toString(16).toUpperCase().padStart(4, '0');
      const tail = (5000 + i * 37).toString(16).toUpperCase().padStart(4, '0');
      insertKey.run(pool.productId, `${pool.prefix}-${hex}-${tail}`, 'available', null, daysAgoIso(10));
    }
  }

  // Seed Payment Gateways (Admin chooses which ones are enabled!)
  const insertGateway = db.prepare(`
    INSERT INTO payment_gateways (
      id, name, provider_type, description, enabled, fee_percent,
      currencies_json, public_config_json, encrypted_secret, priority
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertGateway.run(
    'crypto_anon',
    'Anonymous Crypto (BTC / XMR / USDT / LTC)',
    'crypto',
    'Zero-KYC direct wallet & private node confirmation with full anonymity.',
    1,
    0,
    JSON.stringify(['BTC', 'XMR', 'USDT', 'LTC', 'ETH']),
    JSON.stringify({
      btcAddress: 'bc1qkv89x4m2z7a3p0l5n9d8c4r2t6y8u0w2e4q6k9',
      usdtTrc20: 'TVault9X2pLqR8mK4nV7wY3zB6cF1jH5sA',
      xmrAddress: '48KryptonPrivateNodeMoneroAddressExample92mX',
      confirmationsRequired: '1',
    }),
    encryptSensitiveData('node_rpc_webhook_verified'),
    1
  );
  insertGateway.run(
    'razorpay',
    'Razorpay (UPI, Cards & NetBanking)',
    'upi',
    'Instant Indian & international cards, UPI QR, and bank transfer via Razorpay.',
    1,
    2.0,
    JSON.stringify(['INR', 'USD']),
    JSON.stringify({ keyId: 'rzp_live_kv_public', mode: 'Live Encrypted' }),
    encryptSensitiveData('rzp_secret_placeholder_replace_in_admin'),
    2
  );
  insertGateway.run(
    'stripe',
    'Stripe (Visa, Mastercard & Apple Pay)',
    'card',
    '3D-Secure global debit/credit card processing with instant fraud screening.',
    1,
    2.9,
    JSON.stringify(['USD', 'EUR', 'GBP']),
    JSON.stringify({ publishableKey: 'pk_live_kv_public', threeDSecure: 'Required' }),
    encryptSensitiveData('stripe_secret_placeholder_replace_in_admin'),
    3
  );
  insertGateway.run(
    'paypal',
    'PayPal Express',
    'wallet',
    'One-click digital goods checkout via PayPal balance or linked cards.',
    1,
    3.4,
    JSON.stringify(['USD', 'EUR']),
    JSON.stringify({ clientId: 'paypal_client_kv_public' }),
    encryptSensitiveData('paypal_secret_placeholder_replace_in_admin'),
    4
  );
  insertGateway.run(
    'binance_pay',
    'Binance Pay (Instant USDT)',
    'crypto',
    'Instant zero-gas settlement for Binance Pay merchants.',
    0,
    0,
    JSON.stringify(['USDT', 'BTC']),
    JSON.stringify({ merchantId: 'bp_merchant_unconfigured' }),
    '',
    5
  );
  insertGateway.run(
    'cashapp',
    'Cash App Pay',
    'wallet',
    'Fast US mobile checkout via Cash App QR.',
    0,
    1.5,
    JSON.stringify(['USD']),
    JSON.stringify({ cashtag: '$kryptonvault' }),
    '',
    6
  );

  // Seed Coupons
  const insertCoupon = db.prepare(`
    INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_uses, used_count, expires_at, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertCoupon.run('WELCOME15', 'percent', 15, 20, 500, 42, '2028-12-31T23:59:59.000Z', 1);
  insertCoupon.run('CRYPTO10', 'fixed', 10, 40, 250, 19, '2028-06-30T23:59:59.000Z', 1);
  insertCoupon.run('LAUNCH25', 'percent', 25, 90, 100, 11, '2027-12-31T23:59:59.000Z', 1);

  // Seed Historical Orders for Analytics + Manual Queue Testing
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_code, customer_email, customer_name, items_json, subtotal, discount_amount,
      gateway_fee, total_amount, coupon_code, gateway_id, gateway_name, payment_meta,
      encrypted_tx_hash, delivery_mode, status, fulfillment_note, created_at, delivered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedOrders: Array<{
    code: string;
    email: string;
    name: string;
    items: OrderItem[];
    subtotal: number;
    discount: number;
    fee: number;
    total: number;
    coupon: string | null;
    gwId: string;
    gwName: string;
    meta: string;
    mode: 'auto' | 'manual';
    status: string;
    note: string;
    daysAgo: number;
  }> = [
    {
      code: 'KV-8F2A10C4',
      email: 'arjun.mehta@example.com',
      name: 'Arjun Mehta',
      items: [
        {
          productId: p1,
          productName: 'Obsidian IDE Pro — Lifetime Key',
          variantName: 'Single Seat',
          quantity: 1,
          unitPrice: 79,
          deliveryMode: 'auto',
          deliveredPayloads: ['OBSID-PRO4-9A11-4F2C'],
        },
      ],
      subtotal: 79,
      discount: 11.85,
      fee: 1.34,
      total: 68.49,
      coupon: 'WELCOME15',
      gwId: 'razorpay',
      gwName: 'Razorpay (UPI, Cards & NetBanking)',
      meta: 'UPI Verified',
      mode: 'auto',
      status: 'delivered',
      note: 'Automatically dispensed from encrypted key pool.',
      daysAgo: 6,
    },
    {
      code: 'KV-4C91B7E2',
      email: 'elena.rostova@example.com',
      name: 'Elena Rostova',
      items: [
        {
          productId: p2,
          productName: 'Axis Architectural UI & Component Kit',
          variantName: 'Agency Unlimited',
          quantity: 1,
          unitPrice: 149,
          deliveryMode: 'auto',
          deliveredPayloads: ['AXIS-UI26-7C31-8E9A'],
        },
      ],
      subtotal: 149,
      discount: 0,
      fee: 0,
      total: 149,
      coupon: null,
      gwId: 'crypto_anon',
      gwName: 'Anonymous Crypto (BTC / XMR / USDT / LTC)',
      meta: 'USDT TRC20 · 1 Conf',
      mode: 'auto',
      status: 'delivered',
      note: 'Automatically dispensed from encrypted key pool.',
      daysAgo: 5,
    },
    {
      code: 'KV-7D30E5A9',
      email: 'marcus.chen@example.com',
      name: 'Marcus Chen',
      items: [
        {
          productId: p4,
          productName: 'CipherPass Enterprise Vault Key',
          variantName: 'Family 5-Device',
          quantity: 2,
          unitPrice: 59,
          deliveryMode: 'auto',
          deliveredPayloads: ['CPHR-VLT9-2B44-1C8F', 'CPHR-VLT9-2B8D-1CE0'],
        },
      ],
      subtotal: 118,
      discount: 10,
      fee: 3.13,
      total: 111.13,
      coupon: 'CRYPTO10',
      gwId: 'stripe',
      gwName: 'Stripe (Visa, Mastercard & Apple Pay)',
      meta: 'Visa •••• 4242',
      mode: 'auto',
      status: 'delivered',
      note: 'Automatically dispensed from encrypted key pool.',
      daysAgo: 4,
    },
    {
      code: 'KV-9A14C6D8',
      email: 'sara.lindqvist@example.com',
      name: 'Sara Lindqvist',
      items: [
        {
          productId: p1,
          productName: 'Obsidian IDE Pro — Lifetime Key',
          variantName: '5-Seat Studio Pack',
          quantity: 1,
          unitPrice: 219,
          deliveryMode: 'auto',
          deliveredPayloads: ['OBSID-PRO4-6E22-9A10'],
        },
      ],
      subtotal: 219,
      discount: 54.75,
      fee: 0,
      total: 164.25,
      coupon: 'LAUNCH25',
      gwId: 'crypto_anon',
      gwName: 'Anonymous Crypto (BTC / XMR / USDT / LTC)',
      meta: 'XMR Private Tx',
      mode: 'auto',
      status: 'delivered',
      note: 'Automatically dispensed from encrypted key pool.',
      daysAgo: 3,
    },
    {
      code: 'KV-3B82F1D5',
      email: 'rohan.verma@example.com',
      name: 'Rohan Verma',
      items: [
        {
          productId: p5,
          productName: 'Zero-Trust Nginx & WAF Rulebook',
          variantName: 'Full Server Pack',
          quantity: 1,
          unitPrice: 49,
          deliveryMode: 'auto',
          deliveredPayloads: ['ZTWF-NGX8-5D19-3A77'],
        },
      ],
      subtotal: 49,
      discount: 0,
      fee: 0.98,
      total: 49.98,
      coupon: null,
      gwId: 'razorpay',
      gwName: 'Razorpay (UPI, Cards & NetBanking)',
      meta: 'Razorpay UPI',
      mode: 'auto',
      status: 'delivered',
      note: 'Automatically dispensed from encrypted key pool.',
      daysAgo: 2,
    },
    {
      code: 'KV-5E71A9C0',
      email: 'nadia.farouk@example.com',
      name: 'Nadia Farouk',
      items: [
        {
          productId: p3,
          productName: 'Vortex Private Security Node Pack',
          variantName: '3x EU Private Nodes',
          quantity: 1,
          unitPrice: 119,
          deliveryMode: 'manual',
          deliveredPayloads: [],
        },
      ],
      subtotal: 119,
      discount: 17.85,
      fee: 0,
      total: 101.15,
      coupon: 'WELCOME15',
      gwId: 'crypto_anon',
      gwName: 'Anonymous Crypto (BTC / XMR / USDT / LTC)',
      meta: 'BTC SegWit · Confirmed',
      mode: 'manual',
      status: 'pending_manual',
      note: 'Awaiting network engineer endpoint credentials.',
      daysAgo: 1,
    },
    {
      code: 'KV-6F49D2B3',
      email: 'dev.kapoor@example.com',
      name: 'Dev Kapoor',
      items: [
        {
          productId: p6,
          productName: 'Studio Brand & Motion Source Bundle',
          variantName: 'Studio Buyout',
          quantity: 1,
          unitPrice: 149,
          deliveryMode: 'manual',
          deliveredPayloads: [],
        },
      ],
      subtotal: 149,
      discount: 0,
      fee: 2.98,
      total: 151.98,
      coupon: null,
      gwId: 'razorpay',
      gwName: 'Razorpay (UPI, Cards & NetBanking)',
      meta: 'Mastercard •••• 8819',
      mode: 'manual',
      status: 'pending_manual',
      note: 'Awaiting commercial license certificate issue.',
      daysAgo: 0,
    },
  ];

  for (const o of seedOrders) {
    const created = daysAgoIso(o.daysAgo);
    insertOrder.run(
      o.code,
      o.email,
      o.name,
      JSON.stringify(o.items),
      o.subtotal,
      o.discount,
      o.fee,
      o.total,
      o.coupon,
      o.gwId,
      o.gwName,
      o.meta,
      generateTransactionFingerprint(o.code, o.gwId, o.total),
      o.mode,
      o.status,
      o.note,
      created,
      o.status === 'delivered' ? created : null
    );
  }

  // Seed Reviews
  const insertReview = db.prepare(
    'INSERT INTO reviews (author_name, author_role, product_name, rating, comment, verified, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertReview.run(
    'Arjun Mehta',
    'Lead Systems Engineer, Bengaluru',
    'Obsidian IDE Pro — Lifetime Key',
    5,
    'Paid via Razorpay UPI and received my signed offline activation key in under four seconds. Clean checkout with zero subscription lock-in.',
    1,
    daysAgoIso(5)
  );
  insertReview.run(
    'Elena Rostova',
    'Design Director, Northline Studio',
    'Axis Architectural UI & Component Kit',
    5,
    'Settled with USDT anonymously and immediately downloaded the full Figma + React 19 library. Saved our product team three weeks of layout work.',
    1,
    daysAgoIso(4)
  );
  insertReview.run(
    'Marcus Chen',
    'Security Architect, SignalCore',
    'CipherPass Enterprise Vault Key',
    5,
    'Ordered two family licenses with a promo code. Both serials appeared right inside the customer vault and emailed with an encrypted receipt.',
    1,
    daysAgoIso(3)
  );
  insertReview.run(
    'Sara Lindqvist',
    'CTO, NordBit Labs',
    'Vortex Private Security Node Pack',
    5,
    'Even the manual node provisioning was fast—credentials arrived inside my dashboard with full WireGuard configs in 18 minutes.',
    1,
    daysAgoIso(2)
  );

  // Seed Email Logs
  const insertEmail = db.prepare(
    'INSERT INTO email_logs (recipient, subject, template_type, body_preview, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertEmail.run(
    'arjun.mehta@example.com',
    'Order KV-8F2A10C4 Confirmed & Delivered',
    'delivery_confirmation',
    'Your license key OBSID-PRO4-9A11-4F2C is active and available in your Customer Vault.',
    'sent',
    daysAgoIso(6)
  );
  insertEmail.run(
    'restock@nordickeys.example',
    'Low Stock Alert: Zero-Trust Nginx & WAF Rulebook (3 left)',
    'low_stock_alert',
    'Automated inventory trigger: Stock dropped to 3 keys (threshold: 5). Please replenish serial pool.',
    'sent',
    daysAgoIso(2)
  );
  insertEmail.run(
    'ops@heliosnodes.example',
    'Low Stock Alert: Vortex Private Security Node Pack (4 left)',
    'low_stock_alert',
    'Automated inventory trigger: Manual provisioning capacity at 4 units (threshold: 5).',
    'sent',
    daysAgoIso(1)
  );

  // Seed Push Notifications
  const insertPush = db.prepare(
    'INSERT INTO push_notifications (title, message, audience, created_by, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  insertPush.run(
    'Instant Crypto & Razorpay Live',
    'Anonymous BTC/XMR/USDT and Razorpay UPI checkout are active with 0% crypto processing fees.',
    'all',
    'System',
    daysAgoIso(2)
  );
  insertPush.run(
    '15% Launch Discount Active',
    'Use coupon code WELCOME15 at checkout for 15% off any order above $20.',
    'all',
    'System',
    daysAgoIso(1)
  );

  // Seed Live Chat Threads
  const insertThread = db.prepare(
    'INSERT INTO chat_threads (customer_email, customer_name, status, unread_admin, updated_at) VALUES (?, ?, ?, ?, ?)'
  );
  const insertMsg = db.prepare(
    'INSERT INTO chat_messages (thread_id, sender_type, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  const t1 = Number(
    insertThread.run('nadia.farouk@example.com', 'Nadia Farouk', 'open', 1, daysAgoIso(0)).lastInsertRowid
  );
  insertMsg.run(
    t1,
    'customer',
    'Nadia Farouk',
    'Hi team, I ordered KV-5E71A9C0 (EU Private Nodes). Could you provision Frankfurt & Zurich regions?',
    daysAgoIso(0)
  );
  const t2 = Number(
    insertThread.run('arjun.mehta@example.com', 'Arjun Mehta', 'resolved', 0, daysAgoIso(3)).lastInsertRowid
  );
  insertMsg.run(t2, 'customer', 'Arjun Mehta', 'Can I upgrade my Obsidian IDE single seat to 5 seats later?', daysAgoIso(3));
  insertMsg.run(
    t2,
    'staff',
    'Support Desk',
    'Yes! Reach out anytime with your order code KV-8F2A10C4 and we issue an upgrade voucher for the difference.',
    daysAgoIso(3)
  );
}

export function getStoreSettings(): StoreSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM store_settings WHERE id = 1').get() as Record<string, unknown>;
  return {
    isInstalled: Boolean(row.is_installed),
    storeName: String(row.store_name),
    tagline: String(row.tagline),
    supportEmail: String(row.support_email),
    currency: String(row.currency),
    defaultTheme: row.default_theme === 'light' ? 'light' : 'dark',
    adminPath: String(row.admin_path || '/admin'),
    seoTitle: String(row.seo_title),
    seoDescription: String(row.seo_description),
    dbDriver: (row.db_driver as StoreSettings['dbDriver']) || 'sqlite',
    dbHost: String(row.db_host),
    dbPort: String(row.db_port),
    dbName: String(row.db_name),
    dbUser: String(row.db_user),
    announcementText: String(row.announcement_text),
    lowStockEmailEnabled: Boolean(row.low_stock_email_enabled),
    pushEnabled: Boolean(row.push_enabled),
  };
}

export function listProducts(includeInactive: boolean = false): Product[] {
  const db = getDb();
  const sql = `
    SELECT p.*, s.name as supplier_name,
      (SELECT COUNT(*) FROM license_keys lk WHERE lk.product_id = p.id AND lk.status = 'available') as auto_key_count
    FROM products p
    LEFT JOIN suppliers s ON s.id = p.supplier_id
    ${includeInactive ? '' : 'WHERE p.active = 1'}
    ORDER BY p.featured DESC, p.id ASC
  `;
  const rows = db.prepare(sql).all() as Record<string, unknown>[];
  return rows.map((r) => {
    const mode = r.delivery_mode === 'manual' ? 'manual' : 'auto';
    const stockCount = mode === 'auto' ? Number(r.auto_key_count ?? 0) : Number(r.manual_stock ?? 0);
    let variants: ProductVariant[] = [];
    try {
      variants = JSON.parse(String(r.variants_json || '[]'));
    } catch {
      variants = [];
    }
    return {
      id: Number(r.id),
      slug: String(r.slug),
      name: String(r.name),
      category: String(r.category),
      shortDescription: String(r.short_description),
      description: String(r.description),
      price: Number(r.price),
      compareAtPrice: r.compare_at_price != null ? Number(r.compare_at_price) : null,
      deliveryMode: mode,
      deliveryNote: String(r.delivery_note),
      imageUrl: String(r.image_url),
      stockCount,
      lowStockThreshold: Number(r.low_stock_threshold),
      supplierId: r.supplier_id != null ? Number(r.supplier_id) : null,
      supplierName: r.supplier_name ? String(r.supplier_name) : null,
      featured: Boolean(r.featured),
      active: Boolean(r.active),
      variants,
      salesCount: Number(r.sales_count),
      rating: Number(r.rating),
      metaTitle: String(r.meta_title ?? ''),
      metaDescription: String(r.meta_description ?? ''),
      ogTitle: String(r.og_title ?? ''),
      ogDescription: String(r.og_description ?? ''),
      ogImage: String(r.og_image ?? ''),
      createdAt: String(r.created_at),
    };
  });
}

export function listGateways(onlyEnabled: boolean = false): PaymentGateway[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM payment_gateways ${onlyEnabled ? 'WHERE enabled = 1' : ''} ORDER BY priority ASC, id ASC`
    )
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    providerType: r.provider_type as PaymentGateway['providerType'],
    description: String(r.description),
    enabled: Boolean(r.enabled),
    feePercent: Number(r.fee_percent),
    currencies: JSON.parse(String(r.currencies_json || '["USD"]')),
    publicConfig: JSON.parse(String(r.public_config_json || '{}')),
    hasSecretConfigured: Boolean(r.encrypted_secret && String(r.encrypted_secret).length > 0),
    priority: Number(r.priority),
  }));
}

export function listCoupons(): Coupon[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM coupons ORDER BY id DESC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    code: String(r.code),
    discountType: r.discount_type === 'fixed' ? 'fixed' : 'percent',
    discountValue: Number(r.discount_value),
    minOrderAmount: Number(r.min_order_amount),
    maxUses: Number(r.max_uses),
    usedCount: Number(r.used_count),
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    active: Boolean(r.active),
  }));
}

export function mapOrderRow(r: Record<string, unknown>): Order {
  return {
    id: Number(r.id),
    orderCode: String(r.order_code),
    customerEmail: String(r.customer_email),
    customerName: String(r.customer_name),
    items: JSON.parse(String(r.items_json || '[]')),
    subtotal: Number(r.subtotal),
    discountAmount: Number(r.discount_amount),
    gatewayFee: Number(r.gateway_fee),
    totalAmount: Number(r.total_amount),
    couponCode: r.coupon_code ? String(r.coupon_code) : null,
    gatewayId: String(r.gateway_id),
    gatewayName: String(r.gateway_name),
    paymentMeta: String(r.payment_meta),
    encryptedTxHash: String(r.encrypted_tx_hash),
    deliveryMode: r.delivery_mode as Order['deliveryMode'],
    status: r.status as Order['status'],
    fulfillmentNote: String(r.fulfillment_note),
    createdAt: String(r.created_at),
    deliveredAt: r.delivered_at ? String(r.delivered_at) : null,
  };
}

export function listOrders(): Order[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Record<string, unknown>[];
  return rows.map(mapOrderRow);
}

export function listSuppliers(): Supplier[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM suppliers ORDER BY id ASC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    contactEmail: String(r.contact_email),
    portalUrl: String(r.portal_url),
    leadTimeHours: Number(r.lead_time_hours),
    category: String(r.category),
    notes: String(r.notes),
    active: Boolean(r.active),
  }));
}

export function listEmailLogs(): EmailLog[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM email_logs ORDER BY id DESC LIMIT 100').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    recipient: String(r.recipient),
    subject: String(r.subject),
    templateType: r.template_type as EmailLog['templateType'],
    bodyPreview: String(r.body_preview),
    status: r.status === 'queued' ? 'queued' : 'sent',
    createdAt: String(r.created_at),
  }));
}

export function listPushNotifications(): PushNotification[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM push_notifications ORDER BY id DESC LIMIT 40')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    title: String(r.title),
    message: String(r.message),
    audience: r.audience === 'customers' ? 'customers' : 'all',
    createdBy: String(r.created_by),
    createdAt: String(r.created_at),
  }));
}

export function listReviews(): ReviewItem[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM reviews ORDER BY id DESC').all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    authorName: String(r.author_name),
    authorRole: String(r.author_role),
    productName: String(r.product_name),
    rating: Number(r.rating),
    comment: String(r.comment),
    verified: Boolean(r.verified),
    createdAt: String(r.created_at),
  }));
}

export function listLicenseKeys(productId: number): LicenseKeyItem[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM license_keys WHERE product_id = ? ORDER BY status ASC, id DESC')
    .all(productId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    productId: Number(r.product_id),
    keyValue: String(r.key_value),
    status: r.status === 'dispensed' ? 'dispensed' : 'available',
    orderCode: r.order_code ? String(r.order_code) : null,
    createdAt: String(r.created_at),
  }));
}

export function listStaff(): StaffMember[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT id, name, email, role, active, last_login_at, created_at FROM staff_users ORDER BY id ASC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    email: String(r.email),
    role: r.role as StaffMember['role'],
    active: Boolean(r.active),
    lastLoginAt: r.last_login_at ? String(r.last_login_at) : null,
    createdAt: String(r.created_at),
  }));
}

export function listCustomers(): CustomerProfile[] {
  const db = getDb();
  const orders = listOrders();
  const registered = db
    .prepare('SELECT id, name, email, is_blacklisted, created_at FROM customers ORDER BY id DESC')
    .all() as Record<string, unknown>[];

  const byEmail = new Map<string, CustomerProfile>();
  for (const r of registered) {
    const email = String(r.email).toLowerCase();
    byEmail.set(email, {
      id: Number(r.id),
      name: String(r.name),
      email,
      isBlacklisted: Boolean(r.is_blacklisted),
      orderCount: 0,
      totalSpent: 0,
      createdAt: String(r.created_at),
    });
  }

  let syntheticId = 10000;
  for (const o of orders) {
    const email = o.customerEmail.toLowerCase();
    const existing = byEmail.get(email);
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent = Math.round((existing.totalSpent + o.totalAmount) * 100) / 100;
    } else {
      byEmail.set(email, {
        id: syntheticId++,
        name: o.customerName,
        email,
        isBlacklisted: false,
        orderCount: 1,
        totalSpent: o.totalAmount,
        createdAt: o.createdAt,
      });
    }
  }
  return Array.from(byEmail.values()).sort((a, b) => b.totalSpent - a.totalSpent);
}

export function listChatThreads(): ChatThread[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT ct.*,
        (SELECT body FROM chat_messages cm WHERE cm.thread_id = ct.id ORDER BY cm.id DESC LIMIT 1) as last_message
      FROM chat_threads ct
      ORDER BY ct.updated_at DESC
    `)
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    customerEmail: String(r.customer_email),
    customerName: String(r.customer_name),
    status: r.status === 'resolved' ? 'resolved' : 'open',
    lastMessage: String(r.last_message ?? ''),
    unreadAdmin: Number(r.unread_admin ?? 0),
    updatedAt: String(r.updated_at),
  }));
}

export function listChatMessages(threadId: number): ChatMessage[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM chat_messages WHERE thread_id = ? ORDER BY id ASC')
    .all(threadId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: Number(r.id),
    threadId: Number(r.thread_id),
    senderType: r.sender_type === 'staff' ? 'staff' : 'customer',
    senderName: String(r.sender_name),
    body: String(r.body),
    createdAt: String(r.created_at),
  }));
}

export function computeAnalytics(): AnalyticsSummary {
  const orders = listOrders();
  const products = listProducts(true);
  const threads = listChatThreads();
  const customers = listCustomers();

  const nonRefunded = orders.filter((o) => o.status !== 'refunded');
  const totalRevenue = Math.round(nonRefunded.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
  const totalOrders = orders.length;
  const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
  const pendingManualOrders = orders.filter((o) => o.status === 'pending_manual').length;
  const avgOrderValue = nonRefunded.length ? Math.round((totalRevenue / nonRefunded.length) * 100) / 100 : 0;
  const lowStockProducts = products.filter((p) => p.active && p.stockCount <= p.lowStockThreshold).length;
  const openTickets = threads.filter((t) => t.status === 'open').length;

  const dayMap = new Map<string, { revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const label = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(5, 10);
    dayMap.set(label, { revenue: 0, orders: 0 });
  }
  for (const o of nonRefunded) {
    const label = o.createdAt.slice(5, 10);
    const slot = dayMap.get(label);
    if (slot) {
      slot.revenue = Math.round((slot.revenue + o.totalAmount) * 100) / 100;
      slot.orders += 1;
    }
  }
  const revenueByDay = Array.from(dayMap.entries()).map(([date, val]) => ({
    date,
    revenue: val.revenue,
    orders: val.orders,
  }));

  const gwMap = new Map<string, { revenue: number; count: number }>();
  for (const o of nonRefunded) {
    const shortName = o.gatewayName.split('(')[0].trim();
    const cur = gwMap.get(shortName) ?? { revenue: 0, count: 0 };
    cur.revenue = Math.round((cur.revenue + o.totalAmount) * 100) / 100;
    cur.count += 1;
    gwMap.set(shortName, cur);
  }
  const gatewayBreakdown = Array.from(gwMap.entries()).map(([name, val]) => ({
    name,
    revenue: val.revenue,
    count: val.count,
  }));

  const topProducts = products
    .slice()
    .sort((a, b) => b.salesCount * b.price - a.salesCount * a.price)
    .slice(0, 5)
    .map((p) => ({
      name: p.name,
      sales: p.salesCount,
      revenue: Math.round(p.salesCount * p.price * 100) / 100,
    }));

  return {
    totalRevenue,
    totalOrders,
    deliveredOrders,
    pendingManualOrders,
    avgOrderValue,
    lowStockProducts,
    activeCustomers: customers.length,
    openTickets,
    revenueByDay,
    gatewayBreakdown,
    topProducts,
  };
}

export function queueEmail(
  recipient: string,
  subject: string,
  templateType: EmailLog['templateType'],
  bodyPreview: string
): void {
  const db = getDb();
  db.prepare(
    'INSERT INTO email_logs (recipient, subject, template_type, body_preview, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(recipient, subject, templateType, bodyPreview, 'sent', new Date().toISOString());
}

export async function testMySqlConnection(cfg: {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const conn = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port || 3306,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      connectTimeout: 4000,
    });
    await conn.ping();
    await conn.end();
    return { ok: true, message: 'MySQL connection verified successfully.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach MySQL server';
    return { ok: false, message: msg };
  }
}
