<div align="center">

# KryptonVault

### Self-Hosted Digital Product Storefront & Encrypted Commerce Engine

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Database](https://img.shields.io/badge/Database-SQLite_%7C_MySQL_8-4F6EF7?style=flat-square)](#database--one-time-auto-locking-installer)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981?style=flat-square)](./LICENSE)

**A modern, SellAuth-inspired digital goods storefront built for one-time license sales—featuring instant automated key dispensing, manual fulfillment queues, AES-256-GCM encrypted multi-gateway checkout, discount coupon & SEO managers, a self-deleting one-time setup installer, and a hidden multilingual admin console.**

[Features](#-key-features) • [Visual Preview](#-visual-preview) • [Quick Start](#-quick-start) • [Routes & Admin Access](#-routes--hidden-admin-access) • [Security](./SECURITY.md) • [Contributing](./CONTRIBUTING.md) • [Changelog](./CHANGELOG.md)

<br />

![KryptonVault Storefront Hero](./docs/screenshots/hero-storefront.png)

</div>

---

## Visual Preview

### SellAuth-Style Digital Catalog
Unified storefront command bar with live search, delivery-mode filters (`All`, `Instant Auto`, `Manual Desk`), sorting, category tabs with live counts, grid/list layout switch, inline edition switchers with live pricing, stock indicators, and instant **Buy Now** / **Add to Cart** actions.

![KryptonVault SellAuth-Style Digital Catalog](./docs/screenshots/sellauth-catalog.png)

### Encrypted Multi-Gateway Checkout & Hidden Admin Console

<table>
  <tr>
    <td width="50%">
      <strong>Encrypted Checkout (Crypto, Razorpay, Stripe, PayPal)</strong><br />
      <img src="./docs/screenshots/encrypted-checkout.png" alt="Encrypted Multi-Gateway Checkout Modal" />
    </td>
    <td width="50%">
      <strong>Hidden Multilingual Admin Console & Analytics</strong><br />
      <img src="./docs/screenshots/admin-dashboard.png" alt="Hidden Admin Console with Recharts Analytics" />
    </td>
  </tr>
</table>

### Discount Coupon Manager & Per-Product SEO Studio

<table>
  <tr>
    <td width="50%">
      <strong>Discount Coupon Management &amp; Revenue Tracking</strong><br />
      <img src="./docs/screenshots/admin-coupons.png" alt="Admin Discount Coupon Management with Code Generator and Revenue Tracking" />
    </td>
    <td width="50%">
      <strong>Per-Product SEO &amp; Open Graph Metadata Manager</strong><br />
      <img src="./docs/screenshots/admin-seo-manager.png" alt="Admin SEO Metadata Manager with Search and Social Card Previews" />
    </td>
  </tr>
</table>

### Customer Order Vault & Guest Tracking
Track orders without creating an account using `Order Code + Email`, or sign in to view complete purchase history, copy license keys, and manage browser push alerts.

![Customer Order Vault and Guest Tracking](./docs/screenshots/customer-vault.png)

---

## Key Features

### Storefront & Buyer Experience
- **SellAuth-Inspired Dark & Light Storefront**: Clean minimal hero, unified catalog command bar, live search, category count tabs, price/rating/bestseller sorting, Grid/List view toggle, and a spring-animated cart badge counter.
- **One-Time Purchases Only**: No recurring subscriptions or hidden billing—every license, software key, or digital kit is sold as a single transparent checkout.
- **Inline Edition Switching**: Switch product variants directly on catalog cards with instant price and savings recalculation.
- **Dual Delivery Engine (Auto + Manual)**:
  - **Instant Auto Delivery**: Automatically dispenses an unused serial/license key from the encrypted server stock pool upon payment confirmation.
  - **Manual Fulfillment Desk**: Routes bespoke items into an admin fulfillment queue for custom provisioning and delivery directly to the customer's email and vault.
- **Discount Coupons**: Percentage and fixed-amount promo codes with minimum order thresholds, usage caps, and expiration validation.
- **Customer Order Vault (`/account`)**: Guest lookup by `Order Code + Email` plus optional customer accounts with full order history, one-click copyable license keys, receipts, and browser push alerts.
- **Live Support Chat Widget**: Persistent real-time support threads synced directly to the admin inbox.
- **Dynamic SEO & Open Graph Sync**: Semantic OpenGraph, Twitter Cards, Schema.org JSON-LD, and automatic `<title>` / `<meta>` synchronization when browsing individual products.

### Encrypted Multi-Gateway Checkout
- **Admin-Controlled Gateways**: Enable, disable, reorder, set processing fees, and store encrypted credentials for:
  - **Anonymous Crypto** (`BTC`, `XMR`, `USDT`, `LTC`) with zero-KYC deposit addresses
  - **Razorpay** (UPI, Cards, NetBanking)
  - **Stripe** (Visa, Mastercard, Apple Pay, 3D-Secure)
  - **PayPal Express**, **Binance Pay**, and **Cash App**
- **AES-256-GCM Ledger Encryption**: Gateway API secrets and transaction references are encrypted at rest on the server and never exposed to client bundles.

### Hidden Multilingual Admin Console (`/admin`)
- **Completely Hidden from Public Frontend**: Zero admin links in storefront headers, footers, or navigation. Accessible via your custom secret route (default `/admin`) or keyboard shortcut (`Ctrl + Shift + A` / `Cmd + Shift + A`).
- **Multilingual UI (with RTL)**: Built-in switcher for **English (`en`)**, **Hindi (`hi`)**, **Spanish (`es`)**, and **Arabic (`ar` with RTL layout)**.
- **Real-Time Analytics**: Interactive Recharts revenue velocity area chart, gateway share breakdown, AOV, delivery velocity, and low-stock counters.
- **Inventory & License Key Pools**: Bulk-upload newline-separated license keys per product, track `available` vs `dispensed` keys, and manage manual orders.
- **Discount Coupon Management**: Auto-generate uppercase promo codes, apply quick percentage presets (`10%–50%`) or fixed discounts, enforce min-order, usage caps, and expiry dates, edit/pause/delete codes, and track attributed revenue & discounts granted per code.
- **Per-Product SEO Metadata Manager**: Edit Meta Titles, Meta Descriptions, and Open Graph tags (`og:title`, `og:description`, `og:image`) for every digital product with character-length gauges, live search & social card previews, and dynamic storefront `<head>` syncing.
- **Supplier Management & Low-Stock Alerts**: Track external digital suppliers with automated low-stock email alert logs and one-click restock requests.
- **Role-Based Access Control (RBAC)**: Four granular staff roles — `super_admin`, `manager`, `support`, and `inventory`.
- **Exportable Business Reports**: One-click **PDF** (`jsPDF` + `autoTable`) and **Excel (`.xlsx`)** order & financial report downloads.
- **Customer Management & Broadcasts**: Blacklist/whitelist customers, reply to live chat threads, view outbound email logs, and push store-wide notifications.

---

## Database & One-Time Auto-Locking Installer

- **Zero-Config Local Runtime**: Ships with Node.js 22 built-in `node:sqlite` (`.data/store.sqlite`) so the full storefront, checkout, key pools, and admin console run immediately with zero external database setup.
- **Guided First-Run Installer (`/setup`)**: Configure store identity, hidden admin URL path, Super Admin credentials, active payment gateways, and test live **MySQL 8.0 / MariaDB** connections (`mysql2`).
- **Automatic Setup File Self-Deletion & Permanent Lock**: The moment first-run setup finishes (or the Super Admin account is claimed), the server physically auto-deletes `setup-installer.mjs` from disk via `fs.unlinkSync()`, sets `is_installed = 1`, writes `.data/install.lock`, permanently disables `/api/setup/complete`, `/api/setup/test-db`, and `/api/admin/claim` (`410 Gone`), and automatically redirects `/setup` back to `/`—preventing unauthorized visitors from ever re-running setup or hijacking admin access.

---

## Quick Start

### Prerequisites
- **Node.js `22.5+`** (required for built-in `node:sqlite`)
- **npm `10+`**

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/kryptonvault-digital-store.git
cd kryptonvault-digital-store
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```
Set a strong 32+ character `APP_ENCRYPTION_KEY` in `.env` (optional external MySQL and SMTP settings can also be configured here or via `/setup`).

### 3. Run Development Server & Complete First-Run Setup
```bash
npm run dev
```
1. Open [http://localhost:3000/setup](http://localhost:3000/setup) to configure your store name, database profile, Super Admin account, and payment gateways.
2. Once completed, `setup-installer.mjs` is **automatically deleted** and `/setup` permanently locks (`410 Gone`).
3. Visit [http://localhost:3000](http://localhost:3000) for your storefront or press `Ctrl+Shift+A` (`Cmd+Shift+A`) to open your hidden Admin Console.

### 4. Test & Production Build
```bash
# Run unit tests (pricing, coupons, RBAC, sorting, AES-256-GCM & scrypt)
npm test

# Type-check with TypeScript
npm run lint

# Build production bundle & start server
npm run build
npm start
```

---

## Routes & Hidden Admin Access

| Route | Purpose | Visibility |
| :--- | :--- | :--- |
| `/` | Public Digital Storefront, Catalog, Reviews, FAQ & Checkout | Public |
| `/account` | Customer Order Vault (Guest Order Lookup & Account History) | Public |
| `/setup` | One-Time First-Run Store, Admin, Gateway & Database Installer | Auto-locked after setup |
| `/admin` *(customizable)* | Private Store Management Console (also opens via `Ctrl+Shift+A` / `Cmd+Shift+A`) | Hidden |

> **Demo Checkout Tip:** Try promo code `WELCOME15` on orders over `$20`, or look up seeded order `KV-8F2A10C4` with `arjun.mehta@example.com` inside `/account`.

---

## Environment Variables

| Variable | Required | Description |
| :--- | :---: | :--- |
| `APP_URL` | Recommended | Public base URL of the storefront (default `http://localhost:3000`) |
| `APP_ENCRYPTION_KEY` | Recommended | 32+ char secret key used for AES-256-GCM encryption of gateway secrets & ledger metadata |
| `ADMIN_BOOTSTRAP_PASSCODE` | Optional | Optional server-side override passcode for initial Super Admin onboarding |
| `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | Optional | External MySQL 8.0 / MariaDB credentials (can also be tested in `/setup`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Optional | Outbound SMTP credentials for transactional email delivery |

---

## Security Architecture

- **Symmetric Secret Encryption**: Payment gateway API keys and transaction metadata are encrypted server-side with **AES-256-GCM** (`src/utils/security.ts`).
- **Password Hashing**: Staff and customer credentials use salted **Node.js `crypto.scrypt`** with constant-time verification (`timingSafeEqual`).
- **Memory-Only Auth Tokens**: Admin and customer bearer tokens stay strictly in React memory (never written to `localStorage`).
- **Parameterized Queries**: Every SQLite query uses bound parameters to prevent SQL injection.
- **Strict RBAC Enforcement**: Every admin API endpoint validates both session token and role permission matrix (`src/utils/commerce.ts`).

---

## Project Structure

```text
├── .github/
│   ├── workflows/ci.yml           # GitHub Actions CI (lint, unit tests, build on Node 22)
│   ├── ISSUE_TEMPLATE/            # Bug report & feature request templates
│   └── PULL_REQUEST_TEMPLATE.md   # Pull request verification checklist
├── server.ts                      # Express API server, RBAC, encrypted checkout & Vite host
├── setup-installer.mjs            # Standalone one-time setup executor (auto-deleted after setup)
├── index.html                     # SEO metadata, OpenGraph, Twitter cards & JSON-LD
├── docs/screenshots/              # Live UI screenshots for documentation
├── SECURITY.md                    # Security architecture & vulnerability disclosure policy
├── CONTRIBUTING.md                # Contributor guide & quality gates
├── CHANGELOG.md                   # Versioned release notes
└── src/
    ├── App.tsx                    # SPA routing (/, /account, /setup, hidden /admin + hotkey)
    ├── types.ts                   # Shared TypeScript domain interfaces
    ├── components/
    │   ├── StorefrontView.tsx     # Minimal hero, SellAuth catalog, spring cart badge & PDP SEO sync
    │   ├── CheckoutModal.tsx      # Multi-gateway encrypted checkout & coupon engine
    │   ├── CustomerDashboard.tsx  # Customer Order Vault, guest tracker & push alerts
    │   ├── InstallerWizard.tsx    # 4-step Store, DB & Gateway setup wizard
    │   ├── AdminPanel.tsx         # Hidden multilingual admin console & Recharts analytics
    │   ├── AdminCouponManager.tsx # Promo code generator, percentage discounts & revenue tracking
    │   ├── AdminSeoManager.tsx    # Per-product Meta & Open Graph editor with live previews
    │   ├── AdminSubViews.tsx      # Products, key pools, orders, gateways, suppliers & RBAC
    │   └── LiveChatWidget.tsx     # Persistent buyer support chat widget
    ├── server/
    │   └── db.ts                  # SQLite schema, realistic seed data & MySQL tester
    └── utils/
        ├── commerce.ts            # Pure pricing, coupon, SEO, sorting & RBAC logic
        ├── commerce.test.ts       # Automated Node test suite (node:test)
        ├── security.ts            # AES-256-GCM encryption & scrypt hashing
        ├── adminI18n.ts           # EN / HI / ES / AR (RTL) translations
        └── exporters.ts           # PDF & Excel (.xlsx) report generators
```

---

## License

Released under the [MIT License](./LICENSE).
