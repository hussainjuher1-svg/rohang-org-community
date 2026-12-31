# Review notes

## What is present

- The 385 KB motion-reference HTML is a substantial single-file prototype with local bundled Supabase JS, a public publishable key, team sign-in, database reads/writes, and RPC calls for anonymous intake, status lookup, and feedback.
- The supplied repository ZIP is only about 0.9 MB and contains `index.html`, `README.md`, and two migrations plus Git metadata. Its `.git/config` has no remote URL. It is not the larger full application implied by the original request.
- Migration 002 enables RLS and grants table operations to authenticated team members; notices have public read access. Anonymous intake and feedback use `SECURITY DEFINER` functions.

## Changes in this bundle

- Replaced the starter `index.html` with the supplied V2 motion prototype.
- Added migration 003, which makes new case references 32 hexadecimal characters (from a UUID), preserves existing references, and removes the sequential internal row ID from public status lookup results.
- Added setup and deployment notes that distinguish a publishable key from a privileged service-role secret. Migration 003 preserves schema usage for the existing authenticated team RLS helper.

## Still required before real use

- Migration 003 adds database-side hourly limits for public intake (5), status lookups (30), and feedback (3) per coarse network prefix, plus input validation. The limit depends on PostgREST receiving a trustworthy platform-provided `x-forwarded-for`; verify this on the target Supabase project before relying on it. Shared networks can hit the same limit.
- Existing case references retain their older, shorter format. Migration 003 changes only future references; it does not invalidate or rewrite submitted references.
- The public case-status RPC returns only stage and category after migration 003. Its reference must not be treated as proof of identity or permission to update a case. Rate-limit rows store IPv4 /24 or IPv6 /56 prefixes and are pruned after 24 hours.
- Verify RLS and RPC privileges on the actual Supabase project and add real-service tests before storing real community information. No remote Supabase project was changed in this pass.
- The ZIP did not identify a GitHub remote, so no push or pull request was made.

## Verification limits

This package was checked for expected files, migration order, and source inclusion. A live browser rendering, real Supabase migration, and GitHub push were not performed. The original HTML embeds the project's public Supabase URL and publishable key as client configuration; no service-role secret was found in the visible setup path.


## Visual reference review

The reference screenshots show the privacy card, task drawer, seasonal readiness panel, and referral progression. The accountability panel could inherit dark text on a dark surface in dark theme. Its card now uses the active theme text token for readable contrast. The screenshots were used to inspect style and motion, not to copy unrelated clinical content from the recordings.



## Design changes

- Removed the separately drawn pointer. The browser's one real pointer now operates the drawer; it opens and closes on click.
- Rebuilt task rows as accessible checkboxes with live progress.
- Reserved room for the overlap so the document's right-aligned values remain readable.
- Reduced heading/section spacing and matched the accountability text to the active theme color.
