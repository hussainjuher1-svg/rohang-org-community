-- Privacy and abuse controls for public Org Workspace RPCs.
-- Apply after 001_schema.sql and 002_need_plan.sql.
-- Existing case records and references are preserved.

BEGIN;

-- New references have 122 bits of UUID randomness (32 hexadecimal characters).
ALTER TABLE public.needs
  ALTER COLUMN code SET DEFAULT upper(replace(gen_random_uuid()::text, '-', ''));
COMMENT ON COLUMN public.needs.code IS
  'Opaque public case reference. New references are 32 hex characters; do not use as authentication.';

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Store a coarse network prefix instead of a full client IP, and expire it quickly.
CREATE TABLE IF NOT EXISTS private.public_rpc_rate_limits (
  client_network cidr NOT NULL,
  action text NOT NULL CHECK (action IN ('ask_help', 'check_need', 'send_feedback')),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL CHECK (request_count > 0),
  PRIMARY KEY (client_network, action, window_start)
);
ALTER TABLE private.public_rpc_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.public_rpc_rate_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.public_rpc_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION private.consume_public_rpc_rate_limit(p_action text, p_limit integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_forwarded text;
  v_ip inet;
  v_network cidr;
  v_window timestamptz := date_trunc('hour', statement_timestamp());
  v_count integer;
BEGIN
  IF p_action NOT IN ('ask_help', 'check_need', 'send_feedback') OR p_limit NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'Invalid rate limit configuration' USING ERRCODE = '22023';
  END IF;

  v_forwarded := split_part(
    coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),
    ',', 1
  );
  IF btrim(v_forwarded) = '' THEN
    RAISE EXCEPTION 'Request network information is unavailable' USING ERRCODE = 'P0001';
  END IF;
  BEGIN
    v_ip := btrim(v_forwarded)::inet;
  EXCEPTION WHEN invalid_text_representation THEN
    RAISE EXCEPTION 'Request network information is invalid' USING ERRCODE = 'P0001';
  END;
  v_network := CASE family(v_ip)
    WHEN 4 THEN set_masklen(v_ip, 24)::cidr
    WHEN 6 THEN set_masklen(v_ip, 56)::cidr
    ELSE NULL
  END;
  IF v_network IS NULL THEN
    RAISE EXCEPTION 'Request network information is invalid' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO private.public_rpc_rate_limits AS limits (client_network, action, window_start, request_count)
  VALUES (v_network, p_action, v_window, 1)
  ON CONFLICT (client_network, action, window_start)
  DO UPDATE SET request_count = limits.request_count + 1
  RETURNING request_count INTO v_count;

  DELETE FROM private.public_rpc_rate_limits
  WHERE window_start < v_window - interval '24 hours';

  IF v_count > p_limit THEN
    RAISE EXCEPTION 'Too many requests. Try again later.' USING ERRCODE = 'P0001';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION private.consume_public_rpc_rate_limit(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.consume_public_rpc_rate_limit(text, integer) TO service_role;

-- The public status lookup returns only the minimum necessary fields.
DROP FUNCTION IF EXISTS public.check_need(text);
CREATE FUNCTION public.check_need(p_code text)
RETURNS TABLE(stage int, kind text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.consume_public_rpc_rate_limit('check_need', 30);
  RETURN QUERY
    SELECT n.stage, n.kind
    FROM public.needs AS n
    WHERE n.code = upper(trim(p_code))
    LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.ask_help(
  p_kind text, p_area text, p_detail text, p_urgent boolean, p_consent boolean
) RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_code text;
BEGIN
  PERFORM private.consume_public_rpc_rate_limit('ask_help', 5);
  IF p_consent IS NOT TRUE THEN
    RAISE EXCEPTION 'Consent is required' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_kind, ''))) NOT BETWEEN 1 AND 80
     OR length(btrim(coalesce(p_area, ''))) NOT BETWEEN 1 AND 60
     OR length(btrim(coalesce(p_detail, ''))) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Request fields are invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.needs(kind, area, detail, urgent, consent)
  VALUES (btrim(p_kind), btrim(p_area), btrim(p_detail), coalesce(p_urgent, false), true)
  RETURNING code INTO v_code;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_feedback(p_kind text, p_body text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.consume_public_rpc_rate_limit('send_feedback', 3);
  IF length(btrim(coalesce(p_kind, ''))) NOT BETWEEN 1 AND 80
     OR length(btrim(coalesce(p_body, ''))) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Feedback fields are invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.feedback(kind, body) VALUES (btrim(p_kind), btrim(p_body));
END;
$$;

REVOKE ALL ON FUNCTION public.ask_help(text, text, text, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_need(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.send_feedback(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ask_help(text, text, text, boolean, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_need(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_feedback(text, text) TO anon, authenticated;

COMMIT;


