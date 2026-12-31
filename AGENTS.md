# Org Workspace (`rohang-org-community`) — Agent & Developer Guide

## Stack & Architecture
- **Framework**: Next.js 16.5.3 App Router (`src/`), React 19, TypeScript, Zod v4, `@supabase/ssr`.
- **Visual System**: Warm paper editorial palette (`#faf8f3`, `Newsreader` + `DM Sans`) with exact WebP illustrations stored in `src/lib/artwork.ts` and hero showcase in `src/components/PublicShowcase.tsx`.
- **Security Boundaries**:
  - `anon` has **zero direct Supabase Data API access** to tables or RPCs. All public calls go through `/api/public/*` with Zod schemas, PII guard (`src/lib/security/pii-guard.ts`), CSRF same-origin verification (`src/lib/security/csrf.ts`), prototype-pollution checks (`src/lib/security/sanitize.ts`), and HMAC-hashed rate limiting (`src/lib/security/rate-limit.ts`).
  - Authenticated team & partner sessions use HTTP-only SSR cookies validated by `supabase.auth.getUser()` + `public.members` RBAC (`src/lib/auth/rbac.ts`).
  - Safeguarding & PSEA reports are isolated in `public.safeguarding_reports` (`coordinator` and `safeguarding_focal` only).
  - Partner views & `5W` CSV exports apply `k`-anonymity (`<5` masking) and CSV formula-injection neutralization.
- **Database Migrations**: `supabase/migrations/202612310001..0004` (apply in order).

## Essential Commands
```bash
npm install
npm run typecheck
npm run test:security
npm run build
npm run dev
```
