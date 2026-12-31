import { jsonSecure } from '@/lib/security/headers';
import { getSupabasePublicConfig } from '@/lib/supabase/server';

export async function GET() {
  const configured = Boolean(
    getSupabasePublicConfig() && process.env.SUPABASE_SECRET_KEY,
  );
  return jsonSecure({
    status: 'ok',
    service: 'org-workspace',
    supabaseConfigured: configured,
    timestamp: new Date().toISOString(),
  });
}
