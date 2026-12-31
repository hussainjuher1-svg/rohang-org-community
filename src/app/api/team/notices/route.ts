import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createNoticeSchema, updateFeedbackSchema } from '@/lib/validation/schemas';

export async function handlePostNotice(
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

  const parsed = await parseSafeJsonBody(req, 2048);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const validated = createNoticeSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid notice.' },
      { status: 422 },
    );
  }

  const { data, error } = await auth.ctx.supabase
    .from('notices')
    .insert({
      body: validated.data.body,
      published: true,
      created_by: auth.ctx.userId,
    })
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Unable to publish notice.' }, { status: 500 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'notices.publish',
    resourceType: 'notices',
    resourceId: String(data.id),
    headers: req.headers,
  });

  return jsonSecure({ notice: data }, { status: 201 });
}

export async function POST(req: Request) {
  return handlePostNotice(req);
}

export async function PATCH(req: Request) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }
  const auth = await requireRole(STAFF_ROLES);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }
  const parsed = await parseSafeJsonBody(req, 1024);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }
  const validated = updateFeedbackSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure({ error: 'Invalid feedback update.' }, { status: 422 });
  }
  const { data, error } = await auth.ctx.supabase
    .from('feedback')
    .update({
      status: validated.data.status,
      answered_by: auth.ctx.userId,
      answered_at: new Date().toISOString(),
    })
    .eq('id', validated.data.id)
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Feedback item not found.' }, { status: 404 });
  }
  return jsonSecure({ feedback: data });
}
