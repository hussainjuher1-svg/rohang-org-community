import type { SupabaseClient } from '@supabase/supabase-js';
import { jsonSecure } from '@/lib/security/headers';
import { createSupabaseAdminClient } from '@/lib/supabase/server';

export async function handleGetPublicNotices(deps?: {
  supabaseAdmin?: SupabaseClient | null;
}) {
  const admin =
    deps && 'supabaseAdmin' in deps
      ? deps.supabaseAdmin
      : createSupabaseAdminClient();

  if (!admin) {
    return jsonSecure({
      notices: [],
      mode: 'unconfigured',
    });
  }

  const { data, error } = await admin
    .from('notices')
    .select('id, body, created_at')
    .eq('published', true)
    .order('id', { ascending: false })
    .limit(5);

  if (error) {
    return jsonSecure({ error: 'Unable to load notices.' }, { status: 500 });
  }

  return jsonSecure({ notices: data ?? [], mode: 'live' });
}

export async function GET() {
  return handleGetPublicNotices();
}
