-- Forward-only remediation for direct Data API write bypasses and stock races.
-- Apply after 202612310001 through 202612310004.

BEGIN;

-- Member changes are performed by the Next.js route after coordinator RBAC and
-- self-lockout checks. Do not let a coordinator bypass those checks with a direct
-- authenticated table write. The service role is used only by that server route.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.members FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.members TO service_role;

DROP POLICY IF EXISTS members_coordinator_insert ON public.members;
DROP POLICY IF EXISTS members_coordinator_update ON public.members;
DROP POLICY IF EXISTS members_coordinator_delete ON public.members;

-- Stock writes are finance-only and must not be available as independent
-- authenticated table operations. The RPC below performs both writes atomically.
-- Remove every direct write policy, including coordinator DELETE, which could
-- otherwise bypass the movement transaction through ON DELETE CASCADE.
DROP POLICY IF EXISTS stock_items_finance_write ON public.stock_items;
DROP POLICY IF EXISTS stock_items_finance_update ON public.stock_items;
DROP POLICY IF EXISTS stock_items_coord_delete ON public.stock_items;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.stock_items FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.stock_items TO service_role;
REVOKE DELETE ON TABLE public.stock_items FROM service_role;

DROP POLICY IF EXISTS stock_moves_staff_insert ON public.stock_movements;
DROP POLICY IF EXISTS stock_moves_finance_insert ON public.stock_movements;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.stock_movements FROM authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.stock_movements FROM service_role;
GRANT SELECT, INSERT ON TABLE public.stock_movements TO service_role;

-- Audit rows are append-only even for the service role; the only writer is the
-- restricted private.write_audit_log function. In particular, do not retain the
-- broad INSERT grant from migration 0004: service_role can bypass RLS directly.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.audit_logs
  FROM authenticated, service_role;
GRANT SELECT ON TABLE public.audit_logs TO service_role;

-- Clean up any restricted legacy rows left by an earlier installation. The
-- NOT EXISTS guard makes this safe to rerun without duplicating report content.
INSERT INTO public.safeguarding_reports (category, summary, created_at)
SELECT
  CASE lower(btrim(f.kind))
    WHEN 'psea' THEN 'PSEA'
    WHEN 'child safeguarding' THEN 'Child safeguarding'
    ELSE 'Safeguarding concern'
  END,
  f.body,
  f.created_at
FROM public.feedback AS f
WHERE lower(btrim(f.kind)) IN ('safeguarding concern', 'psea', 'child safeguarding')
  AND NOT EXISTS (
    SELECT 1
    FROM public.safeguarding_reports AS s
    WHERE s.category = CASE lower(btrim(f.kind))
      WHEN 'psea' THEN 'PSEA'
      WHEN 'child safeguarding' THEN 'Child safeguarding'
      ELSE 'Safeguarding concern'
    END
      AND s.summary = f.body
      AND s.created_at = f.created_at
  );

DELETE FROM public.feedback AS f
WHERE lower(btrim(f.kind)) IN ('safeguarding concern', 'psea', 'child safeguarding');

CREATE OR REPLACE FUNCTION private.record_stock_movement(
  p_stock_item_id bigint,
  p_movement_type text,
  p_quantity integer,
  p_reason text,
  p_actor_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item public.stock_items%ROWTYPE;
  v_reason text;
  v_delta integer;
  v_next bigint;
BEGIN
  -- This function is executable only by service_role. Verify the actor again in
  -- SQL so a future route cannot accidentally omit the actor or elevate a role.
  IF p_actor_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.members AS m
    WHERE m.user_id = p_actor_id
      AND m.active IS TRUE
      AND m.role IN ('coordinator', 'finance_ops')
  ) THEN
    RAISE EXCEPTION 'Insufficient permissions for stock movement'
      USING ERRCODE = '42501';
  END IF;

  IF p_stock_item_id IS NULL
     OR p_quantity IS NULL
     OR p_quantity <= 0
     OR p_quantity > 100000
     OR p_movement_type IS NULL
     OR p_movement_type NOT IN ('Receive', 'Issue', 'Adjustment') THEN
    RAISE EXCEPTION 'Invalid stock movement'
      USING ERRCODE = '22023';
  END IF;

  v_reason := private.clean_text(p_reason);
  IF length(v_reason) NOT BETWEEN 2 AND 240 THEN
    RAISE EXCEPTION 'Invalid stock movement reason'
      USING ERRCODE = '22023';
  END IF;

  -- Row locking serializes concurrent movements for the same item.
  SELECT * INTO v_item
  FROM public.stock_items
  WHERE id = p_stock_item_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock item not found' USING ERRCODE = 'P0002';
  END IF;

  -- Preserve the existing UI semantics: Receive and Adjustment add quantity;
  -- Issue subtracts it. Unlike the old route, never silently clamp a negative
  -- resulting balance or commit a movement without its inventory update.
  v_delta := CASE p_movement_type
    WHEN 'Issue' THEN -p_quantity
    WHEN 'Receive' THEN p_quantity
    WHEN 'Adjustment' THEN p_quantity
  END;
  v_next := v_item.available::bigint + v_delta;

  IF v_next < 0 THEN
    RAISE EXCEPTION 'Issue quantity exceeds available stock'
      USING ERRCODE = 'P0003';
  END IF;
  IF v_next > 2147483647 THEN
    RAISE EXCEPTION 'Stock quantity is too large' USING ERRCODE = '22023';
  END IF;

  UPDATE public.stock_items
  SET available = v_next::integer, updated_at = now()
  WHERE id = p_stock_item_id
  RETURNING * INTO v_item;

  INSERT INTO public.stock_movements (
    stock_item_id, movement_type, quantity, reason, actor_id
  ) VALUES (
    p_stock_item_id, p_movement_type, p_quantity, v_reason, p_actor_id
  );

  RETURN to_jsonb(v_item);
END;
$$;

REVOKE ALL ON FUNCTION private.record_stock_movement(bigint, text, integer, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.record_stock_movement(bigint, text, integer, text, uuid)
  TO service_role;

COMMIT;
