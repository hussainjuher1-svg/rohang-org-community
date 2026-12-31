-- Enterprise security hardening: RBAC, Safeguarding Isolation, Immutable Audit Logs,
-- Full Workspace Persistence, Keyed Rate Limiting, and Zero Direct Anon Data API Access.

BEGIN;

-- 1. Harden schema privileges
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 2. Upgrade public.members with granular RBAC & active status
ALTER TABLE public.members
  DROP CONSTRAINT IF EXISTS members_role_check;

ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS position_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.members
  ADD CONSTRAINT members_role_check
  CHECK (role IN ('coordinator', 'safeguarding_focal', 'meal_lead', 'finance_ops', 'team', 'partner'));

CREATE INDEX IF NOT EXISTS idx_members_active_role
  ON public.members (user_id, active, role);

-- 3. Security-definer RBAC helper functions (never rely on user_metadata)
CREATE OR REPLACE FUNCTION private.current_member_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT m.role
  FROM public.members AS m
  WHERE m.user_id = (SELECT auth.uid())
    AND m.active IS TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_coordinator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members AS m
    WHERE m.user_id = (SELECT auth.uid())
      AND m.active IS TRUE
      AND m.role = 'coordinator'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members AS m
    WHERE m.user_id = (SELECT auth.uid())
      AND m.active IS TRUE
      AND m.role IN ('coordinator', 'safeguarding_focal', 'meal_lead', 'finance_ops', 'team')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_safeguarding_authorized()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members AS m
    WHERE m.user_id = (SELECT auth.uid())
      AND m.active IS TRUE
      AND m.role IN ('coordinator', 'safeguarding_focal')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_finance_authorized()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members AS m
    WHERE m.user_id = (SELECT auth.uid())
      AND m.active IS TRUE
      AND m.role IN ('coordinator', 'finance_ops')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_partner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.members AS m
    WHERE m.user_id = (SELECT auth.uid())
      AND m.active IS TRUE
      AND m.role = 'partner'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_team()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.is_staff();
$$;

REVOKE ALL ON FUNCTION private.current_member_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_coordinator() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_safeguarding_authorized() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_finance_authorized() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_partner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_team() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.current_member_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_coordinator() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_safeguarding_authorized() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_finance_authorized() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_partner() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_team() TO authenticated, service_role;

-- Harden members RLS
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.members FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.members TO authenticated;

DROP POLICY IF EXISTS own ON public.members;
DROP POLICY IF EXISTS members_self_select ON public.members;
DROP POLICY IF EXISTS members_coordinator_select ON public.members;
DROP POLICY IF EXISTS members_coordinator_insert ON public.members;
DROP POLICY IF EXISTS members_coordinator_update ON public.members;
DROP POLICY IF EXISTS members_coordinator_delete ON public.members;

CREATE POLICY members_self_select ON public.members
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY members_coordinator_select ON public.members
  FOR SELECT TO authenticated
  USING ((SELECT private.is_coordinator()));

CREATE POLICY members_coordinator_insert ON public.members
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_coordinator()));

CREATE POLICY members_coordinator_update ON public.members
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_coordinator()))
  WITH CHECK ((SELECT private.is_coordinator()));

CREATE POLICY members_coordinator_delete ON public.members
  FOR DELETE TO authenticated
  USING ((SELECT private.is_coordinator()) AND user_id <> (SELECT auth.uid()));

-- 4. Upgrade public.needs (5-stage referral lifecycle, priority, history, audit metadata)
ALTER TABLE public.needs
  DROP CONSTRAINT IF EXISTS needs_stage_check;

ALTER TABLE public.needs
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'Medium'
    CHECK (priority IN ('High', 'Medium', 'Low')),
  ADD COLUMN IF NOT EXISTS history jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.needs
  ADD CONSTRAINT needs_stage_check CHECK (stage BETWEEN 0 AND 4);

CREATE INDEX IF NOT EXISTS idx_needs_stage_created ON public.needs (stage, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_needs_code_upper ON public.needs (upper(code));

-- Clean control characters & trim whitespace helper
CREATE OR REPLACE FUNCTION private.clean_text(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT btrim(
    regexp_replace(coalesce(p_text, ''), E'[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]', '', 'g'),
    E' \t\n\r\f\v'
  );
$$;
REVOKE ALL ON FUNCTION private.clean_text(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.clean_text(text) TO service_role;

-- Table-level size, allowlist & JSONB bounds (NOT VALID preserves pre-existing rows)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'needs_kind_allowlist') THEN
    ALTER TABLE public.needs ADD CONSTRAINT needs_kind_allowlist
      CHECK (kind IN ('Health', 'Protection', 'Shelter and fire', 'Food', 'Education', 'Documents')) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'needs_sent_to_len') THEN
    ALTER TABLE public.needs ADD CONSTRAINT needs_sent_to_len
      CHECK (length(sent_to) <= 120) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'needs_steps_valid') THEN
    ALTER TABLE public.needs ADD CONSTRAINT needs_steps_valid
      CHECK (
        jsonb_typeof(steps) = 'array'
        AND jsonb_array_length(steps) <= 32
        AND octet_length(steps::text) <= 4096
      ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notices_body_len') THEN
    ALTER TABLE public.notices ADD CONSTRAINT notices_body_len
      CHECK (length(btrim(body, E' \t\n\r\f\v')) BETWEEN 1 AND 500) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activities_text_bounds') THEN
    ALTER TABLE public.activities ADD CONSTRAINT activities_text_bounds
      CHECK (
        length(btrim(sector, E' \t\n\r\f\v')) BETWEEN 1 AND 80
        AND length(btrim(what, E' \t\n\r\f\v')) BETWEEN 1 AND 200
        AND coalesce(length(area), 0) <= 60
      ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activities_counts_bounds') THEN
    ALTER TABLE public.activities ADD CONSTRAINT activities_counts_bounds
      CHECK (
        coalesce(girls, 0) BETWEEN 0 AND 1000000
        AND coalesce(boys, 0) BETWEEN 0 AND 1000000
        AND coalesce(women, 0) BETWEEN 0 AND 1000000
        AND coalesce(men, 0) BETWEEN 0 AND 1000000
        AND coalesce(disability, 0) BETWEEN 0 AND 1000000
      ) NOT VALID;
  END IF;
END $$;

ALTER TABLE public.needs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.needs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.needs FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.needs TO authenticated;

DROP POLICY IF EXISTS team ON public.needs;
CREATE POLICY needs_staff_select ON public.needs
  FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY needs_staff_insert ON public.needs
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY needs_staff_update ON public.needs
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY needs_coordinator_delete ON public.needs
  FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

-- 5. Safeguarding isolation: separate restricted table for PSEA / Safeguarding reports
CREATE TABLE IF NOT EXISTS public.safeguarding_reports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference_code text NOT NULL UNIQUE DEFAULT upper(replace(gen_random_uuid()::text, '-', '')),
  category text NOT NULL DEFAULT 'Safeguarding concern'
    CHECK (category IN ('Safeguarding concern', 'PSEA', 'Child safeguarding')),
  summary text NOT NULL CHECK (length(btrim(summary)) BETWEEN 1 AND 1000),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'triaged', 'referred', 'closed')),
  focal_notes text NOT NULL DEFAULT '' CHECK (length(focal_notes) <= 2000),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_safeguarding_status_created
  ON public.safeguarding_reports (status, created_at DESC);

ALTER TABLE public.safeguarding_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safeguarding_reports FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.safeguarding_reports FROM PUBLIC, anon;
-- Regular staff can submit internally if needed, but ONLY coordinator & safeguarding_focal can READ or UPDATE!
GRANT SELECT, INSERT, UPDATE ON TABLE public.safeguarding_reports TO authenticated;

CREATE POLICY safeguarding_focal_select ON public.safeguarding_reports
  FOR SELECT TO authenticated
  USING ((SELECT private.is_safeguarding_authorized()));

CREATE POLICY safeguarding_staff_insert ON public.safeguarding_reports
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_staff()));

CREATE POLICY safeguarding_focal_update ON public.safeguarding_reports
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_safeguarding_authorized()))
  WITH CHECK ((SELECT private.is_safeguarding_authorized()));

-- Migrate any legacy safeguarding rows out of general feedback
INSERT INTO public.safeguarding_reports (category, summary, created_at)
SELECT 'Safeguarding concern', body, created_at
FROM public.feedback
WHERE kind ILIKE '%safeguarding%'
ON CONFLICT DO NOTHING;

DELETE FROM public.feedback WHERE kind ILIKE '%safeguarding%';

-- 6. Harden general feedback (no safeguarding details allowed here)
ALTER TABLE public.feedback
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'answered')),
  ADD COLUMN IF NOT EXISTS answered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS answered_at timestamptz;

ALTER TABLE public.feedback
  DROP CONSTRAINT IF EXISTS feedback_kind_check;
ALTER TABLE public.feedback
  ADD CONSTRAINT feedback_kind_check
  CHECK (kind IN ('Complaint', 'Suggestion', 'Question'));

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.feedback FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.feedback TO authenticated;

DROP POLICY IF EXISTS team ON public.feedback;
CREATE POLICY feedback_staff_select ON public.feedback
  FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY feedback_staff_insert ON public.feedback
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY feedback_staff_update ON public.feedback
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY feedback_coordinator_delete ON public.feedback
  FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

-- 7. Harden notices: revoke anon direct Data API read (served through Next.js API boundary)
ALTER TABLE public.notices
  ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.notices FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notices TO authenticated;

DROP POLICY IF EXISTS public_read ON public.notices;
DROP POLICY IF EXISTS team ON public.notices;
CREATE POLICY notices_auth_select ON public.notices
  FOR SELECT TO authenticated
  USING ((SELECT private.is_staff()) OR ((SELECT private.is_partner()) AND published IS TRUE));
CREATE POLICY notices_staff_insert ON public.notices
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY notices_staff_update ON public.notices
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY notices_coordinator_delete ON public.notices
  FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

-- 8. Harden activities
ALTER TABLE public.activities
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_activities_day_sector ON public.activities (day DESC, sector);

ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.activities FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.activities TO authenticated;

DROP POLICY IF EXISTS team ON public.activities;
CREATE POLICY activities_staff_select ON public.activities
  FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY activities_staff_insert ON public.activities
  FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY activities_staff_update ON public.activities
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_staff()))
  WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY activities_coordinator_delete ON public.activities
  FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

-- 9. Enterprise domain tables (replacing browser-only localStorage islands)
CREATE TABLE IF NOT EXISTS public.programmes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 140),
  sector text NOT NULL CHECK (length(btrim(sector)) BETWEEN 1 AND 80),
  lead_role text NOT NULL DEFAULT 'Unassigned role' CHECK (length(lead_role) <= 80),
  stage text NOT NULL DEFAULT 'Planning' CHECK (stage IN ('Design', 'Planning', 'Active', 'On hold', 'Completed')),
  objective text NOT NULL CHECK (length(btrim(objective)) BETWEEN 1 AND 500),
  output_label text NOT NULL CHECK (length(btrim(output_label)) BETWEEN 1 AND 200),
  target integer NOT NULL DEFAULT 0 CHECK (target >= 0),
  current_value integer NOT NULL DEFAULT 0 CHECK (current_value >= 0),
  period text NOT NULL DEFAULT '' CHECK (length(period) <= 80),
  risk text NOT NULL DEFAULT '' CHECK (length(risk) <= 500),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.consultations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_date date NOT NULL DEFAULT current_date,
  topic text NOT NULL CHECK (length(btrim(topic)) BETWEEN 1 AND 140),
  method text NOT NULL CHECK (length(btrim(method)) BETWEEN 1 AND 100),
  participant_group text NOT NULL CHECK (length(btrim(participant_group)) BETWEEN 1 AND 100),
  participant_count integer NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  signal text NOT NULL CHECK (length(btrim(signal)) BETWEEN 1 AND 500),
  decision text NOT NULL CHECK (length(btrim(decision)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'Planned' CHECK (status IN ('Planned', 'In review', 'Action underway', 'Completed')),
  published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.policies (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 160),
  owner_role text NOT NULL CHECK (length(btrim(owner_role)) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'In review', 'Needs approval', 'Approved', 'Under revision')),
  next_review date NOT NULL DEFAULT (current_date + 30),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.decisions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  decision_date date NOT NULL DEFAULT current_date,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 180),
  owner_role text NOT NULL CHECK (length(btrim(owner_role)) BETWEEN 1 AND 80),
  status text NOT NULL DEFAULT 'Implementation' CHECK (status IN ('Implementation', 'In review', 'Completed')),
  review_date date NOT NULL DEFAULT (current_date + 30),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.budgets (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  programme text NOT NULL CHECK (length(btrim(programme)) BETWEEN 1 AND 140),
  currency text NOT NULL DEFAULT 'BDT' CHECK (currency IN ('BDT', 'USD')),
  approved numeric(12,2) NOT NULL DEFAULT 0 CHECK (approved >= 0),
  committed numeric(12,2) NOT NULL DEFAULT 0 CHECK (committed >= 0),
  spent numeric(12,2) NOT NULL DEFAULT 0 CHECK (spent >= 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stock_items (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item text NOT NULL CHECK (length(btrim(item)) BETWEEN 1 AND 120),
  unit text NOT NULL DEFAULT 'Unit' CHECK (length(btrim(unit)) BETWEEN 1 AND 40),
  available integer NOT NULL DEFAULT 0 CHECK (available >= 0),
  minimum integer NOT NULL DEFAULT 0 CHECK (minimum >= 0),
  location text NOT NULL DEFAULT '' CHECK (length(location) <= 120),
  category text NOT NULL DEFAULT 'General' CHECK (length(category) <= 80),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stock_item_id bigint NOT NULL REFERENCES public.stock_items(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('Receive', 'Issue', 'Adjustment')),
  quantity integer NOT NULL CHECK (quantity > 0),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 240),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.org_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  org_code text NOT NULL DEFAULT 'ORG-ROHANG',
  org_name text NOT NULL DEFAULT 'Community-led organisation',
  share_profile boolean NOT NULL DEFAULT true,
  share_activity boolean NOT NULL DEFAULT true,
  share_needs boolean NOT NULL DEFAULT true,
  share_safe boolean NOT NULL DEFAULT false,
  readiness jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.org_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.partner_inquiries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  partner_name text NOT NULL DEFAULT 'Partner agency' CHECK (length(btrim(partner_name)) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (length(btrim(message)) BETWEEN 1 AND 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered')),
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable + FORCE RLS on all new domain tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'programmes', 'consultations', 'policies', 'decisions',
    'budgets', 'stock_items', 'stock_movements', 'org_settings', 'partner_inquiries'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', tbl);
  END LOOP;
END $$;

-- Standard staff tables: programmes, consultations, decisions, stock
CREATE POLICY programmes_staff_select ON public.programmes FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY programmes_staff_insert ON public.programmes FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY programmes_staff_update ON public.programmes FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY programmes_coord_delete ON public.programmes FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY consultations_staff_select ON public.consultations FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY consultations_staff_insert ON public.consultations FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY consultations_staff_update ON public.consultations FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY consultations_coord_delete ON public.consultations FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY decisions_staff_select ON public.decisions FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY decisions_staff_insert ON public.decisions FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY decisions_staff_update ON public.decisions FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY decisions_coord_delete ON public.decisions FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY stock_items_staff_select ON public.stock_items FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY stock_items_finance_write ON public.stock_items FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_finance_authorized()));
CREATE POLICY stock_items_finance_update ON public.stock_items FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));
CREATE POLICY stock_items_coord_delete ON public.stock_items FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY stock_moves_staff_select ON public.stock_movements FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY stock_moves_staff_insert ON public.stock_movements FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_staff()));

-- Governance / Finance restricted tables
CREATE POLICY policies_staff_select ON public.policies FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY policies_coord_insert ON public.policies FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_coordinator()));
CREATE POLICY policies_coord_update ON public.policies FOR UPDATE TO authenticated USING ((SELECT private.is_coordinator())) WITH CHECK ((SELECT private.is_coordinator()));
CREATE POLICY policies_coord_delete ON public.policies FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY budgets_staff_select ON public.budgets FOR SELECT TO authenticated USING ((SELECT private.is_staff()));
CREATE POLICY budgets_fin_insert ON public.budgets FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_finance_authorized()));
CREATE POLICY budgets_fin_update ON public.budgets FOR UPDATE TO authenticated USING ((SELECT private.is_finance_authorized())) WITH CHECK ((SELECT private.is_finance_authorized()));
CREATE POLICY budgets_coord_delete ON public.budgets FOR DELETE TO authenticated USING ((SELECT private.is_coordinator()));

CREATE POLICY org_settings_auth_select ON public.org_settings FOR SELECT TO authenticated USING ((SELECT private.is_staff()) OR (SELECT private.is_partner()));
CREATE POLICY org_settings_coord_update ON public.org_settings FOR UPDATE TO authenticated USING ((SELECT private.is_coordinator())) WITH CHECK ((SELECT private.is_coordinator()));

CREATE POLICY partner_inq_select ON public.partner_inquiries FOR SELECT TO authenticated USING ((SELECT private.is_staff()) OR submitted_by = (SELECT auth.uid()));
CREATE POLICY partner_inq_insert ON public.partner_inquiries FOR INSERT TO authenticated WITH CHECK ((SELECT private.is_partner()) OR (SELECT private.is_staff()));
CREATE POLICY partner_inq_update ON public.partner_inquiries FOR UPDATE TO authenticated USING ((SELECT private.is_staff())) WITH CHECK ((SELECT private.is_staff()));

-- 10. Immutable Audit Log table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  actor_role text NOT NULL DEFAULT 'anonymous',
  action text NOT NULL CHECK (length(btrim(action)) BETWEEN 1 AND 100),
  resource_type text NOT NULL CHECK (length(btrim(resource_type)) BETWEEN 1 AND 80),
  resource_id text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs (actor_id, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.audit_logs TO authenticated;
GRANT SELECT, INSERT ON TABLE public.audit_logs TO service_role;

CREATE POLICY audit_logs_coordinator_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT private.is_coordinator()));

CREATE OR REPLACE FUNCTION private.write_audit_log(
  p_actor_id uuid,
  p_actor_role text,
  p_action text,
  p_resource_type text,
  p_resource_id text DEFAULT '',
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_ip_hash text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, metadata, ip_hash)
  VALUES (
    p_actor_id,
    coalesce(nullif(btrim(p_actor_role), ''), 'anonymous'),
    btrim(p_action),
    btrim(p_resource_type),
    coalesce(p_resource_id, ''),
    coalesce(p_metadata, '{}'::jsonb),
    coalesce(p_ip_hash, '')
  );
END;
$$;

REVOKE ALL ON FUNCTION private.write_audit_log(uuid, text, text, text, text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.write_audit_log(uuid, text, text, text, text, jsonb, text) TO service_role;

-- 11. Keyed HMAC rate limiting (privacy-preserving, called from server route handlers only)
CREATE TABLE IF NOT EXISTS private.server_rate_limits (
  client_hash text NOT NULL,
  action text NOT NULL CHECK (action IN ('ask_help', 'check_need', 'send_feedback', 'auth_login', 'partner_inquiry')),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (client_hash, action, window_start)
);

ALTER TABLE private.server_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.server_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.server_rate_limits TO service_role;

CREATE INDEX IF NOT EXISTS idx_server_rate_limits_window
  ON private.server_rate_limits (window_start);

CREATE OR REPLACE FUNCTION private.consume_server_rate_limit(
  p_client_hash text,
  p_action text,
  p_limit integer,
  p_window_seconds integer DEFAULT 3600
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bucket bigint;
  v_window timestamptz;
  v_count integer;
BEGIN
  IF length(btrim(coalesce(p_client_hash, ''))) < 16
     OR p_action NOT IN ('ask_help', 'check_need', 'send_feedback', 'auth_login', 'partner_inquiry')
     OR p_limit NOT BETWEEN 1 AND 200
     OR p_window_seconds NOT BETWEEN 60 AND 86400 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters' USING ERRCODE = '22023';
  END IF;

  v_bucket := floor(extract(epoch FROM statement_timestamp()) / p_window_seconds)::bigint * p_window_seconds;
  v_window := to_timestamp(v_bucket);

  INSERT INTO private.server_rate_limits AS limits (client_hash, action, window_start, request_count)
  VALUES (p_client_hash, p_action, v_window, 1)
  ON CONFLICT (client_hash, action, window_start)
  DO UPDATE SET request_count = limits.request_count + 1
  RETURNING request_count INTO v_count;

  IF random() < 0.05 THEN
    DELETE FROM private.server_rate_limits
    WHERE window_start < statement_timestamp() - interval '24 hours';
  END IF;

  RETURN v_count <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION private.consume_server_rate_limit(text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.consume_server_rate_limit(text, text, integer, integer) TO service_role;

-- 12. Lock down public RPCs so anon cannot bypass the Next.js server validation & PII guard
REVOKE ALL ON FUNCTION public.ask_help(text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_need(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_feedback(text, text) FROM PUBLIC, anon, authenticated;

-- Server-only RPC wrappers (called exclusively by Next.js server routes using service_role)
CREATE OR REPLACE FUNCTION public.ask_help(
  p_kind text, p_area text, p_detail text, p_urgent boolean, p_consent boolean
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_area text;
  v_detail text;
  v_code text;
BEGIN
  IF p_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Consent is required' USING ERRCODE = '22023';
  END IF;
  v_kind := private.clean_text(p_kind);
  v_area := private.clean_text(p_area);
  v_detail := private.clean_text(p_detail);
  IF v_kind NOT IN ('Health', 'Protection', 'Shelter and fire', 'Food', 'Education', 'Documents') THEN
    RAISE EXCEPTION 'Request category is invalid' USING ERRCODE = '22023';
  END IF;
  IF length(v_area) NOT BETWEEN 1 AND 60
     OR length(v_detail) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Request fields are invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.needs(kind, area, detail, urgent, priority, consent)
  VALUES (
    v_kind,
    v_area,
    v_detail,
    coalesce(p_urgent, false),
    CASE WHEN coalesce(p_urgent, false) THEN 'High' ELSE 'Medium' END,
    true
  )
  RETURNING code INTO v_code;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_need(p_code text)
RETURNS TABLE(stage int, kind text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text;
BEGIN
  v_code := upper(private.clean_text(p_code));
  IF length(v_code) NOT BETWEEN 4 AND 64 OR v_code !~ '^[A-Z0-9-]+$' THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT n.stage, n.kind
    FROM public.needs AS n
    WHERE upper(n.code) = v_code
    LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_feedback(p_kind text, p_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_kind text;
  v_body text;
BEGIN
  v_kind := private.clean_text(p_kind);
  v_body := private.clean_text(p_body);
  IF length(v_body) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Feedback body is invalid' USING ERRCODE = '22023';
  END IF;
  IF v_kind IN ('Safeguarding concern', 'PSEA', 'Child safeguarding') THEN
    INSERT INTO public.safeguarding_reports(category, summary)
    VALUES (v_kind, v_body);
  ELSIF v_kind IN ('Complaint', 'Suggestion', 'Question') THEN
    INSERT INTO public.feedback(kind, body)
    VALUES (v_kind, v_body);
  ELSE
    RAISE EXCEPTION 'Feedback category is invalid' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.ask_help(text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_need(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.send_feedback(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ask_help(text, text, text, boolean, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.check_need(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.send_feedback(text, text) TO service_role;

COMMIT;
