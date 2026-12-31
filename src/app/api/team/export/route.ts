import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { applySecurityHeaders, jsonSecure } from '@/lib/security/headers';
import { maskSmallCounts, suppressSmallCount } from '@/lib/security/k-anonymity';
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

  if (settingsRes.error || actsRes.error || needsRes.error) {
    return jsonSecure({ error: 'Unable to build the requested export.' }, { status: 500 });
  }

  const orgCode = settingsRes.data?.org_code ?? 'ORG-ROHANG';
  const acts = actsRes.data ?? [];
  const needs = needsRes.data ?? [];

  let csv: string;
  if (kind === 'summary') {
    const byKind = new Map<string, number>();
    for (const n of needs) {
      byKind.set(n.kind, (byKind.get(n.kind) ?? 0) + 1);
    }
    const categoryEntries = Array.from(byKind.entries());
    const maskedCategoryCounts = maskSmallCounts(
      categoryEntries.map(([, count]) => count),
    );
    csv = buildSafeCsv([
      ['Metric', 'Category', 'Value', 'Note'],
      [
        'Needs total',
        'All',
        suppressSmallCount(needs.length),
        'No personal details included',
      ],
      [
        'Needs resolved',
        'Stage 4',
        suppressSmallCount(needs.filter((n) => n.stage === 4).length),
        'Aggregate count',
      ],
      ...categoryEntries.map(([kind], index) => [
        'Needs by category',
        kind,
        maskedCategoryCounts[index] ?? '<5',
        'Small counts (<5) masked; complementary suppression applied',
      ]),
    ]);
  } else {
    const maskedActivityCounts = {
      girls: maskSmallCounts(acts.map((x) => x.girls ?? 0)),
      boys: maskSmallCounts(acts.map((x) => x.boys ?? 0)),
      women: maskSmallCounts(acts.map((x) => x.women ?? 0)),
      men: maskSmallCounts(acts.map((x) => x.men ?? 0)),
      disability: maskSmallCounts(acts.map((x) => x.disability ?? 0)),
    };
    csv = buildSafeCsv([
      ['Who', 'What sector', 'What activity', 'Where', 'When', 'Girls', 'Boys', 'Women', 'Men', 'With disability'],
      ...acts.map((x, index) => [
        orgCode,
        x.sector,
        x.what,
        x.area ?? '',
        x.day,
        maskedActivityCounts.girls[index] ?? '<5',
        maskedActivityCounts.boys[index] ?? '<5',
        maskedActivityCounts.women[index] ?? '<5',
        maskedActivityCounts.men[index] ?? '<5',
        maskedActivityCounts.disability[index] ?? '<5',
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
