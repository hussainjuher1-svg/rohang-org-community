import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { applySecurityHeaders, jsonSecure } from '@/lib/security/headers';
import { suppressSmallCount } from '@/lib/security/k-anonymity';
import { buildSafeCsv } from '@/lib/security/sanitize';

export async function handleGetSafeExport(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(req.url);
  const kind = url.searchParams.get('type') === 'summary' ? 'summary' : '5w';

  const [settingsRes, actsRes, needsRes] = await Promise.all([
    auth.ctx.supabase.from('org_settings').select('org_code').eq('id', 1).maybeSingle(),
    auth.ctx.supabase
      .from('activities')
      .select('sector, what, area, day, girls, boys, women, men, disability')
      .order('day', { ascending: false }),
    auth.ctx.supabase.from('needs').select('kind, stage'),
  ]);

  const orgCode = settingsRes.data?.org_code ?? 'ORG-ROHANG';
  const acts = actsRes.data ?? [];
  const needs = needsRes.data ?? [];

  let csv: string;
  if (kind === 'summary') {
    const byKind = new Map<string, number>();
    for (const n of needs) {
      byKind.set(n.kind, (byKind.get(n.kind) ?? 0) + 1);
    }
    csv = buildSafeCsv([
      ['Metric', 'Category', 'Value', 'Note'],
      ['Needs total', 'All', needs.length, 'No personal details included'],
      ['Needs resolved', 'Stage 4', needs.filter((n) => n.stage === 4).length, 'Aggregate count'],
      ...Array.from(byKind.entries()).map(([k, count]) => [
        'Needs by category',
        k,
        suppressSmallCount(count),
        'Small counts (<5) masked',
      ]),
    ]);
  } else {
    csv = buildSafeCsv([
      ['Who', 'What sector', 'What activity', 'Where', 'When', 'Girls', 'Boys', 'Women', 'Men', 'With disability'],
      ...acts.map((x) => [
        orgCode,
        x.sector,
        x.what,
        x.area ?? '',
        x.day,
        suppressSmallCount(x.girls ?? 0),
        suppressSmallCount(x.boys ?? 0),
        suppressSmallCount(x.women ?? 0),
        suppressSmallCount(x.men ?? 0),
        suppressSmallCount(x.disability ?? 0),
      ]),
    ]);
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: `export.${kind}`,
    resourceType: 'export',
    metadata: { rows: acts.length },
    headers: req.headers,
  });

  const headers = new Headers({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="org-workspace-${kind}.csv"`,
  });
  applySecurityHeaders(headers, { noStore: true });

  return new NextResponse(csv, { status: 200, headers });
}

export async function GET(req: Request) {
  return handleGetSafeExport(req);
}
