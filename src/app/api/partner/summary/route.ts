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

type PartnerDeps = {
  supabaseClient?: SupabaseClient | null;
  supabaseAdmin?: SupabaseClient | null;
};

function resolveAdmin(deps?: PartnerDeps): SupabaseClient | null {
  return deps && 'supabaseAdmin' in deps
    ? (deps.supabaseAdmin ?? null)
    : createSupabaseAdminClient();
}

export async function handleGetPartnerSummary(
  deps?: PartnerDeps,
  req?: Request,
) {
  const auth = await requireRole([...STAFF_ROLES, 'partner'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const admin = resolveAdmin(deps);
  // A partner must never fall back to a user-scoped query for needs or activities:
  // the aggregate privacy boundary is enforced by the service-role server client.
  if (!admin && auth.ctx.role === 'partner') {
    return jsonSecure(
      { error: 'Partner summary backend is not configured.' },
      { status: 503 },
    );
  }

  if (req) {
    const rl = await consumeRateLimit({
      ip: extractClientIp(req.headers),
      action: 'partner_inquiry',
      limit: 10,
      windowSeconds: 3600,
      supabaseAdmin: admin,
    });
    if (!rl.allowed) {
      return jsonSecure(
        {
          error: rl.unavailable
            ? 'Rate limiting is temporarily unavailable. Please try again later.'
            : 'Too many summary requests. Try again later.',
        },
        {
          status: rl.unavailable ? 503 : 429,
          headers: { 'Retry-After': String(rl.retryAfterSeconds) },
        },
      );
    }
  }

  const db = admin ?? auth.ctx.supabase;
  const [settingsRes, actsRes, needsRes] = await Promise.all([
    db.from('org_settings').select('*').eq('id', 1).maybeSingle(),
    db
      .from('activities')
      .select('sector, area, girls, boys, women, men, disability'),
    db.from('needs').select('kind, stage'),
  ]);

  if (settingsRes.error || actsRes.error || needsRes.error) {
    return jsonSecure({ error: 'Unable to load partner summary.' }, { status: 500 });
  }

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
  deps?: PartnerDeps,
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const auth = await requireRole([...STAFF_ROLES, 'partner'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const admin = resolveAdmin(deps);
  if (!admin) {
    return jsonSecure(
      { error: 'Rate limiting backend is not configured.' },
      { status: 503 },
    );
  }

  const rl = await consumeRateLimit({
    ip: extractClientIp(req.headers),
    action: 'partner_inquiry',
    limit: 10,
    windowSeconds: 3600,
    supabaseAdmin: admin,
  });
  if (!rl.allowed) {
    return jsonSecure(
      {
        error: rl.unavailable
          ? 'Rate limiting is temporarily unavailable. Please try again later.'
          : 'Too many inquiries sent. Try again later.',
      },
      {
        status: rl.unavailable ? 503 : 429,
        headers: { 'Retry-After': String(rl.retryAfterSeconds) },
      },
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
    supabaseAdmin: admin,
  });

  return jsonSecure({ inquiry: data }, { status: 201 });
}

export async function GET(req: Request) {
  return handleGetPartnerSummary(undefined, req);
}

export async function POST(req: Request) {
  return handlePostPartnerInquiry(req);
}
