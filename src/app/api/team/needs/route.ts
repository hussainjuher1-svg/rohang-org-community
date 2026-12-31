import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createNeedSchema, updateNeedSchema } from '@/lib/validation/schemas';

export async function handlePostTeamNeed(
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

  const validated = createNeedSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid need input.' },
      { status: 422 },
    );
  }

  const { data, error } = await auth.ctx.supabase
    .from('needs')
    .insert({
      kind: validated.data.kind,
      area: validated.data.area,
      detail: validated.data.detail,
      priority: validated.data.priority,
      urgent: validated.data.priority === 'High',
      consent: validated.data.consent,
      stage: 0,
      sent_to: '',
      updated_by: auth.ctx.userId,
      history: [
        {
          event: `Logged by ${auth.ctx.positionTitle}`,
          at: new Date().toISOString(),
        },
      ],
    })
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Unable to save need.' }, { status: 500 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'needs.create',
    resourceType: 'needs',
    resourceId: String(data.id),
    metadata: { kind: data.kind, priority: data.priority },
    headers: req.headers,
  });

  return jsonSecure({ need: data }, { status: 201 });
}

export async function handlePatchTeamNeed(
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

  const validated = updateNeedSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid update payload.' },
      { status: 422 },
    );
  }

  const { id, ...updates } = validated.data;
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: auth.ctx.userId,
  };
  if (updates.stage !== undefined) payload.stage = updates.stage;
  if (updates.priority !== undefined) {
    payload.priority = updates.priority;
    payload.urgent = updates.priority === 'High';
  }
  if (updates.consent !== undefined) payload.consent = updates.consent;
  if (updates.sent_to !== undefined) payload.sent_to = updates.sent_to;
  if (updates.steps !== undefined) payload.steps = updates.steps;

  const { data, error } = await auth.ctx.supabase
    .from('needs')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Need not found or update denied.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'needs.update',
    resourceType: 'needs',
    resourceId: String(id),
    metadata: { stage: updates.stage, priority: updates.priority, sent_to: updates.sent_to },
    headers: req.headers,
  });

  return jsonSecure({ need: data });
}

export async function POST(req: Request) {
  return handlePostTeamNeed(req);
}

export async function PATCH(req: Request) {
  return handlePatchTeamNeed(req);
}
