import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { extractClientIp, hashClientNetwork } from '@/lib/security/rate-limit';

export async function recordAuditEvent(opts: {
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  headers?: Headers;
  supabaseAdmin?: SupabaseClient | null;
}): Promise<boolean> {
  // Respect an explicitly injected null client (useful for tests and for callers
  // that have already determined that no service-role backend is available).
  const admin =
    opts.supabaseAdmin !== undefined
      ? opts.supabaseAdmin
      : createSupabaseAdminClient();
  if (!admin) return false;

  const ipHash = opts.headers
    ? hashClientNetwork(extractClientIp(opts.headers), 'auth_login').slice(0, 24)
    : '';

  try {
    const { error } = await admin.schema('private').rpc('write_audit_log', {
      p_actor_id: opts.actorId,
      p_actor_role: opts.actorRole,
      p_action: opts.action,
      p_resource_type: opts.resourceType,
      p_resource_id: opts.resourceId ?? '',
      p_metadata: opts.metadata ?? {},
      p_ip_hash: ipHash,
    });
    if (error) {
      // Do not send backend details or user-controlled metadata to the client.
      console.error('Audit event could not be recorded.', { action: opts.action });
      return false;
    }
    return true;
  } catch {
    console.error('Audit event could not be recorded.', { action: opts.action });
    return false;
  }
}
