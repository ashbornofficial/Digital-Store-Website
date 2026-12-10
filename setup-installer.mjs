/**
 * One-time standalone store setup executor.
 * Loaded dynamically by server.ts ONLY on first-run installation, then
 * physically auto-deleted from disk (fs.unlinkSync) the moment setup completes.
 */

export function executeOneTimeSetup({
  db,
  payload,
  normalizeAdminPath,
  hashPassword,
  listGateways,
  createSession,
}) {
  const {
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
  } = payload ?? {};

  const cleanStoreName = String(storeName ?? '').trim();
  if (cleanStoreName.length < 2) {
    return { status: 400, body: { error: 'Store name must be at least 2 characters.' } };
  }
  if (!adminEmail || !String(adminEmail).includes('@')) {
    return { status: 400, body: { error: 'A valid Super Admin email is required.' } };
  }
  if (!adminPassword || String(adminPassword).length < 8) {
    return { status: 400, body: { error: 'Super Admin password must be at least 8 characters.' } };
  }

  const normalizedPath = normalizeAdminPath(String(adminPath || '/admin'));

  db.prepare(`
    UPDATE store_settings
    SET is_installed = 1,
        store_name = ?,
        tagline = ?,
        support_email = ?,
        currency = ?,
        default_theme = ?,
        admin_path = ?,
        seo_title = ?,
        db_driver = ?,
        db_host = ?,
        db_port = ?,
        db_name = ?,
        db_user = ?
    WHERE id = 1
  `).run(
    cleanStoreName,
    String(tagline || 'Instant digital goods with encrypted checkout.').trim(),
    String(supportEmail || adminEmail || 'support@kryptonvault.store').trim(),
    String(currency || 'USD'),
    defaultTheme === 'light' ? 'light' : 'dark',
    normalizedPath,
    `${cleanStoreName} — Digital Product Store & Instant Delivery`,
    dbDriver === 'mysql' || dbDriver === 'postgresql' ? dbDriver : 'sqlite',
    String(dbHost || '127.0.0.1'),
    String(dbPort || '3306'),
    String(dbName || 'kryptonvault_db'),
    String(dbUser || '')
  );

  if (Array.isArray(enabledGateways) && enabledGateways.length > 0) {
    const enabledSet = new Set(enabledGateways.map(String));
    const allGw = listGateways(false);
    const upd = db.prepare('UPDATE payment_gateways SET enabled = ? WHERE id = ?');
    for (const gw of allGw) {
      upd.run(enabledSet.has(gw.id) ? 1 : 0, gw.id);
    }
  }

  const emailLower = String(adminEmail).trim().toLowerCase();
  const nameClean = String(adminName || 'Store Owner').trim();
  const hash = hashPassword(String(adminPassword));
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO staff_users (name, email, password_hash, role, active, last_login_at, created_at) VALUES (?, ?, ?, 'super_admin', 1, ?, ?)"
    )
    .run(nameClean, emailLower, hash, now, now);

  const staffProfile = {
    id: Number(info.lastInsertRowid),
    name: nameClean,
    email: emailLower,
    role: 'super_admin',
  };

  const token = createSession({
    subjectType: 'staff',
    subjectId: staffProfile.id,
    role: 'super_admin',
    email: emailLower,
    name: nameClean,
  });

  return {
    status: 200,
    body: {
      ok: true,
      adminPath: normalizedPath,
      token,
      staff: staffProfile,
    },
  };
}
