import type { SupabaseClient } from '@supabase/supabase-js';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { consumeRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { checkNeedSchema } from '@/lib/validation/schemas';

export async function handlePostCheck(
  req: Request,
  deps?: { supabaseAdmin?: SupabaseClient | null },
) {
  if (!verifySameOrigin(req)) {
    return jsonSecure({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  const admin =
    deps && 'supabaseAdmin' in deps
      ? deps.supabaseAdmin
      : createSupabaseAdminClient();
  const parsedBody = await parseSafeJsonBody(req, 1024);
  if (!parsedBody.ok && !admin) {
    return jsonSecure({ error: parsedBody.error }, { status: parsedBody.status });
  }
  if (!admin) {
    return jsonSecure(
      { error: 'Database backend is not configured.' },
      { status: 503 },
    );
  }
  const rl = await consumeRateLimit({
    ip: extractClientIp(req.headers),
    action: 'check_need',
    limit: 30,
    windowSeconds: 3600,
    supabaseAdmin: admin,
  });
  if (!rl.allowed) {
    return jsonSecure(
      {
        error: rl.unavailable
          ? 'Rate limiting is temporarily unavailable. Please try again later.'
          : 'Too many lookups. Please wait before trying again.',
      },
      {
        status: rl.unavailable ? 503 : 429,
        headers: {
          'Retry-After': String(rl.retryAfterSeconds),
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  if (!parsedBody.ok) {
    return jsonSecure({ error: parsedBody.error }, { status: parsedBody.status });
  }

  const validated = checkNeedSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid reference code.' },
      { status: 422 },
    );
  }

  const { data, error } = await admin.rpc('check_need', {
    p_code: validated.data.code.toUpperCase(),
  });

  if (error) {
    return jsonSecure(
      { error: 'Unable to check status right now.' },
      { status: 500 },
    );
  }

  const match = Array.isArray(data) ? data[0] : data;
  if (!match || typeof match.stage !== 'number' || typeof match.kind !== 'string') {
    return jsonSecure(
      { found: false, error: 'No request matches that reference code.' },
      {
        status: 404,
        headers: { 'X-RateLimit-Remaining': String(rl.remaining) },
      },
    );
  }

  return jsonSecure(
    {
      found: true,
      stage: match.stage,
      kind: match.kind,
    },
    {
      status: 200,
      headers: { 'X-RateLimit-Remaining': String(rl.remaining) },
    },
  );
}

export async function POST(req: Request) {
  return handlePostCheck(req);
}
