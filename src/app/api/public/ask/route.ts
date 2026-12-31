import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { consumeRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { askHelpSchema } from '@/lib/validation/schemas';

export async function handlePostAsk(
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
  const parsedBody = await parseSafeJsonBody(req, 4096);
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
    action: 'ask_help',
    limit: 5,
    windowSeconds: 3600,
    supabaseAdmin: admin,
  });
  if (!rl.allowed) {
    return jsonSecure(
      {
        error: rl.unavailable
          ? 'Rate limiting is temporarily unavailable. Please try again later.'
          : 'Too many requests. Please try again later.',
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

  const validated = askHelpSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0]?.message ?? 'Invalid request.';
    return jsonSecure({ error: firstIssue }, { status: 422 });
  }

  // Honeypot trap for automated form bots
  if (validated.data.website && validated.data.website.length > 0) {
    return jsonSecure({ error: 'Submission rejected.' }, { status: 400 });
  }

  const { data: code, error } = await admin.rpc('ask_help', {
    p_kind: validated.data.kind,
    p_area: validated.data.area,
    p_detail: validated.data.detail,
    p_urgent: validated.data.urgent,
    p_consent: validated.data.consent,
  });

  if (error || typeof code !== 'string') {
    return jsonSecure(
      { error: 'Unable to save request right now.' },
      { status: 500 },
    );
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: 'community_anon',
    action: 'public.ask_help',
    resourceType: 'needs',
    resourceId: code,
    metadata: { kind: validated.data.kind, urgent: validated.data.urgent },
    headers: req.headers,
    supabaseAdmin: admin,
  });

  return jsonSecure(
    { code },
    {
      status: 201,
      headers: { 'X-RateLimit-Remaining': String(rl.remaining) },
    },
  );
}

export async function POST(req: Request) {
  return handlePostAsk(req);
}
