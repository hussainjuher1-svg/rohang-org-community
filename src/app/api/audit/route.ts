import type { SupabaseClient } from '@supabase/supabase-js';
import { requireRole } from '@/lib/auth/rbac';
import { jsonSecure } from '@/lib/security/headers';

export async function handleGetAuditLogs(deps?: {
  supabaseClient?: SupabaseClient | null;
}) {
  const auth = await requireRole(['coordinator'], deps?.supabaseClient);
  if (!auth.ok) {
    return jsonSecure({ error: auth.error }, { status: auth.status });
  }

  const { data, error } = await auth.ctx.supabase
    .from('audit_logs')
    .select('id, actor_id, actor_role, action, resource_type, resource_id, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(150);

  if (error) {
    return jsonSecure({ error: 'Unable to load audit logs.' }, { status: 500 });
  }

  return jsonSecure({ logs: data ?? [] });
}

export async function GET() {
  return handleGetAuditLogs();
}
