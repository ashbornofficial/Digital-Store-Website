# Security Policy

## Supported Versions

| Version | Supported |
| :--- | :---: |
| `1.x` | Yes |

## Built-In Security Architecture

KryptonVault is designed with defense-in-depth for self-hosted digital commerce:

- **One-Time Setup Self-Deletion**: Completing first-run installation (`/setup`) or claiming the Super Admin account (`/api/admin/claim`) physically deletes `setup-installer.mjs` from disk (`fs.unlinkSync`), sets `is_installed = 1`, writes `.data/install.lock`, and permanently locks setup routes (`410 Gone`).
- **AES-256-GCM Secret Encryption**: Payment gateway API secrets and encrypted transaction references are stored encrypted server-side using `APP_ENCRYPTION_KEY` (`src/utils/security.ts`).
- **Scrypt Password Hashing**: Staff and customer passwords are hashed with random per-user salts using Node.js `crypto.scryptSync` and verified via constant-time `crypto.timingSafeEqual`.
- **Memory-Only Session Tokens**: Admin and customer bearer tokens are held exclusively in React memory (never persisted to `localStorage`).
- **Role-Based Access Control (RBAC)**: Every admin endpoint validates both bearer session and granular role permissions (`super_admin`, `manager`, `support`, `inventory`).
- **Parameterized Queries & Input Sanitization**: All SQLite queries use bound parameters; external supplier links and Open Graph image URLs reject unsafe schemes (`javascript:`, `data:`) and path traversal (`..`).

## Production Deployment Checklist

1. Set a unique, high-entropy 32+ character `APP_ENCRYPTION_KEY` in `.env`.
2. Serve behind HTTPS (TLS 1.3 via Nginx, Caddy, or Cloudflare).
3. Complete `/setup` immediately after first boot and verify `setup-installer.mjs` is removed and `.data/install.lock` is present.
4. Keep `.env` and `.data/` excluded from version control and public web roots.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities. Instead, use GitHub **Private Vulnerability Reporting** (Security tab -> *Report a vulnerability*) or contact the repository maintainer directly with reproduction details. We aim to acknowledge reports within 48 hours.
