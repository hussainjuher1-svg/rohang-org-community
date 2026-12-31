import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { requireRole } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { updateMemberRoleSchema } from '@/lib/validation/schemas';

export async function handleGetMembers(deps?: {
  supabaseClient?: SupabaseClient | null;
}) {
  const auth = await requireRole(['coordinator'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.supabase
    .from('members')
    .select('user_id, role, active, display_name, position_title, created_at, updated_at')
    .order('created_at', { ascending: true });

  if (error) {
    return jsonSecure({ error: 'Unable to load members.' }, { status: 500 });
  }

  return jsonSecure({ members: data ?? [] });
}

export async function handlePatchMember(
  req: Request,
  deps?: {
    supabaseClient?: SupabaseClient | null;
    supabaseAdmin?: SupabaseClient | null;
  },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const auth = await requireRole(['coordinator'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const parsed = await parseSafeJsonBody(req, 2048);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const validated = updateMemberRoleSchema.safeParse(parsed.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid member update.' },
      { status: 422 },
    );
  }

  if (
    validated.data.user_id === auth.ctx.userId &&
    (validated.data.role !== 'coordinator' || !validated.data.active)
  ) {
    return jsonSecure(
      { error: 'Coordinators cannot deactivate or demote their own account.' },
      { status: 400 },
    );
  }

  // Direct authenticated table updates are revoked by the forward migration.
  // Use the service-role client only after the coordinator and self-lockout checks above.
  const admin =
    deps && 'supabaseAdmin' in deps
      ? deps.supabaseAdmin
      : createSupabaseAdminClient();
  if (!admin) {
    return jsonSecure(
      { error: 'Member update backend is not configured.' },
      { status: 503 },
    );
  }
  const { data, error } = await admin
    .from('members')
    .update({
      role: validated.data.role,
      active: validated.data.active,
      ...(validated.data.display_name !== undefined
        ? { display_name: validated.data.display_name }
        : {}),
      ...(validated.data.position_title !== undefined
        ? { position_title: validated.data.position_title }
        : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', validated.data.user_id)
    .select('*')
    .single();

  if (error || !data) {
    return jsonSecure({ error: 'Member not found.' }, { status: 404 });
  }

  await recordAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.role,
    action: 'members.role_updated',
    resourceType: 'members',
    resourceId: validated.data.user_id,
    metadata: { role: validated.data.role, active: validated.data.active },
    headers: req.headers,
    supabaseAdmin: admin,
  });

  return jsonSecure({ member: data });
}

export async function GET() {
  return handleGetMembers();
}

export async function PATCH(req: Request) {
  return handlePatchMember(req);
}
