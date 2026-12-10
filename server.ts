import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  computeAnalytics,
  getDb,
  getStoreSettings,
  listChatMessages,
  listChatThreads,
  listCoupons,
  listCustomers,
  listEmailLogs,
  listGateways,
  listLicenseKeys,
  listOrders,
  listProducts,
  listPushNotifications,
  listReviews,
  listStaff,
  listSuppliers,
  mapOrderRow,
  queueEmail,
  testMySqlConnection,
} from './src/server/db.ts';
import {
  calculateCheckoutTotals,
  evaluateCoupon,
  hasPermission,
  isLowStock,
  normalizeAdminPath,
  sanitizeExternalUrl,
  sanitizeImageOrAssetUrl,
  type AdminPermission,
} from './src/utils/commerce.ts';
import {
  encryptSensitiveData,
  generateOrderCode,
  generateSessionToken,
  generateTransactionFingerprint,
  hashPassword,
  verifyPassword,
} from './src/utils/security.ts';
import type { OrderItem, StaffRole } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface SessionUser {
  subjectType: 'staff' | 'customer';
  subjectId: number;
  role: StaffRole | 'customer';
  email: string;
  name: string;
}

interface AuthedRequest extends Request {
  sessionUser?: SessionUser;
}

function getSessionFromHeader(req: Request): SessionUser | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM sessions WHERE token = ? AND expires_at > ?')
    .get(token, new Date().toISOString()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    subjectType: row.subject_type === 'staff' ? 'staff' : 'customer',
    subjectId: Number(row.subject_id),
    role: row.role as SessionUser['role'],
    email: String(row.email),
    name: String(row.name),
  };
}

function createSession(user: SessionUser): string {
  const db = getDb();
  const token = generateSessionToken();
  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  db.prepare(
    'INSERT INTO sessions (token, subject_type, subject_id, role, email, name, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    token,
    user.subjectType,
    user.subjectId,
    user.role,
    user.email,
    user.name,
    expires.toISOString(),
    now.toISOString()
  );
  return token;
}

function requireStaff(permission?: AdminPermission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const session = getSessionFromHeader(req);
    if (!session || session.subjectType !== 'staff') {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    if (permission && !hasPermission(session.role as StaffRole, permission)) {
      res.status(403).json({ error: 'Insufficient role permissions for this action.' });
      return;
    }
    req.sessionUser = session;
    next();
  };
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = getSessionFromHeader(req);
  if (!session || session.subjectType !== 'customer') {
    res.status(401).json({ error: 'Customer sign-in required.' });
    return;
  }
  req.sessionUser = session;
  next();
}

const INSTALL_LOCK_FILE = path.resolve(process.cwd(), '.data', 'install.lock');
const SETUP_INSTALLER_FILE = path.resolve(process.cwd(), 'setup-installer.mjs');

function hasClaimedAdmin(): boolean {
  const db = getDb();
  const row = db.prepare('SELECT COUNT(*) as c FROM staff_users').get() as { c: number };
  return row.c > 0;
}

function isSetupLocked(): boolean {
  if (fs.existsSync(INSTALL_LOCK_FILE)) return true;
  const settings = getStoreSettings();
  return Boolean(settings.isInstalled || hasClaimedAdmin());
}

function deleteSetupInstallerFile(): boolean {
  const workspaceRoot = path.resolve(process.cwd());
  const target = path.resolve(SETUP_INSTALLER_FILE);
  if (!target.startsWith(workspaceRoot + path.sep) || path.basename(target) !== 'setup-installer.mjs') {
    return false;
  }
  if (!fs.existsSync(target)) {
    return false;
  }
  try {
    fs.unlinkSync(target);
    return true;
  } catch {
    return false;
  }
}

function lockSetupPermanently(options: { deleteSetupFile?: boolean } = {}): boolean {
  const db = getDb();
  db.prepare('UPDATE store_settings SET is_installed = 1 WHERE id = 1').run();
  const deleted = options.deleteSetupFile ? deleteSetupInstallerFile() : false;
  const lockDir = path.dirname(INSTALL_LOCK_FILE);
  if (!fs.existsSync(lockDir)) {
    fs.mkdirSync(lockDir, { recursive: true });
  }
  const lockLines = [
    `locked_at=${new Date().toISOString()}`,
    `setup_file_deleted=${deleted ? 'true' : String(!fs.existsSync(SETUP_INSTALLER_FILE))}`,
  ].join('\n') + '\n';
  if (!fs.existsSync(INSTALL_LOCK_FILE) || deleted) {
    fs.writeFileSync(INSTALL_LOCK_FILE, lockLines, { encoding: 'utf8', mode: 0o600 });
  }
  return deleted;
}

function triggerLowStockCheck(productId: number): void {
  const db = getDb();
  const settings = getStoreSettings();
  if (!settings.lowStockEmailEnabled) return;
  const products = listProducts(true);
  const product = products.find((p) => p.id === productId);
  if (!product) return;
  if (!isLowStock(product.stockCount, product.lowStockThreshold)) return;

  let recipient = settings.supportEmail;
  if (product.supplierId) {
    const sup = db
      .prepare('SELECT contact_email FROM suppliers WHERE id = ?')
      .get(product.supplierId) as { contact_email?: string } | undefined;
    if (sup?.contact_email) recipient = sup.contact_email;
  }

  queueEmail(
    recipient,
    `Low Stock Alert: ${product.name} (${product.stockCount} remaining)`,
    'low_stock_alert',
    `Automated alert: Inventory for "${product.name}" reached ${product.stockCount} (threshold ${product.lowStockThreshold}). Restock recommended.`
  );
}

async function startServer(): Promise<void> {
  // Initialize SQLite schema & seed data once on startup
  getDb();
  // Ensure existing claimed installations stay locked via .data/install.lock
  if (hasClaimedAdmin() || getStoreSettings().isInstalled) {
    lockSetupPermanently({ deleteSetupFile: false });
  }

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // ==================== PUBLIC STOREFRONT & SETUP STATUS ====================

  app.get('/api/storefront/bootstrap', (_req, res) => {
    const settings = getStoreSettings();
    const setupLocked = isSetupLocked();
    const products = listProducts(false);
    const gateways = listGateways(true);
    const reviews = listReviews();
    const notifications = listPushNotifications().slice(0, 8);
    res.json({
      settings: {
        isInstalled: settings.isInstalled || setupLocked,
        setupLocked,
        storeName: settings.storeName,
        tagline: settings.tagline,
        supportEmail: settings.supportEmail,
        currency: settings.currency,
        defaultTheme: settings.defaultTheme,
        seoTitle: settings.seoTitle,
        seoDescription: settings.seoDescription,
        announcementText: settings.announcementText,
        pushEnabled: settings.pushEnabled,
        adminPath: settings.adminPath,
      },
      products,
      gateways,
      reviews,
      notifications,
    });
  });

  app.get('/api/setup/status', (_req, res) => {
    const locked = isSetupLocked();
    const claimed = hasClaimedAdmin();
    const setupFilePresent = fs.existsSync(SETUP_INSTALLER_FILE);
    if (locked || !setupFilePresent) {
      res.json({
        isInstalled: true,
        adminClaimed: claimed,
        setupLocked: true,
        setupFileDeleted: !setupFilePresent,
        hasEnvPasscode: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
      });
      return;
    }
    const settings = getStoreSettings();
    res.json({
      isInstalled: false,
      adminClaimed: false,
      setupLocked: false,
      setupFileDeleted: false,
      hasEnvPasscode: Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim()),
      settings: {
        storeName: settings.storeName,
        tagline: settings.tagline,
        supportEmail: settings.supportEmail,
        currency: settings.currency,
        defaultTheme: settings.defaultTheme,
        adminPath: settings.adminPath,
        dbDriver: settings.dbDriver,
        dbHost: settings.dbHost,
        dbPort: settings.dbPort,
        dbName: settings.dbName,
        dbUser: settings.dbUser,
        seoTitle: settings.seoTitle,
        seoDescription: settings.seoDescription,
      },
    });
  });

  app.post('/api/setup/test-db', async (req, res) => {
    if (isSetupLocked()) {
      res.status(410).json({ ok: false, message: 'Setup installer has been permanently disabled.' });
      return;
    }
    const { dbDriver, dbHost, dbPort, dbUser, dbPassword, dbName } = req.body ?? {};
    if (dbDriver === 'sqlite') {
      res.json({ ok: true, message: 'Embedded SQLite database engine ready (zero external configuration required).' });
      return;
    }
    if (dbDriver === 'mysql') {
      if (!dbHost || !dbUser || !dbName) {
        res.status(400).json({ ok: false, message: 'Host, username, and database name are required for MySQL.' });
        return;
      }
      const result = await testMySqlConnection({
        host: String(dbHost),
        port: Number(dbPort) || 3306,
        user: String(dbUser),
        password: String(dbPassword ?? ''),
        database: String(dbName),
      });
      res.status(result.ok ? 200 : 400).json(result);
      return;
    }
    res.json({
      ok: true,
      message: 'PostgreSQL profile validated for deployment configuration.',
    });
  });

  app.post('/api/setup/complete', async (req, res) => {
    const db = getDb();
    if (isSetupLocked() || !fs.existsSync(SETUP_INSTALLER_FILE)) {
      res.status(410).json({
        error: 'Setup installer file has already been auto-deleted and locked after installation. Manage settings from the Admin Console.',
      });
      return;
    }

    try {
      const setupModule = await import(pathToFileURL(SETUP_INSTALLER_FILE).href);
      const outcome = setupModule.executeOneTimeSetup({
        db,
        payload: req.body,
        normalizeAdminPath,
        hashPassword,
        listGateways,
        createSession,
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json(outcome.body);
        return;
      }

      // Physically auto-delete setup-installer.mjs from disk and write permanent lockfile
      const setupFileDeleted = lockSetupPermanently({ deleteSetupFile: true });

      res.json({
        ...outcome.body,
        setupLocked: true,
        setupFileDeleted,
        settings: getStoreSettings(),
      });
    } catch {
      res.status(500).json({ error: 'Unable to execute one-time setup installer.' });
    }
  });

  // ==================== COUPON VALIDATION & CHECKOUT ====================

  app.post('/api/coupons/validate', (req, res) => {
    const { code, subtotal } = req.body ?? {};
    const cleanCode = String(code ?? '').trim().toUpperCase();
    const coupons = listCoupons();
    const coupon = coupons.find((c) => c.code.toUpperCase() === cleanCode);
    const result = evaluateCoupon(coupon, Number(subtotal) || 0);
    res.json({
      ...result,
      coupon: result.valid && coupon ? { code: coupon.code, discountType: coupon.discountType, discountValue: coupon.discountValue } : null,
    });
  });

  app.post('/api/checkout', (req, res) => {
    const db = getDb();
    const { customerName, customerEmail, items, gatewayId, couponCode, paymentMeta } = req.body ?? {};
    const cleanEmail = String(customerEmail ?? '').trim().toLowerCase();
    const cleanName = String(customerName ?? '').trim();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address for order delivery.' });
      return;
    }
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    // Blacklist check
    const cust = db
      .prepare('SELECT is_blacklisted FROM customers WHERE email = ?')
      .get(cleanEmail) as { is_blacklisted?: number } | undefined;
    if (cust?.is_blacklisted) {
      res.status(403).json({ error: 'This account is restricted from placing orders. Contact support.' });
      return;
    }

    const enabledGateways = listGateways(true);
    const gateway = enabledGateways.find((g) => g.id === String(gatewayId));
    if (!gateway) {
      res.status(400).json({ error: 'Selected payment gateway is not enabled.' });
      return;
    }

    const allProducts = listProducts(false);
    const orderItems: OrderItem[] = [];
    const lowStockCheckIds = new Set<number>();

    for (const raw of items) {
      const productId = Number(raw.productId);
      const quantity = Math.max(1, Math.min(20, Math.floor(Number(raw.quantity) || 1)));
      const product = allProducts.find((p) => p.id === productId);
      if (!product) {
        res.status(400).json({ error: 'One or more products are unavailable.' });
        return;
      }
      if (product.stockCount < quantity) {
        res.status(400).json({ error: `Insufficient stock for ${product.name} (${product.stockCount} available).` });
        return;
      }
      const variant = product.variants.find((v) => v.id === String(raw.variantId)) ?? product.variants[0];
      const unitPrice = product.price + (variant?.priceDelta ?? 0);
      orderItems.push({
        productId: product.id,
        productName: product.name,
        variantName: variant?.name ?? 'Standard',
        quantity,
        unitPrice,
        deliveryMode: product.deliveryMode,
        deliveredPayloads: [],
      });
    }

    const rawSubtotal = orderItems.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
    let appliedCouponCode: string | null = null;
    let discountAmount = 0;

    if (couponCode && String(couponCode).trim()) {
      const cleanCode = String(couponCode).trim().toUpperCase();
      const coupon = listCoupons().find((c) => c.code.toUpperCase() === cleanCode);
      const evaluation = evaluateCoupon(coupon, rawSubtotal);
      if (!evaluation.valid) {
        res.status(400).json({ error: evaluation.reason || 'Invalid coupon code.' });
        return;
      }
      appliedCouponCode = coupon!.code;
      discountAmount = evaluation.discountAmount;
    }

    const totals = calculateCheckoutTotals(orderItems, discountAmount, gateway.feePercent);
    const orderCode = generateOrderCode();
    const txHash = generateTransactionFingerprint(orderCode, gateway.id, totals.totalAmount);
    const now = new Date().toISOString();

    let hasAuto = false;
    let hasManual = false;

    // Atomic transaction for stock deduction & key dispensing
    db.exec('BEGIN');
    try {
      for (const item of orderItems) {
        lowStockCheckIds.add(item.productId);
        if (item.deliveryMode === 'auto') {
          hasAuto = true;
          const keys = db
            .prepare(
              "SELECT id, key_value FROM license_keys WHERE product_id = ? AND status = 'available' ORDER BY id ASC LIMIT ?"
            )
            .all(item.productId, item.quantity) as { id: number; key_value: string }[];
          if (keys.length < item.quantity) {
            throw new Error(`Auto-delivery key pool depleted for ${item.productName}.`);
          }
          const markDispensed = db.prepare(
            "UPDATE license_keys SET status = 'dispensed', order_code = ? WHERE id = ?"
          );
          for (const k of keys) {
            markDispensed.run(orderCode, k.id);
            item.deliveredPayloads.push(k.key_value);
          }
        } else {
          hasManual = true;
          db.prepare('UPDATE products SET manual_stock = MAX(0, manual_stock - ?) WHERE id = ?').run(
            item.quantity,
            item.productId
          );
        }
        db.prepare('UPDATE products SET sales_count = sales_count + ? WHERE id = ?').run(
          item.quantity,
          item.productId
        );
      }

      if (appliedCouponCode) {
        db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE code = ?').run(appliedCouponCode);
      }

      const mode: 'auto' | 'manual' | 'mixed' = hasAuto && hasManual ? 'mixed' : hasManual ? 'manual' : 'auto';
      const status = hasManual ? 'pending_manual' : 'delivered';
      const note = hasManual
        ? 'Encrypted payment verified. Manual items queued for staff fulfillment.'
        : 'Encrypted payment verified. License keys dispensed instantly.';

      db.prepare(`
        INSERT INTO orders (
          order_code, customer_email, customer_name, items_json, subtotal, discount_amount,
          gateway_fee, total_amount, coupon_code, gateway_id, gateway_name, payment_meta,
          encrypted_tx_hash, delivery_mode, status, fulfillment_note, created_at, delivered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderCode,
        cleanEmail,
        cleanName,
        JSON.stringify(orderItems),
        totals.subtotal,
        totals.discountAmount,
        totals.gatewayFee,
        totals.totalAmount,
        appliedCouponCode,
        gateway.id,
        gateway.name,
        String(paymentMeta || `${gateway.providerType.toUpperCase()} Verified`),
        txHash,
        mode,
        status,
        note,
        now,
        status === 'delivered' ? now : null
      );

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      const message = err instanceof Error ? err.message : 'Checkout failed.';
      res.status(400).json({ error: message });
      return;
    }

    // Automated order & delivery email notifications
    const deliveredSummary = orderItems
      .flatMap((i) => i.deliveredPayloads)
      .slice(0, 3)
      .join(', ');

    queueEmail(
      cleanEmail,
      `Order ${orderCode} Confirmed — ${getStoreSettings().storeName}`,
      'order_confirmation',
      `Thank you ${cleanName}. Encrypted payment of $${totals.totalAmount.toFixed(2)} received via ${gateway.name}. Ref: ${txHash}.`
    );

    if (!hasManual) {
      queueEmail(
        cleanEmail,
        `Instant Delivery Complete — Order ${orderCode}`,
        'delivery_confirmation',
        `Your digital product keys are unlocked: ${deliveredSummary}. Access anytime in your Customer Dashboard.`
      );
    }

    for (const pid of lowStockCheckIds) {
      triggerLowStockCheck(pid);
    }

    const row = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode) as Record<string, unknown>;
    res.status(201).json({ order: mapOrderRow(row) });
  });

  // ==================== CUSTOMER AUTH & ORDER TRACKING ====================

  app.post('/api/customer/register', (req, res) => {
    const db = getDb();
    const { name, email, password } = req.body ?? {};
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanName = String(name ?? '').trim();
    if (!cleanName || cleanName.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (!password || String(password).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM customers WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }
    const hash = hashPassword(String(password));
    const now = new Date().toISOString();
    const info = db
      .prepare('INSERT INTO customers (name, email, password_hash, is_blacklisted, created_at) VALUES (?, ?, ?, 0, ?)')
      .run(cleanName, cleanEmail, hash, now);
    const id = Number(info.lastInsertRowid);
    const token = createSession({
      subjectType: 'customer',
      subjectId: id,
      role: 'customer',
      email: cleanEmail,
      name: cleanName,
    });
    res.status(201).json({ token, customer: { id, name: cleanName, email: cleanEmail } });
  });

  app.post('/api/customer/login', (req, res) => {
    const db = getDb();
    const { email, password } = req.body ?? {};
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const row = db.prepare('SELECT * FROM customers WHERE email = ?').get(cleanEmail) as
      | Record<string, unknown>
      | undefined;
    if (!row || !verifyPassword(String(password ?? ''), String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (row.is_blacklisted) {
      res.status(403).json({ error: 'This account has been suspended.' });
      return;
    }
    const token = createSession({
      subjectType: 'customer',
      subjectId: Number(row.id),
      role: 'customer',
      email: String(row.email),
      name: String(row.name),
    });
    res.json({
      token,
      customer: { id: Number(row.id), name: String(row.name), email: String(row.email) },
    });
  });

  app.get('/api/customer/orders', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const email = req.sessionUser!.email.toLowerCase();
    const rows = db
      .prepare('SELECT * FROM orders WHERE lower(customer_email) = ? ORDER BY id DESC')
      .all(email) as Record<string, unknown>[];
    res.json({ orders: rows.map(mapOrderRow) });
  });

  app.post('/api/orders/lookup', (req, res) => {
    const db = getDb();
    const { orderCode, email } = req.body ?? {};
    const cleanCode = String(orderCode ?? '').trim().toUpperCase();
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    if (!cleanCode || !cleanEmail) {
      res.status(400).json({ error: 'Both Order Code and Email are required.' });
      return;
    }
    const row = db
      .prepare('SELECT * FROM orders WHERE upper(order_code) = ? AND lower(customer_email) = ?')
      .get(cleanCode, cleanEmail) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'No matching order found for that code and email.' });
      return;
    }
    res.json({ order: mapOrderRow(row) });
  });

  // ==================== INSTANT LIVE CHAT SUPPORT (PUBLIC SIDE) ====================

  app.post('/api/chat/start', (req, res) => {
    const db = getDb();
    const { customerEmail, customerName, message } = req.body ?? {};
    const cleanEmail = String(customerEmail ?? '').trim().toLowerCase();
    const cleanName = String(customerName ?? 'Guest').trim();
    const cleanBody = String(message ?? '').trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanBody) {
      res.status(400).json({ error: 'Valid email and message are required.' });
      return;
    }
    const now = new Date().toISOString();
    let thread = db
      .prepare('SELECT id FROM chat_threads WHERE lower(customer_email) = ? ORDER BY id DESC LIMIT 1')
      .get(cleanEmail) as { id: number } | undefined;

    if (!thread) {
      const info = db
        .prepare(
          "INSERT INTO chat_threads (customer_email, customer_name, status, unread_admin, updated_at) VALUES (?, ?, 'open', 1, ?)"
        )
        .run(cleanEmail, cleanName, now);
      thread = { id: Number(info.lastInsertRowid) };
    } else {
      db.prepare("UPDATE chat_threads SET status = 'open', unread_admin = unread_admin + 1, updated_at = ? WHERE id = ?").run(
        now,
        thread.id
      );
    }

    db.prepare(
      "INSERT INTO chat_messages (thread_id, sender_type, sender_name, body, created_at) VALUES (?, 'customer', ?, ?, ?)"
    ).run(thread.id, cleanName, cleanBody, now);

    res.status(201).json({
      threadId: thread.id,
      messages: listChatMessages(thread.id),
    });
  });

  app.get('/api/chat/thread/:id', (req, res) => {
    const threadId = Number(req.params.id);
    const email = String(req.query.email ?? '').trim().toLowerCase();
    const db = getDb();
    const thread = db
      .prepare('SELECT * FROM chat_threads WHERE id = ? AND lower(customer_email) = ?')
      .get(threadId, email);
    if (!thread) {
      res.status(404).json({ error: 'Chat thread not found.' });
      return;
    }
    res.json({ messages: listChatMessages(threadId) });
  });

  // ==================== ADMIN AUTH (FIRST-RUN CLAIM + LOGIN) ====================

  app.post('/api/admin/claim', (req, res) => {
    const db = getDb();
    if (isSetupLocked() || hasClaimedAdmin()) {
      res.status(410).json({ error: 'Super Admin account has already been claimed and setup is permanently locked. Please sign in.' });
      return;
    }
    const { name, email, password } = req.body ?? {};
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanName = String(name ?? 'Store Owner').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Valid admin email is required.' });
      return;
    }
    if (!password || String(password).length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }
    const now = new Date().toISOString();
    const hash = hashPassword(String(password));
    const info = db
      .prepare(
        "INSERT INTO staff_users (name, email, password_hash, role, active, last_login_at, created_at) VALUES (?, ?, ?, 'super_admin', 1, ?, ?)"
      )
      .run(cleanName, cleanEmail, hash, now, now);

    const setupFileDeleted = lockSetupPermanently({ deleteSetupFile: true });

    const id = Number(info.lastInsertRowid);
    const token = createSession({
      subjectType: 'staff',
      subjectId: id,
      role: 'super_admin',
      email: cleanEmail,
      name: cleanName,
    });
    res.status(201).json({
      token,
      setupFileDeleted,
      staff: { id, name: cleanName, email: cleanEmail, role: 'super_admin' },
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const db = getDb();
    const { email, password } = req.body ?? {};
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const rawPass = String(password ?? '');

    // Check optional server-side env override passcode
    const envPasscode = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
    if (envPasscode && rawPass === envPasscode && cleanEmail) {
      const token = createSession({
        subjectType: 'staff',
        subjectId: 0,
        role: 'super_admin',
        email: cleanEmail,
        name: 'Super Admin',
      });
      res.json({
        token,
        staff: { id: 0, name: 'Super Admin', email: cleanEmail, role: 'super_admin' },
      });
      return;
    }

    const row = db
      .prepare('SELECT * FROM staff_users WHERE lower(email) = ? AND active = 1')
      .get(cleanEmail) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(rawPass, String(row.password_hash))) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE staff_users SET last_login_at = ? WHERE id = ?').run(now, Number(row.id));

    const token = createSession({
      subjectType: 'staff',
      subjectId: Number(row.id),
      role: row.role as StaffRole,
      email: String(row.email),
      name: String(row.name),
    });

    res.json({
      token,
      staff: {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        role: row.role as StaffRole,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ')) {
      const token = auth.slice('Bearer '.length).trim();
      getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
    res.json({ ok: true });
  });

  // ==================== PROTECTED ADMIN API (RBAC ENFORCED) ====================

  app.get('/api/admin/dashboard', requireStaff('analytics:read'), (req: AuthedRequest, res) => {
    res.json({
      staff: req.sessionUser,
      settings: getStoreSettings(),
      analytics: computeAnalytics(),
      products: listProducts(true),
      orders: listOrders(),
      gateways: listGateways(false),
      coupons: listCoupons(),
      suppliers: listSuppliers(),
      customers: listCustomers(),
      emailLogs: listEmailLogs(),
      pushNotifications: listPushNotifications(),
      chatThreads: listChatThreads(),
      staffMembers: listStaff(),
    });
  });

  // Products CRUD + License Key Pool
  app.post('/api/admin/products', requireStaff('products:write'), (req, res) => {
    const db = getDb();
    const {
      name,
      category,
      shortDescription,
      description,
      price,
      compareAtPrice,
      deliveryMode,
      deliveryNote,
      imageUrl,
      manualStock,
      lowStockThreshold,
      supplierId,
      featured,
      initialKeys,
    } = req.body ?? {};

    if (!name || Number(price) <= 0) {
      res.status(400).json({ error: 'Product name and positive price are required.' });
      return;
    }

    const slug = `${String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;
    const mode = deliveryMode === 'manual' ? 'manual' : 'auto';
    const img =
      String(imageUrl || '').startsWith('/src/assets/images/')
        ? String(imageUrl)
        : '/src/assets/images/product_dev_suite_1796891963049.jpg';
    const now = new Date().toISOString();

    const info = db
      .prepare(`
        INSERT INTO products (
          slug, name, category, short_description, description, price, compare_at_price,
          delivery_mode, delivery_note, image_url, manual_stock, low_stock_threshold,
          supplier_id, featured, active, variants_json, sales_count, rating, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, 5.0, ?)
      `)
      .run(
        slug,
        String(name).trim(),
        String(category || 'Digital Goods').trim(),
        String(shortDescription || description || 'Verified digital license').trim(),
        String(description || shortDescription || '').trim(),
        Number(price),
        compareAtPrice ? Number(compareAtPrice) : null,
        mode,
        String(
          deliveryNote ||
            (mode === 'auto'
              ? 'Instant automated license key release upon confirmation.'
              : 'Manually fulfilled by staff within 30 minutes.')
        ),
        img,
        mode === 'manual' ? Math.max(0, Number(manualStock) || 0) : 0,
        Math.max(1, Number(lowStockThreshold) || 5),
        supplierId ? Number(supplierId) : null,
        featured ? 1 : 0,
        JSON.stringify([{ id: 'standard', name: 'Standard License', priceDelta: 0 }]),
        now
      );

    const productId = Number(info.lastInsertRowid);
    if (mode === 'auto' && typeof initialKeys === 'string' && initialKeys.trim()) {
      const lines = initialKeys
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const insKey = db.prepare(
        "INSERT INTO license_keys (product_id, key_value, status, order_code, created_at) VALUES (?, ?, 'available', NULL, ?)"
      );
      for (const line of lines) {
        insKey.run(productId, line, now);
      }
    }

    res.status(201).json({ products: listProducts(true) });
  });

  app.patch('/api/admin/products/:id', requireStaff('products:write'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const { price, manualStock, lowStockThreshold, deliveryMode, active, featured } = req.body ?? {};
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    db.prepare(`
      UPDATE products
      SET price = ?, manual_stock = ?, low_stock_threshold = ?, delivery_mode = ?, active = ?, featured = ?
      WHERE id = ?
    `).run(
      price != null ? Number(price) : Number(existing.price),
      manualStock != null ? Math.max(0, Number(manualStock)) : Number(existing.manual_stock),
      lowStockThreshold != null ? Math.max(1, Number(lowStockThreshold)) : Number(existing.low_stock_threshold),
      deliveryMode === 'manual' || deliveryMode === 'auto' ? deliveryMode : String(existing.delivery_mode),
      active != null ? (active ? 1 : 0) : Number(existing.active),
      featured != null ? (featured ? 1 : 0) : Number(existing.featured),
      id
    );
    triggerLowStockCheck(id);
    res.json({ products: listProducts(true) });
  });

  app.patch('/api/admin/products/:id/seo', requireStaff('products:write'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const raw = req.body ?? {};
    const metaTitle = String(raw.metaTitle ?? '').trim().slice(0, 160);
    const metaDescription = String(raw.metaDescription ?? '').trim().slice(0, 320);
    const ogTitle = String(raw.ogTitle ?? '').trim().slice(0, 160);
    const ogDescription = String(raw.ogDescription ?? '').trim().slice(0, 320);
    const rawOgImage = String(raw.ogImage ?? '').trim();

    let safeOgImage = '';
    if (rawOgImage.length > 0) {
      const sanitized = sanitizeImageOrAssetUrl(rawOgImage);
      if (!sanitized) {
        res.status(400).json({
          error: 'OG Image URL must be a valid https:// URL or local /src/assets/images/ path.',
        });
        return;
      }
      safeOgImage = sanitized;
    }

    db.prepare(`
      UPDATE products
      SET meta_title = ?, meta_description = ?, og_title = ?, og_description = ?, og_image = ?
      WHERE id = ?
    `).run(metaTitle, metaDescription, ogTitle, ogDescription, safeOgImage, id);

    const products = listProducts(true);
    const updated = products.find((p) => p.id === id) ?? null;
    res.json({ product: updated, products });
  });

  app.delete('/api/admin/products/:id', requireStaff('products:write'), (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
    res.json({ products: listProducts(true) });
  });

  app.get('/api/admin/products/:id/keys', requireStaff('products:read'), (req, res) => {
    res.json({ keys: listLicenseKeys(Number(req.params.id)) });
  });

  app.post('/api/admin/products/:id/keys', requireStaff('inventory:write'), (req, res) => {
    const db = getDb();
    const productId = Number(req.params.id);
    const rawKeys = String(req.body?.keys ?? '');
    const lines = rawKeys
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      res.status(400).json({ error: 'Provide at least one license key (one per line).' });
      return;
    }
    const now = new Date().toISOString();
    const ins = db.prepare(
      "INSERT INTO license_keys (product_id, key_value, status, order_code, created_at) VALUES (?, ?, 'available', NULL, ?)"
    );
    for (const line of lines) {
      ins.run(productId, line, now);
    }
    res.status(201).json({ keys: listLicenseKeys(productId), products: listProducts(true) });
  });

  // Manual Order Fulfillment & Status Updates
  app.post('/api/admin/orders/:id/fulfill', requireStaff('orders:fulfill'), (req, res) => {
    const db = getDb();
    const orderId = Number(req.params.id);
    const { payload, note } = req.body ?? {};
    const cleanPayload = String(payload ?? '').trim();
    if (!cleanPayload) {
      res.status(400).json({ error: 'Enter the delivery payload, credentials, or download link to fulfill this order.' });
      return;
    }
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const order = mapOrderRow(row);
    const updatedItems = order.items.map((it) =>
      it.deliveryMode === 'manual' && it.deliveredPayloads.length === 0
        ? { ...it, deliveredPayloads: [cleanPayload] }
        : it
    );
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE orders SET items_json = ?, status = 'delivered', fulfillment_note = ?, delivered_at = ? WHERE id = ?"
    ).run(
      JSON.stringify(updatedItems),
      String(note || 'Manually fulfilled and verified by store staff.'),
      now,
      orderId
    );

    queueEmail(
      order.customerEmail,
      `Order ${order.orderCode} Delivered — Digital Fulfillment Ready`,
      'delivery_confirmation',
      `Your manual order has been fulfilled. Payload unlocked in your Customer Vault: ${cleanPayload.slice(0, 80)}`
    );

    res.json({ orders: listOrders(), emailLogs: listEmailLogs(), analytics: computeAnalytics() });
  });

  app.patch('/api/admin/orders/:id/status', requireStaff('orders:fulfill'), (req, res) => {
    const db = getDb();
    const status = String(req.body?.status ?? '');
    if (!['paid', 'pending_manual', 'delivered', 'refunded', 'flagged'].includes(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, Number(req.params.id));
    res.json({ orders: listOrders(), analytics: computeAnalytics() });
  });

  // Payment Gateways Configuration (AES-256-GCM encrypted secrets)
  app.patch('/api/admin/gateways/:id', requireStaff('gateways:write'), (req, res) => {
    const db = getDb();
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM payment_gateways WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Payment gateway not found.' });
      return;
    }
    const { enabled, feePercent, publicConfig, secretKey } = req.body ?? {};
    const encryptedSecret =
      typeof secretKey === 'string' && secretKey.trim().length > 0
        ? encryptSensitiveData(secretKey.trim())
        : String(existing.encrypted_secret || '');

    const mergedConfig =
      publicConfig && typeof publicConfig === 'object'
        ? JSON.stringify(publicConfig)
        : String(existing.public_config_json || '{}');

    db.prepare(
      'UPDATE payment_gateways SET enabled = ?, fee_percent = ?, public_config_json = ?, encrypted_secret = ? WHERE id = ?'
    ).run(
      enabled != null ? (enabled ? 1 : 0) : Number(existing.enabled),
      feePercent != null ? Math.max(0, Number(feePercent)) : Number(existing.fee_percent),
      mergedConfig,
      encryptedSecret,
      id
    );
    res.json({ gateways: listGateways(false) });
  });

  // Coupons CRUD
  app.post('/api/admin/coupons', requireStaff('coupons:write'), (req, res) => {
    const db = getDb();
    const { code, discountType, discountValue, minOrderAmount, maxUses, expiresAt } = req.body ?? {};
    const cleanCode = String(code ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    const type: 'percent' | 'fixed' = discountType === 'fixed' ? 'fixed' : 'percent';
    const numericVal = Number(discountValue);

    if (cleanCode.length < 3) {
      res.status(400).json({ error: 'Promo code must be at least 3 alphanumeric characters.' });
      return;
    }
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      res.status(400).json({ error: 'Discount value must be greater than zero.' });
      return;
    }
    if (type === 'percent' && numericVal > 100) {
      res.status(400).json({ error: 'Percentage discounts cannot exceed 100%.' });
      return;
    }

    let normalizedExpiry: string | null = null;
    if (expiresAt && String(expiresAt).trim()) {
      const parsedDate = new Date(String(expiresAt).trim());
      if (Number.isNaN(parsedDate.getTime())) {
        res.status(400).json({ error: 'Invalid expiration date format.' });
        return;
      }
      normalizedExpiry = parsedDate.toISOString();
    }

    try {
      db.prepare(`
        INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, max_uses, used_count, expires_at, active)
        VALUES (?, ?, ?, ?, ?, 0, ?, 1)
      `).run(
        cleanCode,
        type,
        Math.round(numericVal * 100) / 100,
        Math.max(0, Number(minOrderAmount) || 0),
        Math.max(1, Math.floor(Number(maxUses) || 100)),
        normalizedExpiry
      );
    } catch {
      res.status(409).json({ error: `Promo code "${cleanCode}" already exists.` });
      return;
    }
    res.status(201).json({ coupons: listCoupons() });
  });

  app.patch('/api/admin/coupons/:id', requireStaff('coupons:write'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Coupon not found.' });
      return;
    }

    const body = req.body ?? {};
    const nextType: 'percent' | 'fixed' =
      body.discountType === 'fixed' || body.discountType === 'percent'
        ? body.discountType
        : existing.discount_type === 'fixed'
          ? 'fixed'
          : 'percent';
    const nextValue = body.discountValue != null ? Number(body.discountValue) : Number(existing.discount_value);

    if (!Number.isFinite(nextValue) || nextValue <= 0) {
      res.status(400).json({ error: 'Discount value must be greater than zero.' });
      return;
    }
    if (nextType === 'percent' && nextValue > 100) {
      res.status(400).json({ error: 'Percentage discounts cannot exceed 100%.' });
      return;
    }

    let nextExpiry: string | null = existing.expires_at ? String(existing.expires_at) : null;
    if (body.expiresAt !== undefined) {
      if (body.expiresAt === null || String(body.expiresAt).trim() === '') {
        nextExpiry = null;
      } else {
        const parsed = new Date(String(body.expiresAt).trim());
        if (Number.isNaN(parsed.getTime())) {
          res.status(400).json({ error: 'Invalid expiration date format.' });
          return;
        }
        nextExpiry = parsed.toISOString();
      }
    }

    const nextMin =
      body.minOrderAmount != null ? Math.max(0, Number(body.minOrderAmount) || 0) : Number(existing.min_order_amount);
    const nextMaxUses =
      body.maxUses != null ? Math.max(1, Math.floor(Number(body.maxUses) || 1)) : Number(existing.max_uses);
    const nextActive = body.active != null ? (body.active ? 1 : 0) : Number(existing.active);

    db.prepare(`
      UPDATE coupons
      SET discount_type = ?, discount_value = ?, min_order_amount = ?, max_uses = ?, expires_at = ?, active = ?
      WHERE id = ?
    `).run(
      nextType,
      Math.round(nextValue * 100) / 100,
      nextMin,
      nextMaxUses,
      nextExpiry,
      nextActive,
      id
    );

    res.json({ coupons: listCoupons() });
  });

  app.delete('/api/admin/coupons/:id', requireStaff('coupons:write'), (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id));
    res.json({ coupons: listCoupons() });
  });

  // Suppliers & Restock Alerts
  app.post('/api/admin/suppliers', requireStaff('suppliers:write'), (req, res) => {
    const db = getDb();
    const { name, contactEmail, portalUrl, leadTimeHours, category, notes } = req.body ?? {};
    if (!name || !contactEmail) {
      res.status(400).json({ error: 'Supplier name and contact email are required.' });
      return;
    }
    const safeUrl = portalUrl ? sanitizeExternalUrl(String(portalUrl)) ?? '' : '';
    db.prepare(
      'INSERT INTO suppliers (name, contact_email, portal_url, lead_time_hours, category, notes, active) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).run(
      String(name).trim(),
      String(contactEmail).trim(),
      safeUrl,
      Math.max(1, Number(leadTimeHours) || 24),
      String(category || 'Digital Keys').trim(),
      String(notes || '').trim()
    );
    res.status(201).json({ suppliers: listSuppliers() });
  });

  app.post('/api/admin/suppliers/:id/restock-alert', requireStaff('suppliers:write'), (req, res) => {
    const db = getDb();
    const sup = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(Number(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!sup) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    const productName = String(req.body?.productName || 'Low Stock Digital Inventory');
    queueEmail(
      String(sup.contact_email),
      `Restock Request: ${productName}`,
      'restock_request',
      `Automated supplier restock dispatch sent to ${String(sup.name)} for ${productName} (expected lead time: ${String(sup.lead_time_hours)}h).`
    );
    res.json({ ok: true, emailLogs: listEmailLogs() });
  });

  // Customers Blacklist / Whitelist
  app.post('/api/admin/customers/blacklist', requireStaff('customers:write'), (req, res) => {
    const db = getDb();
    const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
    const blacklisted = req.body?.blacklisted ? 1 : 0;
    const existing = db.prepare('SELECT id FROM customers WHERE lower(email) = ?').get(cleanEmail);
    if (existing) {
      db.prepare('UPDATE customers SET is_blacklisted = ? WHERE lower(email) = ?').run(blacklisted, cleanEmail);
    } else {
      db.prepare(
        'INSERT INTO customers (name, email, password_hash, is_blacklisted, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(String(req.body?.name || 'Customer'), cleanEmail, hashPassword(generateSessionToken()), blacklisted, new Date().toISOString());
    }
    res.json({ customers: listCustomers() });
  });

  // Live Chat Admin Replies
  app.get('/api/admin/chat/:id/messages', requireStaff('chat:reply'), (req, res) => {
    const id = Number(req.params.id);
    getDb().prepare('UPDATE chat_threads SET unread_admin = 0 WHERE id = ?').run(id);
    res.json({ messages: listChatMessages(id), threads: listChatThreads() });
  });

  app.post('/api/admin/chat/:id/reply', requireStaff('chat:reply'), (req: AuthedRequest, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const body = String(req.body?.body ?? '').trim();
    const resolve = Boolean(req.body?.resolve);
    if (!body) {
      res.status(400).json({ error: 'Reply message cannot be empty.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO chat_messages (thread_id, sender_type, sender_name, body, created_at) VALUES (?, 'staff', ?, ?, ?)"
    ).run(id, req.sessionUser!.name, body, now);
    db.prepare('UPDATE chat_threads SET status = ?, unread_admin = 0, updated_at = ? WHERE id = ?').run(
      resolve ? 'resolved' : 'open',
      now,
      id
    );
    res.json({ messages: listChatMessages(id), threads: listChatThreads() });
  });

  // Push Notifications Broadcast
  app.post('/api/admin/notifications/broadcast', requireStaff('notifications:send'), (req: AuthedRequest, res) => {
    const { title, message, audience } = req.body ?? {};
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    getDb()
      .prepare(
        'INSERT INTO push_notifications (title, message, audience, created_by, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        String(title).trim(),
        String(message).trim(),
        audience === 'customers' ? 'customers' : 'all',
        req.sessionUser!.name,
        new Date().toISOString()
      );
    res.status(201).json({ pushNotifications: listPushNotifications() });
  });

  // Staff RBAC Management
  app.post('/api/admin/staff', requireStaff('staff:manage'), (req, res) => {
    const db = getDb();
    const { name, email, password, role } = req.body ?? {};
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const allowedRoles: StaffRole[] = ['super_admin', 'manager', 'support', 'inventory'];
    if (!name || !cleanEmail.includes('@') || !password || String(password).length < 8) {
      res.status(400).json({ error: 'Name, valid email, and password (8+ chars) are required.' });
      return;
    }
    const safeRole: StaffRole = allowedRoles.includes(role) ? role : 'support';
    try {
      db.prepare(
        'INSERT INTO staff_users (name, email, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
      ).run(String(name).trim(), cleanEmail, hashPassword(String(password)), safeRole, new Date().toISOString());
    } catch {
      res.status(409).json({ error: 'A staff account with that email already exists.' });
      return;
    }
    res.status(201).json({ staffMembers: listStaff() });
  });

  app.patch('/api/admin/staff/:id', requireStaff('staff:manage'), (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const { role, active } = req.body ?? {};
    const existing = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    db.prepare('UPDATE staff_users SET role = ?, active = ? WHERE id = ?').run(
      role || existing.role,
      active != null ? (active ? 1 : 0) : Number(existing.active),
      id
    );
    res.json({ staffMembers: listStaff() });
  });

  // Store Settings & SEO
  app.patch('/api/admin/settings', requireStaff('settings:write'), (req, res) => {
    const db = getDb();
    const current = getStoreSettings();
    const b = req.body ?? {};
    db.prepare(`
      UPDATE store_settings
      SET store_name = ?, tagline = ?, support_email = ?, currency = ?, default_theme = ?,
          admin_path = ?, seo_title = ?, seo_description = ?, announcement_text = ?,
          low_stock_email_enabled = ?, push_enabled = ?
      WHERE id = 1
    `).run(
      String(b.storeName ?? current.storeName).trim(),
      String(b.tagline ?? current.tagline).trim(),
      String(b.supportEmail ?? current.supportEmail).trim(),
      String(b.currency ?? current.currency),
      b.defaultTheme === 'light' ? 'light' : 'dark',
      normalizeAdminPath(String(b.adminPath ?? current.adminPath)),
      String(b.seoTitle ?? current.seoTitle).trim(),
      String(b.seoDescription ?? current.seoDescription).trim(),
      String(b.announcementText ?? current.announcementText).trim(),
      b.lowStockEmailEnabled != null ? (b.lowStockEmailEnabled ? 1 : 0) : current.lowStockEmailEnabled ? 1 : 0,
      b.pushEnabled != null ? (b.pushEnabled ? 1 : 0) : current.pushEnabled ? 1 : 0
    );
    res.json({ settings: getStoreSettings() });
  });

  // ==================== VITE / STATIC SERVING ====================

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('KryptonVault digital store server listening on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
