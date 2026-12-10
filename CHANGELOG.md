# Changelog

All notable changes to **KryptonVault** are documented in this file.

## [1.0.0] - 2026-12-10

### Added
- **SellAuth-Inspired Storefront**: Minimal editorial hero, unified catalog command bar (search, delivery mode filter, sorting, category counts, Grid/List layout toggle), inline edition switchers, spring-animated cart badge counter, verified buyer reviews, FAQ, dark/light theme, and live chat widget.
- **Dual Fulfillment Engine**: Instant automated license key dispensing from encrypted server stock pools plus a manual provisioning queue with staff dispatch and automated email logs.
- **Encrypted Multi-Gateway Checkout**: Admin-configurable gateways including Anonymous Crypto (`BTC`, `XMR`, `USDT`, `LTC`), Razorpay, Stripe, PayPal Express, Binance Pay, and Cash App with server-side AES-256-GCM encryption.
- **Hidden Multilingual Admin Console (`/admin` & `Ctrl+Shift+A`)**:
  - Real-time Recharts revenue and gateway analytics with PDF & Excel (`.xlsx`) exports
  - Product catalog & bulk license key pool management
  - **Discount Coupon Manager** with promo code generator, quick percentage presets, redemption caps, expiration dates, inline editing, and order revenue attribution
  - **SEO Metadata Manager** for per-product Meta Titles, Meta Descriptions, and Open Graph tags with live search/social previews and dynamic storefront `<head>` sync
  - Supplier management with low-stock alert emails, customer management, live support inbox, push broadcasts, and 4-role RBAC (`super_admin`, `manager`, `support`, `inventory`)
  - Built-in English, Hindi, Spanish, and Arabic (RTL) interface switcher
- **One-Time Self-Deleting Installer (`/setup`)**: Guided 4-step Store, Database (SQLite / MySQL 8 tester), Super Admin, and Gateway wizard powered by standalone `setup-installer.mjs`, which physically auto-deletes from disk and writes `.data/install.lock` upon completion.
- **Customer Order Vault (`/account`)**: Guest lookup (`Order Code + Email`) and optional customer accounts with copyable license keys and order receipts.
