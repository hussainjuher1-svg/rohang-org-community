import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { FINANCE_ROLES, requireRole, STAFF_ROLES } from '@/lib/auth/rbac';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import {
  createConsultationSchema,
  createProgrammeSchema,
  stockMovementSchema,
  updateConsultationSchema,
  updateOrgSettingsSchema,
  updatePolicySchema,
  updateProgrammeStageSchema,
} from '@/lib/validation/schemas';

export async function handlePostOperations(
  req: Request,
  deps?: {
    supabaseClient?: SupabaseClient | null;
    supabaseAdmin?: SupabaseClient | null;
  },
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
    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'consultations.create',
      resourceType: 'consultations',
      resourceId: String(data.id),
      headers: req.headers,
    });
    return jsonSecure({ consultation: data }, { status: 201 });
  }

  if (opKind === 'consultation_status') {
    const auth = await requireRole(STAFF_ROLES, deps?.supabaseClient);
    if (!auth.ok) return jsonSecure({ error: auth.error }, { status: auth.status });
    const v = updateConsultationSchema.safeParse(payload);
    if (!v.success) {
      return jsonSecure(
        { error: v.error.issues[0]?.message ?? 'Invalid consultation status.' },
        { status: 422 },
      );
    }
    const { data, error } = await auth.ctx.supabase
      .from('consultations')
      .update({ status: v.data.status })
      .eq('id', v.data.id)
      .select('*')
      .single();
    if (error || !data) {
      return jsonSecure({ error: 'Consultation not found.' }, { status: 404 });
    }
    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'consultations.update_status',
      resourceType: 'consultations',
      resourceId: String(v.data.id),
      metadata: { status: v.data.status },
      headers: req.headers,
    });
    return jsonSecure({ consultation: data });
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
    const admin =
      deps && 'supabaseAdmin' in deps
        ? deps.supabaseAdmin
        : createSupabaseAdminClient();
    if (!admin) {
      return jsonSecure(
        { error: 'Stock transaction backend is not configured.' },
        { status: 503 },
      );
    }

    // The RPC locks the stock row, checks finance membership, validates the
    // movement, updates inventory, and writes the movement in one transaction.
    const { data, error } = await admin.schema('private').rpc(
      'record_stock_movement',
      {
        p_stock_item_id: v.data.stock_item_id,
        p_movement_type: v.data.movement_type,
        p_quantity: v.data.quantity,
        p_reason: v.data.reason,
        p_actor_id: auth.ctx.userId,
      },
    );

    if (error) {
      const code =
        typeof error === 'object' && error && 'code' in error
          ? String(error.code)
          : '';
      if (code === '42501') {
        return jsonSecure(
          { error: 'Insufficient permissions for stock movements.' },
          { status: 403 },
        );
      }
      if (code === 'P0002') {
        return jsonSecure({ error: 'Stock item not found.' }, { status: 404 });
      }
      if (code === 'P0003') {
        return jsonSecure(
          { error: 'Issue quantity exceeds available stock.' },
          { status: 409 },
        );
      }
      return jsonSecure(
        { error: 'Unable to record stock movement.' },
        { status: 500 },
      );
    }

    const updated = Array.isArray(data) ? data[0] : data;
    if (!updated || typeof updated !== 'object') {
      return jsonSecure(
        { error: 'Unable to load the updated stock level.' },
        { status: 500 },
      );
    }

    await recordAuditEvent({
      actorId: auth.ctx.userId,
      actorRole: auth.ctx.role,
      action: 'stock.movement',
      resourceType: 'stock_items',
      resourceId: String(v.data.stock_item_id),
      metadata: { movement_type: v.data.movement_type, quantity: v.data.quantity },
      headers: req.headers,
      supabaseAdmin: admin,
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
