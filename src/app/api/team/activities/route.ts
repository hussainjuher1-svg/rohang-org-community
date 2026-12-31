import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createActivitySchema } from '@/lib/validation/schemas';

export async function handlePostActivity(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const parsed = await parseSafeJsonBody(req, 4096);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const validated = createActivitySchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid activity data.' },
      { status: 422 },
    );
  }

  const { data, error } = await auth.ctx.supabase
    .from('activities')
    .insert({
      ...validated.data,
      day: validated.data.day ?? new Date().toISOString().slice(0, 10),
      created_by: auth.ctx.userId,
    })
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Unable to record activity.' }, { status: 500 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'activities.create',
    resourceType: 'activities',
    resourceId: String(data.id),
    metadata: { sector: data.sector },
    headers: req.headers,
  });

  return jsonSecure({ activity: data }, { status: 201 });
}

export async function POST(req: Request) {
  return handlePostActivity(req);
}
