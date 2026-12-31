import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const hardeningSql = fs.readFileSync(
  path.resolve(__dirname, '../../supabase/migrations/202612310004_enterprise_rbac_audit_rls.sql'),
  'utf8',
);

describe('SQL Migration Static Security Audit', () => {
  it('enables and forces RLS on all exposed public tables', () => {
    const directTables = [
      'members',
      'needs',
      'safeguarding_reports',
      'feedback',
      'notices',
      'activities',
      'audit_logs',
    ];
    for (const tbl of directTables) {
      expect(hardeningSql).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`);
      expect(hardeningSql).toContain(`ALTER TABLE public.${tbl} FORCE ROW LEVEL SECURITY`);
    }
    expect(hardeningSql).toContain("'programmes', 'consultations', 'policies', 'decisions'");
  });

  it('never uses deprecated auth.role() or unsafe user_metadata in authorization', () => {
    const sqlWithoutComments = hardeningSql.replace(/--.*$/gm, '').toLowerCase();
    expect(sqlWithoutComments).not.toContain('auth.role()');
    expect(sqlWithoutComments).not.toContain('user_metadata');
    expect(sqlWithoutComments).not.toContain('raw_user_meta_data');
  });

  it('sets empty search_path on every SECURITY DEFINER function and revokes anon direct access', () => {
    const definerMatches = hardeningSql.match(/SECURITY DEFINER/gi) ?? [];
    const searchPathMatches = hardeningSql.match(/SET search_path = ''/gi) ?? [];
    expect(definerMatches.length).toBeGreaterThanOrEqual(9);
    expect(searchPathMatches.length).toBeGreaterThanOrEqual(definerMatches.length);

    expect(hardeningSql).toContain(
      'REVOKE ALL ON FUNCTION public.ask_help(text, text, text, boolean, boolean) FROM PUBLIC, anon, authenticated',
    );
    expect(hardeningSql).toContain(
      'REVOKE ALL ON FUNCTION public.check_need(text) FROM PUBLIC, anon, authenticated',
    );
    expect(hardeningSql).toContain(
      'REVOKE ALL ON FUNCTION public.send_feedback(text, text) FROM PUBLIC, anon, authenticated',
    );
    expect(hardeningSql).toContain('REVOKE ALL ON TABLE public.notices FROM PUBLIC, anon');
  });

  it('isolates safeguarding_reports SELECT and UPDATE to coordinator and safeguarding_focal only', () => {
    expect(hardeningSql).toContain('private.is_safeguarding_authorized()');
    expect(hardeningSql).toContain('CREATE POLICY safeguarding_focal_select ON public.safeguarding_reports');
    expect(hardeningSql).toContain('CREATE POLICY safeguarding_focal_update ON public.safeguarding_reports');
  });

  it('makes audit_logs append-only for service_role and readable only by coordinators', () => {
    expect(hardeningSql).toContain('REVOKE ALL ON TABLE public.audit_logs FROM PUBLIC, anon, authenticated');
    expect(hardeningSql).toContain('GRANT SELECT ON TABLE public.audit_logs TO authenticated');
    expect(hardeningSql).toContain('CREATE POLICY audit_logs_coordinator_select ON public.audit_logs');
  });

  it('includes clean_text sanitization and table-level size/allowlist bounds', () => {
    expect(hardeningSql).toContain('CREATE OR REPLACE FUNCTION private.clean_text');
    expect(hardeningSql).toContain('needs_kind_allowlist');
    expect(hardeningSql).toContain('needs_steps_valid');
    expect(hardeningSql).toContain('activities_counts_bounds');
    expect(hardeningSql).toContain('notices_body_len');
  });
});
