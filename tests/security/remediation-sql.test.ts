import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const remediationSql = fs.readFileSync(
  path.resolve(
    __dirname,
    '../../supabase/migrations/202612310005_transactional_rbac_remediation.sql',
  ),
  'utf8',
);

describe('Forward migration remediation audit', () => {
  it('revokes direct member writes and removes bypass policies', () => {
    expect(remediationSql).toContain(
      'REVOKE INSERT, UPDATE, DELETE ON TABLE public.members FROM authenticated',
    );
    expect(remediationSql).toContain(
      'DROP POLICY IF EXISTS members_coordinator_update ON public.members',
    );
    const memberRoute = fs.readFileSync(
      path.resolve(__dirname, '../../src/app/api/governance/members/route.ts'),
      'utf8',
    );
    expect(memberRoute).toContain('Coordinators cannot deactivate or demote their own account.');
  });

  it('restricts stock writes to finance and requires a row-locking transaction', () => {
    expect(remediationSql).toContain("m.role IN ('coordinator', 'finance_ops')");
    expect(remediationSql).toContain(
      'REVOKE INSERT, UPDATE, DELETE ON TABLE public.stock_items FROM authenticated',
    );
    expect(remediationSql).toContain(
      'DROP POLICY IF EXISTS stock_items_coord_delete ON public.stock_items',
    );
    expect(remediationSql).toContain(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.stock_movements FROM authenticated',
    );
    expect(remediationSql).toContain('CREATE OR REPLACE FUNCTION private.record_stock_movement');
    expect(remediationSql).toContain('FOR UPDATE');
    expect(remediationSql).toContain('IF v_next < 0 THEN');
    expect(remediationSql).toContain("USING ERRCODE = 'P0003'");
    expect(remediationSql).toContain('GRANT EXECUTE ON FUNCTION private.record_stock_movement');
  });

  it('moves every restricted legacy feedback category in the forward migration', () => {
    expect(remediationSql).toContain("'safeguarding concern', 'psea', 'child safeguarding'");
    expect(remediationSql).toContain('DELETE FROM public.feedback AS f');
    expect(remediationSql).toContain('NOT EXISTS');
  });

  it('makes the audit table append-only for the service role', () => {
    expect(remediationSql).toContain(
      'REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.audit_logs',
    );
    expect(remediationSql).toContain(
      'GRANT SELECT ON TABLE public.audit_logs TO service_role',
    );
    expect(remediationSql).not.toContain(
      'GRANT SELECT, INSERT ON TABLE public.audit_logs TO service_role',
    );
  });
});
