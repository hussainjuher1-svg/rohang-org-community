import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { FINANCE_ROLES, requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import {
  createConsultationSchema,
  createProgrammeSchema,
  stockMovementSchema,
  updateOrgSettingsSchema,
  updatePolicySchema,
  updateProgrammeStageSchema,
} from '@/lib/validation/schemas';

export async function handlePostOperations(
  req: Request,
  deps?: { supabaseClient?: SupabaseClient | null },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const parsed = await parseSafeJsonBody<{ kind?: string; data?: unknown }>(req, 8192);
  if (!parsed.ok) {
    return jsonSecure({ error: parsed.error }, { status: parsed.status });
  }

  const opKind = parsed.data.kind;
  const payload = parsed.data.data;

  if (opKind === 'programme') {
    const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = createProgrammeSchema.safeParse(payload);
    if (!v.success) {
      return jsonSecure({ error: v.error.issues[0]?.message ?? 'Invalid programme.' }, { status: 422 });
    }
    const { data, error } = await auth.ctx.supabase
      .from('programmes')
      .insert({ ...v.data, created_by: auth.ctx.userId })
      .select('*')
      .single();
    if (error || !data) return jsonSecure({ error: 'Unable to save programme.' }, { status: 500 });
    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'programmes.create',
      resourceType: 'programmes',
      resourceId: String(data.id),
      headers: req.headers,
    });
    return jsonSecure({ programme: data }, { status: 201 });
  }

  if (opKind === 'programme_stage') {
    const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = updateProgrammeStageSchema.safeParse(payload);
    if (!v.success) {
      return jsonSecure({ error: 'Invalid programme stage.' }, { status: 422 });
    }
    const { data, error } = await auth.ctx.supabase
      .from('programmes')
      .update({ stage: v.data.stage, updated_at: new Date().toISOString() })
      .eq('id', v.data.id)
      .select('*')
      .single();
    if (error || !data) return jsonSecure({ error: 'Programme not found.' }, { status: 404 });
    return jsonSecure({ programme: data });
  }

  if (opKind === 'consultation') {
    const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = createConsultationSchema.safeParse(payload);
    if (!v.success) {
      return jsonSecure({ error: v.error.issues[0]?.message ?? 'Invalid consultation.' }, { status: 422 });
    }
    const { data, error } = await auth.ctx.supabase
      .from('consultations')
      .insert({ ...v.data, created_by: auth.ctx.userId })
      .select('*')
      .single();
    if (error || !data) return jsonSecure({ error: 'Unable to save consultation.' }, { status: 500 });
    return jsonSecure({ consultation: data }, { status: 201 });
  }

  if (opKind === 'policy_status') {
    const auth = await requireRole(['coordinator'], deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = updatePolicySchema.safeParse(payload);
    if (!v.success) return jsonSecure({ error: 'Invalid policy status.' }, { status: 422 });
    const { data, error } = await auth.ctx.supabase
      .from('policies')
      .update({
        status: v.data.status,
        updated_by: auth.ctx.userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', v.data.id)
      .select('*')
      .single();
    if (error || !data) return jsonSecure({ error: 'Policy not found.' }, { status: 404 });
    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'policies.update',
      resourceType: 'policies',
      resourceId: String(v.data.id),
      metadata: { status: v.data.status },
      headers: req.headers,
    });
    return jsonSecure({ policy: data });
  }

  if (opKind === 'stock_movement') {
    const auth = await requireRole(FINANCE_ROLES, deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = stockMovementSchema.safeParse(payload);
    if (!v.success) {
      return jsonSecure({ error: v.error.issues[0]?.message ?? 'Invalid stock movement.' }, { status: 422 });
    }
    const { data: item } = await auth.ctx.supabase
      .from('stock_items')
      .select('id, available')
      .eq('id', v.data.stock_item_id)
      .single();
    if (!item) return jsonSecure({ error: 'Stock item not found.' }, { status: 404 });

    const delta = v.data.movement_type === 'Issue' ? -v.data.quantity : v.data.quantity;
    const nextQty = Math.max(0, (item.available ?? 0) + delta);

    const { error: moveErr } = await auth.ctx.supabase
      .from('stock_movements')
      .insert({ ...v.data, actor_id: auth.ctx.userId });
    if (moveErr) return jsonSecure({ error: 'Unable to log stock movement.' }, { status: 500 });

    const { data: updated, error: updErr } = await auth.ctx.supabase
      .from('stock_items')
      .update({ available: nextQty, updated_at: new Date().toISOString() })
      .eq('id', v.data.stock_item_id)
      .select('*')
      .single();
    if (updErr) return jsonSecure({ error: 'Unable to update stock level.' }, { status: 500 });

    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'stock.movement',
      resourceType: 'stock_items',
      resourceId: String(v.data.stock_item_id),
      metadata: { movement_type: v.data.movement_type, quantity: v.data.quantity },
      headers: req.headers,
    });
    return jsonSecure({ stockItem: updated }, { status: 201 });
  }

  if (opKind === 'org_settings') {
    const auth = await requireRole(['coordinator'], deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = updateOrgSettingsSchema.safeParse(payload);
    if (!v.success) return jsonSecure({ error: 'Invalid settings.' }, { status: 422 });
    const { data, error } = await auth.ctx.supabase
      .from('org_settings')
      .update({ ...v.data, updated_by: auth.ctx.userId, updated_at: new Date().toISOString() })
      .eq('id', 1)
      .select('*')
      .single();
    if (error || !data) return jsonSecure({ error: 'Unable to update settings.' }, { status: 500 });
    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'org_settings.update',
      resourceType: 'org_settings',
      resourceId: '1',
      metadata: v.data,
      headers: req.headers,
    });
    return jsonSecure({ orgSettings: data });
  }

  return jsonSecure({ error: 'Unknown operation kind.' }, { status: 400 });
}

export async function POST(req: Request) {
  return handlePostOperations(req);
}
