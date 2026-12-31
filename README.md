# Org Workspace preview bundle

This bundle contains the newest supplied motion prototype as `index.html`, the starter Supabase schema and a forward-only migration for case-code privacy, public input validation, and abuse limits. The Tasks drawer now expands on a real click, its checkboxes update progress, and the extra simulated cursor is removed. The document card reserves space so the overlapping drawer does not cover its values. Section spacing and the accountability panel hierarchy are tightened.

## Design pass

The visual pass keeps the existing routes, page composition, copy, controls, and data behaviors. It carries the same warm paper and editorial type system through the public scenes, sign-in chooser, and team workspace; adds more deliberate card hierarchy, table and form states, responsive navigation, and reduced-motion behavior; and suppresses the simulated pointer decoration.

## Open the preview

Open `index.html` in a current desktop browser. The page is a prototype and already contains the project's Supabase URL and publishable key. A publishable/anon key is intended for browser use; never put a Supabase `service_role` key in this file.

## Supabase setup

For a new Supabase project, run `001_schema.sql`, `002_need_plan.sql`, and `003_case_code_privacy.sql` in that order. For a project that already has the first two migrations, run only `003_case_code_privacy.sql`.

The existing prototype calls `ask_help`, `check_need`, and `send_feedback` RPCs and reads/writes workspace tables. The migrations enable row level security and reserve workspace table access for authenticated team members, while leaving the intake/status/feedback RPCs public by design.

Before using real community data, verify the platform-provided `x-forwarded-for` header reaches PostgREST and review every table/RPC policy in the target project. The rate limits are per IPv4 /24 or IPv6 /56 prefix and can affect people sharing a network. Do not enter names or sensitive case details: the prototype is not an encrypted case-management system. This bundle does not include production credentials or apply any remote migration.

## GitHub status

The supplied ZIP had no Git remote configured and only contained one HTML file plus a README and two migrations. This bundle is ready to review, but it is not connected or pushed to a GitHub repository. No repository can be safely inferred from the ZIP.

## Reference recordings

The supplied recordings were reviewed for motion cadence and panel transitions. Their clinical examples and product wording are not reused as Org Workspace content.





