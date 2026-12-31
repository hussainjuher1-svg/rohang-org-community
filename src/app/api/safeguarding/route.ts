import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, SAFEGUARDING_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { updateSafeguardingSchema } from '@/lib/validation/schemas';

/**
 * Restricted Safeguarding & PSEA Triage API.
 * Strictly limited to `coordinator` and `safeguarding_focal` roles (returns 403 for general staff and partners).
 */
export async function handleGetSafeguarding(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  const auth = await requireRole(SAFEGUARDING_ROLES, deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.supabase
    .from('safeguarding_reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return jsonSecure({ error: 'Unable to load safeguarding register.' }, { status: 500 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'safeguarding.view',
    resourceType: 'safeguarding_reports',
    metadata: { count: (data ?? []).length },
    headers: req.headers,
  });

  return jsonSecure({ reports: data ?? [] });
}

export async function handlePatchSafeguarding(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const auth = await requireRole(SAFEGUARDING_ROLES, deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const parsed = await parseSafeJsonBody(req, 4096);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const validated = updateSafeguardingSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid safeguarding update.' },
      { status: 422 },
    );
  }

  const { data, error } = await auth.ctx.supabase
    .from('safeguarding_reports')
    .update({
      status: validated.data.status,
      ...(validated.data.focal_notes !== undefined
        ? { focal_notes: validated.data.focal_notes }
        : {}),
      assigned_to: auth.ctx.userId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', validated.data.id)
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Safeguarding record not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'safeguarding.update',
    resourceType: 'safeguarding_reports',
    resourceId: String(validated.data.id),
    metadata: { status: validated.data.status },
    headers: req.headers,
  });

  return jsonSecure({ report: data });
}

export async function GET(req: Request) {
  return handleGetSafeguarding(req);
}

export async function PATCH(req: Request) {
  return handlePatchSafeguarding(req);
}
