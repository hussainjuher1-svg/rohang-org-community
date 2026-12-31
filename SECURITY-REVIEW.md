# Security Review & Penetration Test Summary

## Critical Prototype Loopholes Fixed

1. **Monolithic Client App & Hardcoded Credentials Removed**: Replaced single-file `index.html` (which embedded a starter Supabase URL/key and allowed unauthenticated client state tampering) with a modular Next.js App Router application (`src/`).
2. **Zero Direct Anon Data API Access**: Revoked `anon` and `PUBLIC` execution on `public.ask_help`, `public.check_need`, `public.send_feedback`, and `SELECT` on `public.notices`. All public actions go through `/api/public/*` with Zod validation, PII rejection, honeypot filtering, and HMAC-hashed rate limiting.
3. **Safeguarding & PSEA Isolation**: Split safeguarding reports out of `public.feedback` into `public.safeguarding_reports` with `FORCE ROW LEVEL SECURITY`, allowing `SELECT` and `UPDATE` strictly for `coordinator` and `safeguarding_focal`.
4. **RBAC & Immutable Audit Trail**: Replaced the single flat `'team'` role with `coordinator`, `safeguarding_focal`, `meal_lead`, `finance_ops`, `team`, and `partner`, backed by `FORCE ROW LEVEL SECURITY`, `WITH CHECK` clauses, self-demotion protection, and append-only `public.audit_logs`.
5. **XSS, CSRF, Prototype Pollution & CSV Formula Injection**: Eliminated `innerHTML` templates and `document.execCommand('copy')`, added `verifySameOrigin` CSRF protection, deep `__proto__`/`constructor` key rejection, `escapeCsvCell` formula neutralization across all CSV exports, and strict HTTP security headers (`CSP`, `HSTS`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`).

## Automated Verification Coverage (`tests/security/`)

- `tests/security/security-controls.test.ts`: PII detection, CSV formula injection, prototype pollution, payload limits, `k`-anonymity (`<5` masking), CSRF origin validation.
- `tests/security/api-pentest.test.ts`: `401` unauthenticated denials, `403` vertical/horizontal privilege escalation (`team` -> safeguarding/audit/members, `partner` -> workspace/exports), `400` coordinator self-lockout, `422` SQLi/PII/consent validation, `429` rate-limit enforcement, uniform `404` non-enumerable lookups, security headers validation.
- `tests/security/sql-migrations.test.ts`: Static audit of `202612310004_enterprise_rbac_audit_rls.sql` verifying `FORCE ROW LEVEL SECURITY`, empty `search_path` on all `SECURITY DEFINER` functions, no `auth.role()` or `user_metadata` usage, and `anon` revocations.

## Forward Remediation Update — 2026-12-31

- CSRF validation now handles Next's wildcard bind address without trusting `X-Forwarded-Host`, requires origin evidence or same-origin Fetch Metadata, and rejects cross-site/missing-origin state changes.
- Rate limiting uses trusted-proxy IP handling, coarse network hashing, and durable Postgres consumption. It fails closed when the service-role limiter is unavailable instead of relying on an in-memory counter.
- JSON body limits are enforced while streaming, obfuscated PII and unsafe schemes are detected, and prototype-pollution scans no longer have a depth bypass.
- Partner summaries and exports apply small-cell and complementary suppression, including zero-cell complements when needed.
- Migration `202612310005_transactional_rbac_remediation.sql` contains the forward-only RBAC/RLS, atomic stock-movement, legacy-feedback cleanup, and audit-grant remediation. Migrations `0001`–`0004` are unchanged.
- Audit RPC failures return an explicit failure result and generic server-side error instead of being silently ignored. Workspace and authentication query failures have controlled error responses.

### Verification

- `npm run typecheck` passed.
- `npm run test:security` passed **53/53 tests across 6 files**.
- `npm run build` passed.
- Real HTTP checks passed for health, same-origin CSRF, Fetch Metadata fallback, hostile-origin rejection, forwarded-host spoofing rejection, and chunked oversized-body `413` handling.
- Secure Chromium desktop/mobile checks passed with no page errors or horizontal overflow.
- Supabase is not configured in this workspace. Migrations, RLS, authentication, and live database behavior remain unverified until configuration and database tooling are available.
