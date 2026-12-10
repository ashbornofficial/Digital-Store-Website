# Contributing to KryptonVault

Thank you for your interest in improving **KryptonVault**!

## Local Development Setup

1. Ensure you have **Node.js `22.5+`** installed (`node -v`).
2. Fork and clone the repository:
   ```bash
   git clone https://github.com/<your-username>/kryptonvault-digital-store.git
   cd kryptonvault-digital-store
   npm install
   cp .env.example .env
   ```
3. Start the full-stack development server (Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

## Quality Checks Before Opening a PR

All pull requests must pass the full verification suite:

```bash
npm run lint   # TypeScript strict check (tsc --noEmit)
npm test       # Unit tests (commerce math, coupons, SEO, RBAC, encryption, setup lock)
npm run build  # Production Vite build
```

## Coding Guidelines

- Keep pure business logic (pricing, coupon validation, SEO resolution, sorting, RBAC) inside `src/utils/` with unit tests in `src/utils/commerce.test.ts`.
- Never commit `.env`, `.data/`, SQLite files, or API keys.
- Use parameterized SQL queries for all database operations in `server.ts` and `src/server/db.ts`.
- Preserve strict storefront privacy: never expose Admin Panel routes or links in public storefront navigation.
