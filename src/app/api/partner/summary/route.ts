import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { buildPartnerSummary } from '@/lib/security/k-anonymity';
import { consumeRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { partnerInquirySchema } from '@/lib/validation/schemas';

export async function handleGetPartnerSummary(deps?: {
  supabaseClient?: SupabaseClient | null;
}) {
  const auth = await requireRole([...STAFF_ROLES, 'partner'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  // Admin client reads only aggregate counts to build a strictly k-anonymized (<5 masked) summary
  // without ever exposing individual need details or case codes to partner accounts.
  const admin = createSupabaseAdminClient() ?? auth.ctx.supabase;

  const [settingsRes, actsRes, needsRes] = await Promise.all([
    admin.from('org_settings').select('*').eq('id', 1).maybeSingle(),
    admin
      .from('activities')
      .select('sector, area, girls, boys, women, men, disability'),
    admin.from('needs').select('kind, stage'),
  ]);

  const s = settingsRes.data;
  const readiness = (s?.readiness ?? {}) as Record<string, boolean>;
  const readinessLabels = Object.entries(readiness)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);

  const summary = buildPartnerSummary({
    settings: {
      orgCode: s?.org_code ?? 'ORG-ROHANG',
      orgName: s?.org_name ?? 'Community-led organisation',
      shareProfile: s?.share_profile ?? true,
      shareActivity: s?.share_activity ?? true,
      shareNeeds: s?.share_needs ?? true,
      shareSafe: s?.share_safe ?? false,
      readinessLabels,
    },
    activities: actsRes.data ?? [],
    needs: needsRes.data ?? [],
  });

  return jsonSecure({ summary });
}

export async function handlePostPartnerInquiry(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const auth = await requireRole([...STAFF_ROLES, 'partner'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const rl = await consumeRateLimit({
    ip: extractClientIp(req.headers),
    action: 'partner_inquiry',
    limit: 10,
    windowSeconds: 3600,
  });
  if (!rl.allowed) {
    return jsonSecure(
      { error: 'Too many inquiries sent. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } },
    );
  }

  const parsed = await parseSafeJsonBody(req, 2048);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const validated = partnerInquirySchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid inquiry.' },
      { status: 422 },
    );
  }

  const { data, error } = await auth.ctx.supabase
    .from('partner_inquiries')
    .insert({
      partner_name: auth.ctx.displayName,
      message: validated.data.message,
      submitted_by: auth.ctx.userId,
    })
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Unable to submit partner inquiry.' }, { status: 500 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'partner.inquiry_created',
    resourceType: 'partner_inquiries',
    resourceId: String(data.id),
    headers: req.headers,
  });

  return jsonSecure({ inquiry: data }, { status: 201 });
}

export async function GET() {
  return handleGetPartnerSummary();
}

export async function POST(req: Request) {
  return handlePostPartnerInquiry(req);
}
