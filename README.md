# Org Workspace — Enterprise Community Support & Accountability Platform

Hardened Next.js (App Router, TypeScript) + Supabase + Vercel architecture for community-led intake, coded referral tracking, safeguarding isolation, and partner-safe reporting.

## Architecture & Security Controls

- **Server-Only Public Intake Boundary (`/api/public/*`)**: `anon` has zero direct Supabase Data API table or RPC access. Public requests (`/api/public/ask`, `/api/public/check`, `/api/public/feedback`, `/api/public/notices`) pass through Next.js Route Handlers with:
  - Strict Zod schema validation, JSON content-type enforcement, body-size limits, and deep prototype-pollution detection (`__proto__`, `constructor`, `prototype`).
  - **PII Guard (`src/lib/security/pii-guard.ts`)**: rejects accidental phone numbers, email addresses, national ID / FCN numbers, and unsafe URI schemes before storage.
  - **Privacy-Preserving Rate Limiting (`src/lib/security/rate-limit.ts` & `private.consume_server_rate_limit`)**: keyed HMAC-SHA256 hashes of masked network prefixes (IPv4 `/24`, IPv6 `/56`) — raw client IPs are never stored.
- **Role-Based Access Control & Safeguarding Isolation**:
  - HTTP-only, `SameSite=Lax` SSR cookie sessions via `@supabase/ssr` verified with `supabase.auth.getUser()` on every protected request.
  - Six roles enforced at both API RBAC (`src/lib/auth/rbac.ts`) and Postgres `FORCE ROW LEVEL SECURITY` (`supabase/migrations/202612310004_enterprise_rbac_audit_rls.sql`): `coordinator`, `safeguarding_focal`, `meal_lead`, `finance_ops`, `team`, and `partner`.
  - **Safeguarding & PSEA reports** are isolated in `public.safeguarding_reports` — only `coordinator` and `safeguarding_focal` can read or triage them; general staff and partners receive `403`.
- **Immutable Audit Trail (`public.audit_logs`)**: append-only log written via `private.write_audit_log`, readable only by `coordinator`.
- **Partner `k`-Anonymity (`src/lib/security/k-anonymity.ts`)**: suppresses counts `1..4` as `<5` in both the Partner Portal and `5W` CSV exports, and neutralizes CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **HTTP Security Headers (`src/proxy.ts` & `next.config.ts`)**: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and `Cache-Control: no-store` on all API routes.

## Community research and outreach

- The authenticated **Community guide** combines broad, source-backed needs themes with an international/diaspora research lens. Sources and dates are linked in the guide; historical material is labelled and must be revalidated locally.
- New Needs desk and Community pulse entries use controlled broad coded choices rather than free-text names or case narratives. Existing records remain readable, and safeguarding concerns stay in their restricted workflow.
- Consultation counts of 1–4 are rejected by the workspace API; use `0` for an undisclosed count or at least 5 participants. Pulse displays also mask small counts.
- The prospective partner directory contains official organizational starting points only. It does not assert affiliation or partnership.
- Outreach requests are drafted locally with copy/download controls. They are not sent automatically and do not include workspace case data. No organization is contacted by the app.

## Local Setup

1. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (server-only)
   - `RATE_LIMIT_SALT` (random 32-byte hex secret)
   - Optional on a non-Vercel trusted reverse proxy: `RATE_LIMIT_TRUST_PROXY=1` (or `CF_PAGES=1` behind Cloudflare). Forwarding headers are otherwise ignored rather than trusted from clients.
2. Apply migrations in `supabase/migrations/` in order (`202612310001` through `202612310005`). Migration `202612310005` is a forward-only remediation for direct write bypasses, atomic stock movements, and append-only audit grants.
3. Run checks:
   ```bash
   npm run typecheck
   npm run test:security
   npm run build
   ```
