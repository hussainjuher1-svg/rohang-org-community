import type { SupabaseClient } from '@supabase/supabase-js';
import { recordAuditEvent } from '@/lib/audit';
import { verifySameOrigin } from '@/lib/security/csrf';
import { jsonSecure } from '@/lib/security/headers';
import { consumeRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { parseSafeJsonBody } from '@/lib/security/sanitize';
import { createSupabaseAdminClient } from '@/lib/supabase/server';
import { sendFeedbackSchema } from '@/lib/validation/schemas';

export async function handlePostFeedback(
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
    action: 'send_feedback',
    limit: 3,
    windowSeconds: 3600,
    supabaseAdmin: admin,
  });
  if (!rl.allowed) {
    return jsonSecure(
      {
        error: rl.unavailable
          ? 'Rate limiting is temporarily unavailable. Please try again later.'
          : 'Too many submissions. Please try again later.',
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

  const validated = sendFeedbackSchema.safeParse(parsedBody.data);
  if (!validated.success) {
    return jsonSecure(
      { error: validated.error.issues[0]?.message ?? 'Invalid feedback input.' },
      { status: 422 },
    );
  }

  if (validated.data.website && validated.data.website.length > 0) {
    return jsonSecure({ error: 'Submission rejected.' }, { status: 400 });
  }

  const { error } = await admin.rpc('send_feedback', {
    p_kind: validated.data.kind,
    p_body: validated.data.body,
  });

  if (error) {
    return jsonSecure(
      { error: 'Unable to record feedback right now.' },
      { status: 500 },
    );
  }

  await recordAuditEvent({
    actorId: null,
    actorRole: 'community_anon',
    action:
      validated.data.kind === 'Safeguarding concern'
        ? 'public.safeguarding_routed'
        : 'public.send_feedback',
    resourceType:
      validated.data.kind === 'Safeguarding concern'
        ? 'safeguarding_reports'
        : 'feedback',
    metadata: { kind: validated.data.kind },
    headers: req.headers,
    supabaseAdmin: admin,
  });

  return jsonSecure(
    { ok: true },
    {
      status: 201,
      headers: { 'X-RateLimit-Remaining': String(rl.remaining) },
    },
  );
}

export async function POST(req: Request) {
  return handlePostFeedback(req);
}
